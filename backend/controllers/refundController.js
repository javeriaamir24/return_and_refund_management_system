const Refund = require('../models/Refund');
const RefundLog = require('../models/RefundLog');
const Notification = require('../models/Notification');
const { executeRefundTransaction } = require('../database/transactions/refundTransaction');

/**
 * POST /api/refunds (Admin)
 * Delegates to the dedicated ACID transaction module in backend/database/transactions/refundTransaction.js.
 */
const processRefund = async (req, res, next) => {
  try {
    const {
      returnRequestId,
      refundMethod = 'Original Payment Method',
      status = 'Completed',
      notes = ''
    } = req.body;

    if (!returnRequestId) {
      return res.status(400).json({
        success: false,
        message: 'returnRequestId is required.'
      });
    }

    const { result, transactionMeta } = await executeRefundTransaction({
      returnRequestId,
      refundMethod,
      status,
      notes,
      adminUserId: req.user._id
    });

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

    const customerId = refund.customerId?._id || refund.customerId;
    const customerLabel = refund.customerId
      ? `${refund.customerId.name} (${refund.customerId.email})`
      : String(customerId);

    const refundLog = await RefundLog.create({
      refundId: refund._id,
      returnRequestId: refund.returnRequestId,
      orderId: refund.orderId,
      customerId,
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

    await Notification.create({
      userId: customerId,
      title: `Refund ${refund.refundNumber} ${refund.status}`,
      message: `Your refund of $${refund.amount.toFixed(2)} status changed from ${previousStatus} to ${refund.status}.`,
      type: 'REFUND',
      relatedId: refund._id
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
