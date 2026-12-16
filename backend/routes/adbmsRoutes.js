const express = require('express');
const router = express.Router();
const {
  getAdbmsOverview,
  runCrudDemo,
  getAggregationDemos,
  runIndexingDemo,
  runExplainDemo,
  runTransactionDemo,
  getRelationshipsDemo,
  getLookupDemo,
  queryMongoViews,
  testSchemaValidation,
  getReplicationDemo,
  getShardingDemo,
  getSecurityDemo,
  getBackupDemo,
  getFileOrganizationSim,
  runQueryPlayground
} = require('../controllers/adbmsController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get('/overview', protect, authorizeRoles('admin'), getAdbmsOverview);
router.post('/crud-demo', protect, authorizeRoles('admin'), runCrudDemo);
router.get('/aggregations', protect, authorizeRoles('admin'), getAggregationDemos);
router.post('/indexes', protect, authorizeRoles('admin'), runIndexingDemo);
router.post('/explain', protect, authorizeRoles('admin'), runExplainDemo);
router.post('/transaction-demo', protect, authorizeRoles('admin'), runTransactionDemo);
router.get('/relationships', protect, authorizeRoles('admin'), getRelationshipsDemo);
router.get('/lookup', protect, authorizeRoles('admin'), getLookupDemo);
router.get('/views', protect, authorizeRoles('admin'), queryMongoViews);
router.post('/schema-validation-test', protect, authorizeRoles('admin'), testSchemaValidation);
router.get('/replication', protect, authorizeRoles('admin'), getReplicationDemo);
router.get('/sharding', protect, authorizeRoles('admin'), getShardingDemo);
router.get('/security', protect, authorizeRoles('admin'), getSecurityDemo);
router.get('/backup', protect, authorizeRoles('admin'), getBackupDemo);
router.get('/file-organization-sim', protect, authorizeRoles('admin'), getFileOrganizationSim);
router.post('/query-playground', protect, authorizeRoles('admin'), runQueryPlayground);

module.exports = router;
