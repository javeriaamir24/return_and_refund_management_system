const Order = require('../models/Order');
const Product = require('../models/Product');
const ReturnRequest = require('../models/ReturnRequest');
const InventoryLog = require('../models/InventoryLog');
const Notification = require('../models/Notification');
const { runWithAcidTransaction } = require('../services/transactionService');

const generateReturnNumber = async (session) => {
  const count = await ReturnRequest.countDocuments({}, session ? { session } : {});
  const year = new Date().getFullYear();
  const suffix = String(count + 1).padStart(4, '0');
  const randomTag = Math.floor(10 + Math.random() * 89);
  return `RET-${year}-${suffix}-${randomTag}`;
};

/**
 * POST /api/returns
 * Customer submits a return request for an item in one of their Delivered orders.
 */
const createReturnRequest = async (req, res, next) => {
  try {
    const { orderId, productId, quantity, reason, customerComments, evidence } = req.body;
    const reqQty = Number(quantity);

    if (!orderId || !productId || !reason || !Number.isInteger(reqQty) || reqQty < 1) {
      return res.status(400).json({
        success: false,
        message: 'orderId, productId, reason, and positive integer quantity are required.'
      });
    }

    if (evidence?.dataUrl && evidence.dataUrl.length > 2.8 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Return evidence file is too large. Maximum allowed size is 2MB.'
      });
    }

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Submit Return Request',
      async (session, steps) => {
        const opts = session ? { session } : {};

        const order = await Order.findById(orderId, null, opts);
        if (!order) {
          const err = new Error('Order not found.');
          err.statusCode = 404;
          throw err;
        }

        if (req.user.role !== 'admin' && String(order.customerId) !== String(req.user._id)) {
          const err = new Error('You can only submit return requests for your own orders.');
          err.statusCode = 403;
          throw err;
        }

        if (!['Delivered', 'Return Requested', 'Partially Returned'].includes(order.status)) {
          const err = new Error(
            `Return requests are only allowed for Delivered orders. Current order status: ${order.status}.`
          );
          err.statusCode = 400;
          throw err;
        }

        const purchasedItem = order.items.find((i) => String(i.productId) === String(productId));
        if (!purchasedItem) {
          const err = new Error('This product was not found in the selected order.');
          err.statusCode = 400;
          throw err;
        }

        const product = await Product.findById(productId, null, opts);
        if (!product || !product.isReturnable) {
          const err = new Error('This product is not eligible for return.');
          err.statusCode = 400;
          throw err;
        }

        // Application-level referential & quantity integrity check:
        // Prevent returning more units than purchased across active/completed returns
        const existingReturns = await ReturnRequest.find(
          {
            orderId: order._id,
            productId: product._id,
            status: { $in: ['Pending', 'Approved', 'Refunded'] }
          },
          null,
          opts
        );
        const alreadyReturnedQty = existingReturns.reduce((sum, r) => sum + r.quantity, 0);

        if (alreadyReturnedQty + reqQty > purchasedItem.quantity) {
          const remaining = purchasedItem.quantity - alreadyReturnedQty;
          const err = new Error(
            `Cannot return ${reqQty} unit(s). Only ${remaining} returnable unit(s) remaining for this order item.`
          );
          err.statusCode = 400;
          throw err;
        }

        const returnNumber = await generateReturnNumber(session);
        const requestedRefundAmount = Number((reqQty * purchasedItem.unitPrice).toFixed(2));

        // Immediately restock the returned quantity when the user submits the return
        const previousStock = product.stockQuantity;
        product.stockQuantity += reqQty;
        await product.save(opts);

        const [returnRequest] = await ReturnRequest.create(
          [
            {
              returnNumber,
              orderId: order._id,
              customerId: order.customerId,
              productId: product._id,
              quantity: reqQty,
              reason,
              customerComments: customerComments || '',
              evidence: evidence && evidence.dataUrl
                ? {
                    fileName: evidence.fileName || 'evidence',
                    mimeType: evidence.mimeType || 'image/png',
                    dataUrl: evidence.dataUrl,
                    note: evidence.note || '',
                    uploadedAt: new Date()
                  }
                : undefined,
              status: 'Pending',
              restockItem: true,
              isRestocked: true,
              requestedRefundAmount,
              statusHistory: [
                {
                  status: 'Pending',
                  changedBy: req.user._id,
                  note: `Return requested by customer (${reason})`,
                  changedAt: new Date()
                }
              ]
            }
          ],
          opts
        );

        steps.push({
          step: 'RETURN_REQUEST_CREATED',
          detail: `Created return request ${returnNumber} for $${requestedRefundAmount}.`,
          timestamp: new Date().toISOString()
        });

        await InventoryLog.create(
          [
            {
              productId: product._id,
              changeType: 'RETURN_RESTOCK',
              quantityChange: reqQty,
              previousStock,
              newStock: product.stockQuantity,
              referenceType: 'ReturnRequest',
              referenceId: returnRequest._id,
              performedBy: req.user._id,
              note: `Stock increased on customer return ${returnNumber}`
            }
          ],
          opts
        );

        steps.push({
          step: 'PRODUCT_RESTOCKED_ON_RETURN',
          detail: `Incremented ${product.sku} stock from ${previousStock} to ${product.stockQuantity} and logged RETURN_RESTOCK.`,
          timestamp: new Date().toISOString()
        });

        if (order.status === 'Delivered') {
          order.status = 'Return Requested';
          await order.save(opts);
          steps.push({
            step: 'ORDER_STATUS_UPDATED',
            detail: `Updated order ${order.orderNumber} status to 'Return Requested'.`,
            timestamp: new Date().toISOString()
          });
        }

        await Notification.create(
          [
            {
              userId: order.customerId,
              title: `Return ${returnNumber} Submitted`,
              message: `Your return request for ${product.name} (x${reqQty}) has been submitted and stock was updated.`,
              type: 'RETURN',
              relatedId: returnRequest._id
            }
          ],
          opts
        );

        return { returnRequest, updatedProduct: product };
      }
    );

    res.status(201).json({
      success: true,
      message: 'Return request submitted successfully and product stock updated.',
      returnRequest: result.returnRequest,
      updatedProduct: result.updatedProduct,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/returns
 */
const getReturnRequests = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'admin') {
      filter.customerId = req.user._id;
    } else if (req.query.status && req.query.status !== 'All') {
      filter.status = req.query.status;
    }

    const returns = await ReturnRequest.find(filter)
      .populate('customerId', 'name email')
      .populate('productId', 'name sku price category stockQuantity')
      .populate('orderId', 'orderNumber orderDate totalAmount status')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, returnRequests: returns });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/returns/:id
 */
const getReturnRequestById = async (req, res, next) => {
  try {
    const ret = await ReturnRequest.findById(req.params.id)
      .populate('customerId', 'name email')
      .populate('productId', 'name sku price category stockQuantity')
      .populate('orderId', 'orderNumber orderDate totalAmount status')
      .populate('reviewedBy', 'name email');

    if (!ret) {
      return res.status(404).json({ success: false, message: 'Return request not found.' });
    }

    if (req.user.role !== 'admin' && String(ret.customerId._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access forbidden.' });
    }

    res.json({ success: true, returnRequest: ret });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/returns/:id/approve (Admin)
 * Runs inside an ACID Transaction:
 * 1. Approves the ReturnRequest
 * 2. Restocks the Product (if restockItem !== false)
 * 3. Writes RETURN_RESTOCK audit log to inventoryLogs
 */
const approveReturnRequest = async (req, res, next) => {
  try {
    const { restockItem = true, note = '' } = req.body;

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Approve Return & Restock Inventory',
      async (session, steps) => {
        const opts = session ? { session } : {};

        const ret = await ReturnRequest.findById(req.params.id, null, opts);
        if (!ret) {
          const err = new Error('Return request not found.');
          err.statusCode = 404;
          throw err;
        }

        if (ret.status !== 'Pending') {
          const err = new Error(`Only Pending return requests can be approved. Current status: ${ret.status}.`);
          err.statusCode = 400;
          throw err;
        }

        const shouldRestock = Boolean(restockItem);
        ret.status = 'Approved';
        ret.restockItem = shouldRestock;
        ret.reviewedBy = req.user._id;
        ret.reviewedAt = new Date();
        ret.statusHistory.push({
          status: 'Approved',
          changedBy: req.user._id,
          note: note || (shouldRestock ? 'Approved and item restocked' : 'Approved without restocking'),
          changedAt: new Date()
        });

        let updatedProduct = await Product.findById(ret.productId, null, opts);
        if (!updatedProduct) {
          const err = new Error('Associated product not found.');
          err.statusCode = 404;
          throw err;
        }

        if (shouldRestock && !ret.isRestocked) {
          const previousStock = updatedProduct.stockQuantity;
          updatedProduct.stockQuantity += ret.quantity;
          await updatedProduct.save(opts);
          ret.isRestocked = true;

          steps.push({
            step: 'PRODUCT_RESTOCKED',
            detail: `Incremented ${updatedProduct.sku} stock from ${previousStock} to ${updatedProduct.stockQuantity}.`,
            timestamp: new Date().toISOString()
          });

          await InventoryLog.create(
            [
              {
                productId: updatedProduct._id,
                changeType: 'RETURN_RESTOCK',
                quantityChange: ret.quantity,
                previousStock,
                newStock: updatedProduct.stockQuantity,
                referenceType: 'ReturnRequest',
                referenceId: ret._id,
                performedBy: req.user._id,
                note: `Restocked from approved return ${ret.returnNumber}`
              }
            ],
            opts
          );

          steps.push({
            step: 'INVENTORY_LOG_WRITTEN',
            detail: `Recorded RETURN_RESTOCK (+${ret.quantity}) in inventoryLogs.`,
            timestamp: new Date().toISOString()
          });
        } else if (!shouldRestock && ret.isRestocked) {
          const previousStock = updatedProduct.stockQuantity;
          const deduction = Math.min(ret.quantity, previousStock);
          updatedProduct.stockQuantity = previousStock - deduction;
          await updatedProduct.save(opts);
          ret.isRestocked = false;

          if (deduction > 0) {
            await InventoryLog.create(
              [
                {
                  productId: updatedProduct._id,
                  changeType: 'ADMIN_ADJUSTMENT',
                  quantityChange: -deduction,
                  previousStock,
                  newStock: updatedProduct.stockQuantity,
                  referenceType: 'ReturnRequest',
                  referenceId: ret._id,
                  performedBy: req.user._id,
                  note: `Removed restock after approving ${ret.returnNumber} without restocking`
                }
              ],
              opts
            );
          }

          steps.push({
            step: 'RESTOCK_REVERSED',
            detail: `Reversed ${updatedProduct.sku} stock from ${previousStock} to ${updatedProduct.stockQuantity} (approved without restock).`,
            timestamp: new Date().toISOString()
          });
        }

        await ret.save(opts);

        await Notification.create(
          [
            {
              userId: ret.customerId,
              title: `Return ${ret.returnNumber} Approved`,
              message: `Your return request for $${ret.requestedRefundAmount.toFixed(2)} has been approved and is ready for refund.`,
              type: 'RETURN',
              relatedId: ret._id
            }
          ],
          opts
        );

        steps.push({
          step: 'RETURN_APPROVED',
          detail: `Updated return request ${ret.returnNumber} to 'Approved'.`,
          timestamp: new Date().toISOString()
        });

        return { returnRequest: ret, updatedProduct };
      }
    );

    res.json({
      success: true,
      message: 'Return request approved successfully.',
      returnRequest: result.returnRequest,
      updatedProduct: result.updatedProduct,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/returns/:id/reject (Admin)
 */
const rejectReturnRequest = async (req, res, next) => {
  try {
    const { rejectionReason } = req.body;
    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required when rejecting a return request.'
      });
    }

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Reject Return Request',
      async (session, steps) => {
        const opts = session ? { session } : {};
        const ret = await ReturnRequest.findById(req.params.id, null, opts);
        if (!ret) {
          const err = new Error('Return request not found.');
          err.statusCode = 404;
          throw err;
        }

        if (ret.status !== 'Pending') {
          const err = new Error(`Only Pending return requests can be rejected. Current status: ${ret.status}.`);
          err.statusCode = 400;
          throw err;
        }

        ret.status = 'Rejected';
        ret.rejectionReason = rejectionReason.trim();
        ret.reviewedBy = req.user._id;
        ret.reviewedAt = new Date();
        ret.statusHistory.push({
          status: 'Rejected',
          changedBy: req.user._id,
          note: `Rejected: ${ret.rejectionReason}`,
          changedAt: new Date()
        });

        // If stock was restocked when the return was submitted, reverse it upon rejection
        if (ret.isRestocked) {
          const product = await Product.findById(ret.productId, null, opts);
          if (product) {
            const previousStock = product.stockQuantity;
            const deduction = Math.min(ret.quantity, previousStock);
            product.stockQuantity = previousStock - deduction;
            await product.save(opts);

            if (deduction > 0) {
              await InventoryLog.create(
                [
                  {
                    productId: product._id,
                    changeType: 'ADMIN_ADJUSTMENT',
                    quantityChange: -deduction,
                    previousStock,
                    newStock: product.stockQuantity,
                    referenceType: 'ReturnRequest',
                    referenceId: ret._id,
                    performedBy: req.user._id,
                    note: `Reversed restock after rejecting return ${ret.returnNumber}`
                  }
                ],
                opts
              );
            }

            steps.push({
              step: 'RESTOCK_REVERSED_ON_REJECT',
              detail: `Reversed ${product.sku} stock from ${previousStock} to ${product.stockQuantity} after rejection.`,
              timestamp: new Date().toISOString()
            });
          }
          ret.isRestocked = false;
        }

        await ret.save(opts);

        await Notification.create(
          [
            {
              userId: ret.customerId,
              title: `Return ${ret.returnNumber} Rejected`,
              message: `Your return request was rejected. Reason: ${ret.rejectionReason}`,
              type: 'RETURN',
              relatedId: ret._id
            }
          ],
          opts
        );

        steps.push({
          step: 'RETURN_REJECTED',
          detail: `Marked ${ret.returnNumber} as 'Rejected' with reason.`,
          timestamp: new Date().toISOString()
        });

        // If no other pending/approved/refunded returns remain for the order, restore order status to Delivered
        const otherActive = await ReturnRequest.countDocuments(
          {
            orderId: ret.orderId,
            _id: { $ne: ret._id },
            status: { $in: ['Pending', 'Approved', 'Refunded'] }
          },
          opts
        );
        if (otherActive === 0) {
          await Order.findByIdAndUpdate(ret.orderId, { status: 'Delivered' }, opts);
          steps.push({
            step: 'ORDER_STATUS_RESTORED',
            detail: `Restored parent order status to 'Delivered' since no active returns remain.`,
            timestamp: new Date().toISOString()
          });
        }

        return ret;
      }
    );

    res.json({
      success: true,
      message: 'Return request rejected.',
      returnRequest: result,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createReturnRequest,
  getReturnRequests,
  getReturnRequestById,
  approveReturnRequest,
  rejectReturnRequest
};
