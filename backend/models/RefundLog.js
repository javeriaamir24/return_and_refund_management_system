const mongoose = require('mongoose');

/**
 * RefundLog Collection
 * Immutable audit trail recording every refund issued or updated for a customer:
 * - REFUND_ISSUED (when admin processes a refund for an approved return)
 * - REFUND_STATUS_UPDATED (when admin updates refund status e.g. Processing -> Completed)
 */
const refundLogSchema = new mongoose.Schema(
  {
    refundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Refund',
      required: [true, 'Refund ID is required']
    },
    returnRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReturnRequest',
      required: [true, 'Return request ID is required']
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order ID is required']
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Refunded customer ID is required']
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin user ID is required']
    },
    action: {
      type: String,
      enum: {
        values: ['REFUND_ISSUED', 'REFUND_STATUS_UPDATED'],
        message: '{VALUE} is not a valid refund log action'
      },
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: [0, 'Refund amount cannot be negative']
    },
    previousStatus: {
      type: String,
      default: ''
    },
    newStatus: {
      type: String,
      required: true
    },
    refundMethod: {
      type: String,
      default: 'Original Payment Method'
    },
    message: {
      type: String,
      required: true,
      trim: true
    }
  },
  {
    collection: 'refundLogs',
    timestamps: true
  }
);

refundLogSchema.index({ createdAt: -1 });
refundLogSchema.index({ customerId: 1, createdAt: -1 });
refundLogSchema.index({ refundId: 1 });

module.exports = mongoose.model('RefundLog', refundLogSchema);
