const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema(
  {
    refundNumber: {
      type: String,
      required: [true, 'Refund number is required'],
      unique: true,
      trim: true
    },
    returnRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReturnRequest',
      required: [true, 'Return request reference is required'],
      unique: true // Enforces 1-to-1 relationship: one refund per return request
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order reference is required']
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required']
    },
    amount: {
      type: Number,
      required: [true, 'Refund amount is required'],
      min: [0, 'Refund amount cannot be negative']
    },
    refundMethod: {
      type: String,
      enum: {
        values: ['Original Payment Method', 'Store Credit', 'Bank Transfer'],
        message: '{VALUE} is not a supported refund method'
      },
      default: 'Original Payment Method'
    },
    status: {
      type: String,
      enum: {
        values: ['Initiated', 'Processing', 'Completed', 'Failed'],
        message: '{VALUE} is not a valid refund status'
      },
      default: 'Initiated'
    },
    transactionReference: {
      type: String,
      trim: true,
      default: ''
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'ProcessedBy admin reference is required']
    },
    processedAt: {
      type: Date,
      default: Date.now
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  {
    collection: 'refunds',
    timestamps: true
  }
);

// Indexes for customer refund tracking and admin reporting
refundSchema.index({ customerId: 1 });
refundSchema.index({ status: 1 });
refundSchema.index({ status: 1, processedAt: -1 });

module.exports = mongoose.model('Refund', refundSchema);
