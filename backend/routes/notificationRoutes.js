const express = require('express');
const router = express.Router();
const {
  getMyNotifications,
  markAsRead,
  deleteNotification,
  getAdminActivityLogs
} = require('../controllers/notificationController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/', protect, getMyNotifications);
router.patch('/read', protect, markAsRead);
router.delete('/:id', protect, deleteNotification);
router.get('/activity-logs', protect, authorizeRoles('admin'), getAdminActivityLogs);

module.exports = router;
