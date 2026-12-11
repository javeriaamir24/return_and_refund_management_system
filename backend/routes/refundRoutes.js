const express = require('express');
const router = express.Router();
const {
  processRefund,
  getRefunds,
  updateRefundStatus,
  getRefundLogs
} = require('../controllers/refundController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', protect, authorizeRoles('admin'), processRefund);
router.get('/', protect, getRefunds);
router.get('/logs', protect, authorizeRoles('admin'), getRefundLogs);
router.patch('/:id/status', protect, authorizeRoles('admin'), updateRefundStatus);

module.exports = router;
