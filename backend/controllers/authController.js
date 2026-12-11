const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Order = require('../models/Order');
const ReturnRequest = require('../models/ReturnRequest');
const Refund = require('../models/Refund');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET || 'adbms_return_refund_secret_key_2026',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

/**
 * POST /api/auth/register
 * Public registration always creates a 'customer' account.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: password, // Hashed automatically by User pre-save middleware
      role: 'customer',
      phone: phone || '',
      address: address || {}
    });

    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'Customer account registered successfully.',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates customer or admin and returns JWT token.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const token = generateToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
};

/**
 * GET /api/auth/customers (Admin only)
 * Uses aggregation to include orderCount and returnCount for each customer.
 */
const getAllCustomers = async (req, res, next) => {
  try {
    const customers = await User.find({ role: 'customer' }).sort({ createdAt: -1 }).lean();

    const [orderCounts, returnCounts, refundCounts] = await Promise.all([
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: '$customerId', orderCount: { $sum: 1 }, totalSpent: { $sum: '$totalAmount' } } }
      ]),
      ReturnRequest.aggregate([
        { $group: { _id: '$customerId', returnCount: { $sum: 1 } } }
      ]),
      Refund.aggregate([
        { $match: { status: 'Completed' } },
        { $group: { _id: '$customerId', totalRefunded: { $sum: '$amount' } } }
      ])
    ]);

    const orderMap = new Map(orderCounts.map((o) => [String(o._id), o]));
    const returnMap = new Map(returnCounts.map((r) => [String(r._id), r]));
    const refundMap = new Map(refundCounts.map((rf) => [String(rf._id), rf]));

    const enriched = customers.map((c) => {
      const ord = orderMap.get(String(c._id)) || { orderCount: 0, totalSpent: 0 };
      const ret = returnMap.get(String(c._id)) || { returnCount: 0 };
      const ref = refundMap.get(String(c._id)) || { totalRefunded: 0 };
      const grossSpent = Number((ord.totalSpent || 0).toFixed(2));
      const totalRefunded = Number((ref.totalRefunded || 0).toFixed(2));
      const netSpent = Number(Math.max(0, grossSpent - totalRefunded).toFixed(2));
      return {
        ...c,
        orderCount: ord.orderCount,
        grossSpent,
        totalRefunded,
        totalSpent: netSpent,
        returnCount: ret.returnCount
      };
    });

    res.json({ success: true, customers: enriched });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, getMe, getAllCustomers };
