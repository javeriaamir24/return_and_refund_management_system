/**
 * ADBMS Concept: CRUD Operations — INSERT (Create)
 * File: backend/database/crud/insert.js
 *
 * Real Use Case:
 * Inserting new customers, products, orders, return requests, and notifications
 * into MongoDB collections using Mongoose / insertOne / insertMany.
 */
const User = require('../../models/User');
const Product = require('../../models/Product');
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');
const Notification = require('../../models/Notification');

const insertCustomer = async (customerData) => {
  return User.create({ ...customerData, role: 'customer' });
};

const insertProduct = async (productData, session = null) => {
  const opts = session ? { session } : {};
  const [product] = await Product.create([productData], opts);
  return product;
};

const insertOrder = async (orderData, session = null) => {
  const opts = session ? { session } : {};
  const [order] = await Order.create([orderData], opts);
  return order;
};

const insertReturnRequest = async (returnData, session = null) => {
  const opts = session ? { session } : {};
  const [ret] = await ReturnRequest.create([returnData], opts);
  return ret;
};

const insertNotification = async (notificationData, session = null) => {
  const opts = session ? { session } : {};
  const [notification] = await Notification.create([notificationData], opts);
  return notification;
};

module.exports = {
  insertCustomer,
  insertProduct,
  insertOrder,
  insertReturnRequest,
  insertNotification
};
