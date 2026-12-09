const mongoose = require('mongoose');

/**
 * InventoryLog Collection
 * Acts as an immutable audit trail for every stock change:
 * - INITIAL_STOCK (seed / new product)
 * - ORDER_DEDUCTION (when customer places an order)
 * - RETURN_RESTOCK (when admin approves a restockable return)
 * - ADMIN_ADJUSTMENT (manual stock update by admin)
 */
const inventoryLogSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required']
    },
    changeType: {
      type: String,
      enum: {
        values: ['INITIAL_STOCK', 'ORDER_DEDUCTION', 'RETURN_RESTOCK', 'ADMIN_ADJUSTMENT'],
        message: '{VALUE} is not a valid inventory change type'
      },
      required: [true, 'Change type is required']
    },
    quantityChange: {
      type: Number,
      required: [true, 'Quantity change is required']
    },
    previousStock: {
      type: Number,
      required: true,
      min: [0, 'Previous stock cannot be negative']
    },
    newStock: {
      type: Number,
      required: true,
      min: [0, 'New stock cannot be negative']
    },
    referenceType: {
      type: String,
      enum: ['Order', 'ReturnRequest', 'Manual', 'Seed'],
      required: true
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'PerformedBy user ID is required']
    },
    note: {
      type: String,
      trim: true,
      default: ''
    }
  },
  {
    collection: 'inventoryLogs',
    timestamps: true
  }
);

// Compound index for fast product stock history retrieval
inventoryLogSchema.index({ productId: 1, createdAt: -1 });
inventoryLogSchema.index({ changeType: 1 });

module.exports = mongoose.model('InventoryLog', inventoryLogSchema);
