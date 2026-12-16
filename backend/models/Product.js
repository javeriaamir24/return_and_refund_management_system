const mongoose = require('mongoose');

/**
 * Embedded Product Specifications Sub-Schema
 * Stores product-specific attributes directly inside the product document.
 */
const productSpecsSchema = new mongoose.Schema(
  {
    brand: { type: String, trim: true, default: 'Generic' },
    warrantyMonths: { type: Number, min: 0, default: 12 },
    weightGrams: { type: Number, min: 0, default: 0 }
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, 'Product SKU is required'],
      unique: true, // Unique index on SKU
      uppercase: true,
      trim: true
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters']
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Product category is required'],
      enum: {
        values: ['Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage'],
        message: '{VALUE} is not a supported product category'
      }
    },
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price cannot be negative']
    },
    stockQuantity: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock quantity cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Stock quantity must be a whole integer'
      }
    },
    returnWindowDays: {
      type: Number,
      default: 30,
      min: [0, 'Return window days cannot be negative']
    },
    isReturnable: {
      type: Boolean,
      default: true
    },
    specs: {
      type: productSpecsSchema,
      default: () => ({})
    }
  },
  {
    collection: 'products',
    timestamps: true
  }
);

// Single-field index on category, compound index on category + price, and text index for search
productSchema.index({ category: 1 });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ name: 'text', description: 'text', category: 'text' });

module.exports = mongoose.model('Product', productSchema);
