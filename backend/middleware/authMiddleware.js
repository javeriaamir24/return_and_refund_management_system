const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect Middleware (Authentication)
 * Verifies the Bearer JWT token in the Authorization header
 * and attaches the authenticated user document to req.user.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No authentication token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'adbms_return_refund_secret_key_2026');

    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token or inactive user account.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Authentication failed: invalid or expired token.'
    });
  }
};

/**
 * Role-Based Access Control (Authorization)
 * Restricts route access to specific user roles (e.g., 'admin' or 'customer').
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User is not authenticated.'
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access forbidden. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}.`
      });
    }
    next();
  };
};

module.exports = { protect, authorizeRoles };
