/**
 * ADBMS Concept: CRUD Operations — DELETE
 * File: backend/database/crud/delete.js
 *
 * Real Use Case:
 * Safely deleting read notifications, cancelling/removing unfulfilled Pending orders
 * (when permitted), or cleaning up temporary test documents without harming audit records.
 */
const Notification = require('../../models/Notification');
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');

const deleteNotificationById = async (notificationId, userId) => {
  return Notification.findOneAndDelete({ _id: notificationId, userId });
};

const deletePendingOrderIfAllowed = async (orderId, actorUser) => {
  const order = await Order.findById(orderId);
  if (!order) return { deleted: false, reason: 'Order not found' };

  if (actorUser.role !== 'admin' && String(order.customerId) !== String(actorUser._id)) {
    return { deleted: false, reason: 'Access forbidden' };
  }

  if (order.status !== 'Pending') {
    return {
      deleted: false,
      reason: `Only Pending orders can be deleted. Current status: ${order.status}`
    };
  }

  const linkedReturns = await ReturnRequest.countDocuments({ orderId: order._id });
  if (linkedReturns > 0) {
    return { deleted: false, reason: 'Cannot delete an order that has return requests' };
  }

  await Order.deleteOne({ _id: order._id });
  return { deleted: true, orderNumber: order.orderNumber };
};

module.exports = {
  deleteNotificationById,
  deletePendingOrderIfAllowed
};
