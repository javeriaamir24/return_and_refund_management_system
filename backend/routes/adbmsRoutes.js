const express = require('express');
const router = express.Router();
const {
  getAdbmsOverview,
  runExplainDemo,
  runTransactionDemo,
  queryMongoViews,
  testSchemaValidation,
  getFileOrganizationSim,
  runQueryPlayground
} = require('../controllers/adbmsController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/overview', protect, authorizeRoles('admin'), getAdbmsOverview);
router.post('/explain', protect, authorizeRoles('admin'), runExplainDemo);
router.post('/transaction-demo', protect, authorizeRoles('admin'), runTransactionDemo);
router.get('/views', protect, authorizeRoles('admin'), queryMongoViews);
router.post('/schema-validation-test', protect, authorizeRoles('admin'), testSchemaValidation);
router.get('/file-organization-sim', protect, authorizeRoles('admin'), getFileOrganizationSim);
router.post('/query-playground', protect, authorizeRoles('admin'), runQueryPlayground);

module.exports = router;
