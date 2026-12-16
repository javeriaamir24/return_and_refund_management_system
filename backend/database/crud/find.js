/**
 * ADBMS Concept: CRUD Operations — FIND (Read / Query)
 * File: backend/database/crud/find.js
 *
 * Real Use Case:
 * Querying orders by customer/status, filtering return requests, and
 * fetching customer notifications with sorting and population.
 */
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');
const Product = require('../../models/Product');
const Notification = require('../../models/Notification');

const findOrders = async (filter = {}, limit = 50) => {
  return Order.find(filter)
    .populate('customerId', 'name email phone')
    .sort({ orderDate: -1 })
    .limit(limit);
};

const findReturnRequests = async (filter = {}, limit = 50) => {
  return ReturnRequest.find(filter)
    .populate('customerId', 'name email')
    .populate('productId', 'name sku price category stockQuantity')
    .populate('orderId', 'orderNumber orderDate totalAmount status')
    .populate('reviewedBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(limit);
};

const findProducts = async (filter = {}, sort = { createdAt: -1 }) => {
  return Product.find(filter).sort(sort);
};

const findUserNotifications = async (userId, limit = 30) => {
  return Notification.find({ userId }).sort({ createdAt: -1 }).limit(limit);
};

module.exports = {
  findOrders,
  findReturnRequests,
  findProducts,
  findUserNotifications
};
