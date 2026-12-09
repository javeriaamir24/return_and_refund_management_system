const express = require('express');
const router = express.Router();
const {
  createReturnRequest,
  getReturnRequests,
  getReturnRequestById,
  approveReturnRequest,
  rejectReturnRequest
} = require('../controllers/returnController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/', protect, createReturnRequest);
router.get('/', protect, getReturnRequests);
router.get('/:id', protect, getReturnRequestById);
router.patch('/:id/approve', protect, authorizeRoles('admin'), approveReturnRequest);
router.patch('/:id/reject', protect, authorizeRoles('admin'), rejectReturnRequest);

module.exports = router;
