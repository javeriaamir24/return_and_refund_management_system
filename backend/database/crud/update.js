/**
 * ADBMS Concept: CRUD Operations — UPDATE
 * File: backend/database/crud/update.js
 *
 * Real Use Case:
 * Updating order statuses (Pending -> Delivered), return statuses (Approved/Rejected),
 * refund statuses, and marking customer notifications as read.
 */
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');
const Refund = require('../../models/Refund');
const Notification = require('../../models/Notification');

const updateOrderStatusById = async (orderId, status, session = null) => {
  const opts = { new: true, runValidators: true, ...(session ? { session } : {}) };
  return Order.findByIdAndUpdate(orderId, { status }, opts);
};

const updateReturnStatusById = async (returnId, updates, session = null) => {
  const opts = { new: true, runValidators: true, ...(session ? { session } : {}) };
  return ReturnRequest.findByIdAndUpdate(returnId, updates, opts);
};

const updateRefundStatusById = async (refundId, updates, session = null) => {
  const opts = { new: true, runValidators: true, ...(session ? { session } : {}) };
  return Refund.findByIdAndUpdate(refundId, updates, opts);
};

const markNotificationsRead = async (userId, notificationId = null) => {
  if (notificationId) {
    return Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { isRead: true },
      { new: true }
    );
  }
  return Notification.updateMany({ userId, isRead: false }, { isRead: true });
};

module.exports = {
  updateOrderStatusById,
  updateReturnStatusById,
  updateRefundStatusById,
  markNotificationsRead
};
