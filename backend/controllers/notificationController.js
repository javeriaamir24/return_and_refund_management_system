const Notification = require('../models/Notification');
const InventoryLog = require('../models/InventoryLog');
const RefundLog = require('../models/RefundLog');
const { findUserNotifications } = require('../database/crud/find');
const { markNotificationsRead } = require('../database/crud/update');
const { deleteNotificationById } = require('../database/crud/delete');

/**
 * GET /api/notifications
 */
const getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await findUserNotifications(req.user._id, 40);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, unreadCount, notifications });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/read
 */
const markAsRead = async (req, res, next) => {
  try {
    const { notificationId = null } = req.body || {};
    await markNotificationsRead(req.user._id, notificationId);
    res.json({ success: true, message: 'Notifications updated.' });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/notifications/:id
 */
const deleteNotification = async (req, res, next) => {
  try {
    const deleted = await deleteNotificationById(req.params.id, req.user._id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, message: 'Notification deleted.' });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/notifications/activity-logs (Admin)
 * Combines real InventoryLog, RefundLog, and recent Notification entries into a unified feed.
 */
const getAdminActivityLogs = async (req, res, next) => {
  try {
    const [invLogs, refundLogs, recentAlerts] = await Promise.all([
      InventoryLog.find()
        .populate('productId', 'name sku')
        .populate('performedBy', 'name email')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      RefundLog.find()
        .populate('customerId', 'name email')
        .populate('performedBy', 'name email')
        .populate('refundId', 'refundNumber')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      Notification.find()
        .populate('userId', 'name email role')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean()
    ]);

    const feed = [
      ...invLogs.map((l) => ({
        _id: `inv-${l._id}`,
        category: 'INVENTORY',
        action: l.changeType,
        actor: l.performedBy?.name || 'System',
        target: l.productId ? `${l.productId.sku} (${l.productId.name})` : 'Product',
        detail: `${l.note || l.changeType} (${l.previousStock} -> ${l.newStock})`,
        createdAt: l.createdAt
      })),
      ...refundLogs.map((r) => ({
        _id: `rfd-${r._id}`,
        category: 'REFUND',
        action: r.action,
        actor: r.performedBy?.name || 'Admin',
        target: r.customerId ? `${r.customerId.name} (${r.customerId.email})` : 'Customer',
        detail: r.message,
        createdAt: r.createdAt
      })),
      ...recentAlerts.map((n) => ({
        _id: `ntf-${n._id}`,
        category: 'NOTIFICATION',
        action: n.type,
        actor: 'System Alert',
        target: n.userId ? `${n.userId.name}` : 'User',
        detail: `${n.title}: ${n.message}`,
        createdAt: n.createdAt
      }))
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 80);

    res.json({
      success: true,
      counts: {
        inventoryLogs: invLogs.length,
        refundLogs: refundLogs.length,
        notifications: recentAlerts.length
      },
      activityLogs: feed
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  deleteNotification,
  getAdminActivityLogs
};
