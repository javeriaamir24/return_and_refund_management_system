const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  adjustInventory,
  getInventoryLogs
} = require('../controllers/productController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/', protect, getProducts);
router.get('/inventory/logs', protect, authorizeRoles('admin'), getInventoryLogs);
router.get('/:id', protect, getProductById);
router.post('/', protect, authorizeRoles('admin'), createProduct);
router.put('/:id', protect, authorizeRoles('admin'), updateProduct);
router.patch('/:id/inventory', protect, authorizeRoles('admin'), adjustInventory);

module.exports = router;
