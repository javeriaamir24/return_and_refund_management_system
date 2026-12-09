const express = require('express');
const router = express.Router();
const { register, login, getMe, getAllCustomers } = require('../controllers/authController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/customers', protect, authorizeRoles('admin'), getAllCustomers);

module.exports = router;
