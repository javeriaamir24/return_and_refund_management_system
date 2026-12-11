const Refund = require('../models/Refund');
const RefundLog = require('../models/RefundLog');
const ReturnRequest = require('../models/ReturnRequest');
const Order = require('../models/Order');
const User = require('../models/User');
const { runWithAcidTransaction } = require('../services/transactionService');

const generateRefundNumber = async (session) => {
  const count = await Refund.countDocuments({}, session ? { session } : {});
  const year = new Date().getFullYear();
  const suffix = String(count + 1).padStart(4, '0');
  const randomTag = Math.floor(10 + Math.random() * 89);
  return `RFD-${year}-${suffix}-${randomTag}`;
};

/**
 * POST /api/refunds (Admin)
 * Processes a refund for an Approved return request inside an ACID transaction:
 * 1. Creates Refund document
 * 2. Updates ReturnRequest status to 'Refunded'
 * 3. Updates Order status to 'Returned' or 'Partially Returned'
 */
const processRefund = async (req, res, next) => {
  try {
    const { returnRequestId, refundMethod = 'Original Payment Method', status = 'Completed', notes = '' } =
      req.body;

    if (!returnRequestId) {
      return res.status(400).json({
        success: false,
        message: 'returnRequestId is required.'
      });
    }

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Process Refund & Update Return/Order',
      async (session, steps) => {
        const opts = session ? { session } : {};

        const ret = await ReturnRequest.findById(returnRequestId, null, opts);
        if (!ret) {
          const err = new Error('Return request not found.');
          err.statusCode = 404;
          throw err;
        }

        if (ret.status !== 'Approved') {
          const err = new Error(
            `Refund can only be processed for an Approved return request. Current status: ${ret.status}.`
          );
          err.statusCode = 400;
          throw err;
        }

        const existingRefund = await Refund.findOne({ returnRequestId: ret._id }, null, opts);
        if (existingRefund) {
          const err = new Error('A refund has already been created for this return request.');
          err.statusCode = 409;
          throw err;
        }

        const refundNumber = await generateRefundNumber(session);
        const txnRef = `TXN-${Date.now().toString().slice(-8)}`;

        const [refund] = await Refund.create(
          [
            {
              refundNumber,
              returnRequestId: ret._id,
              orderId: ret.orderId,
              customerId: ret.customerId,
              amount: ret.requestedRefundAmount,
              refundMethod,
              status,
              transactionReference: txnRef,
              processedBy: req.user._id,
              processedAt: new Date(),
              notes: notes || `Refund processed for ${ret.returnNumber}`
            }
          ],
          opts
        );

        steps.push({
          step: 'REFUND_CREATED',
          detail: `Created refund ${refundNumber} ($${refund.amount}) with status '${refund.status}'.`,
          timestamp: new Date().toISOString()
        });

        const refundedCustomer = await User.findById(ret.customerId, 'name email', opts);
        const customerLabel = refundedCustomer
          ? `${refundedCustomer.name} (${refundedCustomer.email})`
          : String(ret.customerId);

        const [refundLog] = await RefundLog.create(
          [
            {
              refundId: refund._id,
              returnRequestId: ret._id,
              orderId: ret.orderId,
              customerId: ret.customerId,
              performedBy: req.user._id,
              action: 'REFUND_ISSUED',
              amount: refund.amount,
              previousStatus: '',
              newStatus: refund.status,
              refundMethod,
              message: `Refunded ${customerLabel} $${refund.amount.toFixed(2)} for ${ret.returnNumber} via ${refundMethod}`
            }
          ],
          opts
        );

        steps.push({
          step: 'REFUND_LOG_CREATED',
          detail: `Logged REFUND_ISSUED for ${customerLabel} ($${refund.amount.toFixed(2)}) in refundLogs.`,
          timestamp: new Date().toISOString()
        });

        ret.status = 'Refunded';
        ret.statusHistory.push({
          status: 'Refunded',
          changedBy: req.user._id,
          note: `Refund ${refundNumber} (${refund.status}) via ${refundMethod}`,
          changedAt: new Date()
        });
        await ret.save(opts);

        steps.push({
          step: 'RETURN_MARKED_REFUNDED',
          detail: `Updated return request ${ret.returnNumber} to 'Refunded'.`,
          timestamp: new Date().toISOString()
        });

        // Determine if entire order is returned or only partially returned
        const order = await Order.findById(ret.orderId, null, opts);
        if (order) {
          const totalOrderedQty = order.items.reduce((s, item) => s + item.quantity, 0);
          const refundedReturns = await ReturnRequest.find(
            { orderId: order._id, status: 'Refunded' },
            null,
            opts
          );
          const totalRefundedQty = refundedReturns.reduce((s, r) => s + r.quantity, 0);

          order.status = totalRefundedQty >= totalOrderedQty ? 'Returned' : 'Partially Returned';
          await order.save(opts);

          steps.push({
            step: 'ORDER_STATUS_UPDATED',
            detail: `Updated order ${order.orderNumber} status to '${order.status}'.`,
            timestamp: new Date().toISOString()
          });
        }

        return { refund, returnRequest: ret, refundLog };
      }
    );

    res.status(201).json({
      success: true,
      message: 'Refund processed successfully.',
      refund: result.refund,
      returnRequest: result.returnRequest,
      refundLog: result.refundLog,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/refunds
 */
const getRefunds = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'admin') {
      filter.customerId = req.user._id;
    } else if (req.query.status && req.query.status !== 'All') {
      filter.status = req.query.status;
    }

    const refunds = await Refund.find(filter)
      .populate('customerId', 'name email')
      .populate('orderId', 'orderNumber totalAmount status')
      .populate('returnRequestId', 'returnNumber reason quantity status')
      .populate('processedBy', 'name email')
      .sort({ processedAt: -1 });

    res.json({ success: true, refunds });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/refunds/:id/status (Admin)
 */
const updateRefundStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const refund = await Refund.findById(req.params.id).populate('customerId', 'name email');
    if (!refund) {
      return res.status(404).json({ success: false, message: 'Refund record not found.' });
    }

    const previousStatus = refund.status;
    if (status) refund.status = status;
    if (notes !== undefined) refund.notes = notes;
    await refund.save();

    const customerLabel = refund.customerId
      ? `${refund.customerId.name} (${refund.customerId.email})`
      : String(refund.customerId);

    const refundLog = await RefundLog.create({
      refundId: refund._id,
      returnRequestId: refund.returnRequestId,
      orderId: refund.orderId,
      customerId: refund.customerId?._id || refund.customerId,
      performedBy: req.user._id,
      action: 'REFUND_STATUS_UPDATED',
      amount: refund.amount,
      previousStatus,
      newStatus: refund.status,
      refundMethod: refund.refundMethod,
      message: `Updated refund ${refund.refundNumber} for ${customerLabel} ($${refund.amount.toFixed(
        2
      )}) from ${previousStatus} to ${refund.status}`
    });

    res.json({
      success: true,
      message: `Refund status updated to ${refund.status}.`,
      refund,
      refundLog
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/refunds/logs (Admin)
 * Returns audit trail of refunded users and status changes.
 */
const getRefundLogs = async (req, res, next) => {
  try {
    const logs = await RefundLog.find()
      .populate('customerId', 'name email')
      .populate('performedBy', 'name email role')
      .populate('refundId', 'refundNumber status refundMethod')
      .populate('returnRequestId', 'returnNumber')
      .populate('orderId', 'orderNumber')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  processRefund,
  getRefunds,
  updateRefundStatus,
  getRefundLogs
};
