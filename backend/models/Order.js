const mongoose = require('mongoose');

/**
 * Embedded Order Item Sub-Schema
 * Demonstrates hybrid modeling:
 * - productId references the `products` collection (Normalized Reference)
 * - productName, sku, and unitPrice are embedded snapshots (Preserves historical price at purchase time)
 */
const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required']
    },
    productName: {
      type: String,
      required: true,
      trim: true
    },
    sku: {
      type: String,
      required: true,
      trim: true
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Order item quantity must be at least 1']
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative']
    },
    lineTotal: {
      type: Number,
      required: true,
      min: [0, 'Line total cannot be negative']
    }
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: 'Pakistan' },
    postalCode: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, 'Order number is required'],
      unique: true, // Unique index for quick lookup by orderNumber
      trim: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Foreign key style reference to users._id
      required: [true, 'Customer reference is required']
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'An order must contain at least one item'
      }
    },
    shippingAddress: {
      type: shippingAddressSchema,
      default: () => ({})
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [0, 'Total amount cannot be negative']
    },
    status: {
      type: String,
      enum: {
        values: [
          'Pending',
          'Placed',
          'Processing',
          'Shipped',
          'Delivered',
          'Return Requested',
          'Partially Returned',
          'Returned',
          'Cancelled'
        ],
        message: '{VALUE} is not a valid order status'
      },
      default: 'Pending'
    },
    paymentMethod: {
      type: String,
      enum: ['Card', 'Cash on Delivery', 'Bank Transfer'],
      default: 'Card'
    },
    orderDate: {
      type: Date,
      default: Date.now
    }
  },
  {
    collection: 'orders',
    timestamps: true
  }
);

// Indexes for customer history queries and order status filtering
orderSchema.index({ customerId: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ customerId: 1, orderDate: -1 });

/**
 * Mongoose Pre-Validate Middleware (Trigger Equivalent):
 * Automatically computes lineTotal for each item and totalAmount before validation.
 */
orderSchema.pre('validate', function calculateOrderTotals(next) {
  if (Array.isArray(this.items) && this.items.length > 0) {
    let sum = 0;
    this.items = this.items.map((item) => {
      const lineTotal = Number((item.quantity * item.unitPrice).toFixed(2));
      sum += lineTotal;
      return {
        ...item.toObject ? item.toObject() : item,
        lineTotal
      };
    });
    this.totalAmount = Number(sum.toFixed(2));
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
