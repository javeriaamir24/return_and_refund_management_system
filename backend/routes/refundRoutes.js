const express = require('express');
const router = express.Router();
const { processRefund, getRefunds, updateRefundStatus } = require('../controllers/refundController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', protect, authorizeRoles('admin'), processRefund);
router.get('/', protect, getRefunds);
router.patch('/:id/status', protect, authorizeRoles('admin'), updateRefundStatus);

module.exports = router;
