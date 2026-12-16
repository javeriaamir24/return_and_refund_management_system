const Order = require('../models/Order');
const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const Notification = require('../models/Notification');
const { runWithAcidTransaction } = require('../services/transactionService');
const { deletePendingOrderIfAllowed } = require('../database/crud/delete');

/**
 * Helper to generate sequential-looking unique order numbers like ORD-2026-0009
 */
const generateOrderNumber = async (session) => {
  const count = await Order.countDocuments({}, session ? { session } : {});
  const year = new Date().getFullYear();
  const suffix = String(count + 1).padStart(4, '0');
  const randomTag = Math.floor(10 + Math.random() * 89);
  return `ORD-${year}-${suffix}-${randomTag}`;
};

/**
 * POST /api/orders
 * Places a new order, validates & deducts product stock atomically,
 * and writes ORDER_DEDUCTION entries to inventoryLogs.
 */
const createOrder = async (req, res, next) => {
  try {
    const { items, shippingAddress, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order must contain at least one item.'
      });
    }

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Place Order & Deduct Inventory',
      async (session, steps) => {
        const opts = session ? { session } : {};
        const orderItems = [];
        const logEntries = [];

        for (const reqItem of items) {
          const qty = Number(reqItem.quantity);
          if (!Number.isInteger(qty) || qty < 1) {
            const err = new Error('Item quantity must be a positive integer.');
            err.statusCode = 400;
            throw err;
          }

          const product = await Product.findById(reqItem.productId, null, opts);
          if (!product) {
            const err = new Error(`Product ${reqItem.productId} not found.`);
            err.statusCode = 404;
            throw err;
          }

          if (product.stockQuantity < qty) {
            const err = new Error(
              `Insufficient stock for ${product.name}. Available: ${product.stockQuantity}, Requested: ${qty}.`
            );
            err.statusCode = 400;
            throw err;
          }

          const previousStock = product.stockQuantity;
          product.stockQuantity -= qty;
          await product.save(opts);

          orderItems.push({
            productId: product._id,
            productName: product.name,
            sku: product.sku,
            quantity: qty,
            unitPrice: product.price,
            lineTotal: Number((qty * product.price).toFixed(2))
          });

          logEntries.push({
            productId: product._id,
            changeType: 'ORDER_DEDUCTION',
            quantityChange: -qty,
            previousStock,
            newStock: product.stockQuantity,
            referenceType: 'Order',
            performedBy: req.user._id,
            note: `Stock deducted for new customer order`
          });
        }

        const orderNumber = await generateOrderNumber(session);
        const totalAmount = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);

        const [order] = await Order.create(
          [
            {
              orderNumber,
              customerId: req.user._id,
              items: orderItems,
              shippingAddress: shippingAddress || req.user.address || {},
              totalAmount: Number(totalAmount.toFixed(2)),
              status: 'Pending', // Newly placed orders start as Pending; only Admin can update order status
              paymentMethod: paymentMethod || 'Card',
              orderDate: new Date()
            }
          ],
          opts
        );

        steps.push({
          step: 'ORDER_CREATED',
          detail: `Created order ${order.orderNumber} with total $${order.totalAmount}.`,
          timestamp: new Date().toISOString()
        });

        const logsWithOrderRef = logEntries.map((entry) => ({
          ...entry,
          referenceId: order._id,
          note: `Stock deducted for order ${order.orderNumber}`
        }));

        await InventoryLog.insertMany(logsWithOrderRef, opts);
        await Notification.create(
          [
            {
              userId: req.user._id,
              title: `Order ${order.orderNumber} Placed`,
              message: `Your order for $${order.totalAmount.toFixed(2)} has been placed and is currently Pending review.`,
              type: 'ORDER',
              relatedId: order._id
            }
          ],
          opts
        );
        steps.push({
          step: 'INVENTORY_DEDUCTED_AND_LOGGED',
          detail: `Deducted stock for ${orderItems.length} item(s), logged inventoryLogs, and notified customer.`,
          timestamp: new Date().toISOString()
        });

        return order;
      }
    );

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      order: result,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders
 * Customers see only their orders; Admins see all orders.
 */
const getOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'admin') {
      filter.customerId = req.user._id;
    } else if (req.query.status && req.query.status !== 'All') {
      filter.status = req.query.status;
    }

    const orders = await Order.find(filter)
      .populate('customerId', 'name email phone')
      .sort({ orderDate: -1 });

    res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/orders/:id
 */
const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('customerId', 'name email phone');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (req.user.role !== 'admin' && String(order.customerId._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access forbidden to this order.' });
    }

    res.json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/orders/:id/status (Admin)
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: 'Order status is required.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    order.status = status;
    await order.save();

    await Notification.create({
      userId: order.customerId,
      title: `Order ${order.orderNumber} ${status}`,
      message: `Your order status was updated to ${status}.`,
      type: 'ORDER',
      relatedId: order._id
    });

    res.json({
      success: true,
      message: `Order status updated to ${status}.`,
      order
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/orders/:id
 * Safely deletes a Pending order (with no return requests) and restocks its items.
 */
const deleteOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const result = await deletePendingOrderIfAllowed(req.params.id, req.user);
    if (!result.deleted) {
      return res.status(400).json({ success: false, message: result.reason });
    }

    // Restock items from deleted Pending order
    for (const item of order.items) {
      const product = await Product.findById(item.productId);
      if (product) {
        const previousStock = product.stockQuantity;
        product.stockQuantity += item.quantity;
        await product.save();
        await InventoryLog.create({
          productId: product._id,
          changeType: 'ADMIN_ADJUSTMENT',
          quantityChange: item.quantity,
          previousStock,
          newStock: product.stockQuantity,
          referenceType: 'Order',
          referenceId: order._id,
          performedBy: req.user._id,
          note: `Restocked from deleted pending order ${order.orderNumber}`
        });
      }
    }

    res.json({
      success: true,
      message: `Pending order ${result.orderNumber} deleted and stock restored.`
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder
};
