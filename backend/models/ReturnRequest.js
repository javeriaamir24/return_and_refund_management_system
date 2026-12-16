const mongoose = require('mongoose');

/**
 * Embedded Status History Sub-Schema
 * Tracks every status transition inside the ReturnRequest document.
 */
const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Refunded'],
      required: true
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    note: {
      type: String,
      trim: true,
      default: ''
    },
    changedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const returnRequestSchema = new mongoose.Schema(
  {
    returnNumber: {
      type: String,
      required: [true, 'Return number is required'],
      unique: true,
      trim: true
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order ID is required']
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer ID is required']
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required']
    },
    quantity: {
      type: Number,
      required: [true, 'Return quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Return quantity must be an integer'
      }
    },
    reason: {
      type: String,
      required: [true, 'Return reason is required'],
      enum: {
        values: [
          'Defective Product',
          'Wrong Item Received',
          'Damaged in Shipping',
          'Not as Described',
          'Size/Compatibility Issue',
          'Changed Mind'
        ],
        message: '{VALUE} is not a valid return reason'
      }
    },
    customerComments: {
      type: String,
      trim: true,
      default: ''
    },
    /**
     * Embedded Return Evidence Subdocument
     * Stores optional uploaded photo/receipt proof directly inside the return request.
     */
    evidence: {
      fileName: { type: String, trim: true, default: '' },
      mimeType: { type: String, trim: true, default: '' },
      dataUrl: { type: String, default: '' },
      note: { type: String, trim: true, default: '' },
      uploadedAt: { type: Date, default: null }
    },
    status: {
      type: String,
      enum: {
        values: ['Pending', 'Approved', 'Rejected', 'Refunded'],
        message: '{VALUE} is not a valid return status'
      },
      default: 'Pending'
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: ''
    },
    restockItem: {
      type: Boolean,
      default: true
    },
    isRestocked: {
      type: Boolean,
      default: false
    },
    requestedRefundAmount: {
      type: Number,
      required: [true, 'Requested refund amount is required'],
      min: [0, 'Refund amount cannot be negative']
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: []
    }
  },
  {
    collection: 'returnRequests',
    timestamps: true
  }
);

// Indexes on status, customerId, orderId, and compound indexes for dashboard & customer queries
returnRequestSchema.index({ status: 1 });
returnRequestSchema.index({ customerId: 1 });
returnRequestSchema.index({ orderId: 1 });
returnRequestSchema.index({ status: 1, createdAt: -1 });
returnRequestSchema.index({ customerId: 1, status: 1 });

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
