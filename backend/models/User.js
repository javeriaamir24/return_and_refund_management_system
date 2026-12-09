const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * Embedded Address Sub-Schema
 * Demonstrates EMBEDDED DOCUMENT modeling in MongoDB:
 * Address belongs directly to a user and is always fetched with the user.
 */
const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: 'Pakistan' },
    postalCode: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // Creates a UNIQUE INDEX on email
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false // Never return password hash by default in queries
    },
    role: {
      type: String,
      enum: {
        values: ['customer', 'admin'],
        message: 'Role must be either customer or admin'
      },
      default: 'customer'
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: addressSchema,
      default: () => ({})
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    collection: 'users',
    timestamps: true
  }
);

// Index on role for quick admin/customer filtering
userSchema.index({ role: 1 });

/**
 * Mongoose Pre-Save Middleware (Trigger Equivalent):
 * Automatically hashes the password whenever passwordHash is modified
 * and is not already a bcrypt hash.
 */
userSchema.pre('save', async function hashPasswordBeforeSave(next) {
  if (!this.isModified('passwordHash')) {
    return next();
  }
  // Avoid double-hashing if seed or helper passes a bcrypt hash
  if (this.passwordHash.startsWith('$2a$') || this.passwordHash.startsWith('$2b$')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

// Instance method to verify plain-text password against stored bcrypt hash
userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
