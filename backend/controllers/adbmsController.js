const mongoose = require('mongoose');
const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const Notification = require('../models/Notification');
const { getTopologyStatus } = require('../config/database');

const { insertNotification } = require('../database/crud/insert');
const { findOrders, findReturnRequests } = require('../database/crud/find');
const { markNotificationsRead } = require('../database/crud/update');
const { deleteNotificationById } = require('../database/crud/delete');

const { getSalesAggregation } = require('../database/aggregation/salesAggregation');
const {
  getRefundSummaryAggregation,
  getMonthlyRefundReport
} = require('../database/aggregation/refundAggregation');
const {
  getReturnsByStatus,
  getReturnedOrdersCount,
  getMostReturnedProducts
} = require('../database/aggregation/returnAnalytics');

const { ensureAllIndexes, runTextIndexSearch } = require('../database/indexing/indexes');
const { runWithAcidTransaction } = require('../database/transactions/refundTransaction');
const { inspectEmbeddedDocuments } = require('../database/relationships/embeddedDocuments');
const { inspectReferencedDocuments } = require('../database/relationships/referencedDocuments');
const {
  getReturnsWithCustomerAndOrderLookup,
  getRefundsWithReturnLookup
} = require('../database/lookup/returnLookup');
const {
  getValidationRulesSummary,
  testNativeValidationRejection
} = require('../database/validation/schemaValidation');
const { inspectReplicationStatus } = require('../database/replication/replicaSet');
const { inspectShardingArchitecture } = require('../database/sharding/sharding');
const {
  compareIndexedVsUnindexedExplain,
  runPaginatedOrdersQuery
} = require('../database/optimization/queryOptimization');
const { inspectSecurityPosture } = require('../database/security/databaseSecurity');
const { getBackupRecoveryGuide } = require('../database/backup/backupRecovery');

/**
 * GET /api/adbms/overview (Admin)
 */
const getAdbmsOverview = async (req, res, next) => {
  try {
    const db = mongoose.connection.db;
    const topology = await getTopologyStatus();
    const collections = [
      'users',
      'products',
      'orders',
      'returnRequests',
      'refunds',
      'refundLogs',
      'inventoryLogs',
      'notifications'
    ];

    const collectionStats = [];
    for (const name of collections) {
      const count = await db.collection(name).countDocuments();
      const indexes = await db.collection(name).indexes();
      collectionStats.push({
        collection: name,
        documentCount: count,
        indexCount: indexes.length,
        indexes: indexes.map((idx) => ({
          name: idx.name,
          key: idx.key,
          unique: Boolean(idx.unique)
        }))
      });
    }

    res.json({ success: true, topology, collectionStats });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/crud-demo (Admin)
 * Runs safe live Create -> Read -> Update -> Delete on a temporary sandbox Notification
 * plus reads live Orders and ReturnRequests. Never alters production orders/users.
 */
const runCrudDemo = async (req, res, next) => {
  try {
    const inserted = await insertNotification({
      userId: req.user._id,
      title: 'ADBMS CRUD Demo Record',
      message: 'Temporary document inserted to demonstrate Create, Read, Update, and Delete.',
      type: 'SYSTEM'
    });

    const foundBeforeUpdate = await Notification.findById(inserted._id).lean();
    const updated = await markNotificationsRead(req.user._id, inserted._id);
    const deleted = await deleteNotificationById(inserted._id, req.user._id);

    const [recentOrders, recentReturns] = await Promise.all([
      findOrders({}, 3),
      findReturnRequests({}, 3)
    ]);

    res.json({
      success: true,
      crudCycle: {
        insert: { _id: inserted._id, title: inserted.title, isRead: inserted.isRead },
        find: { _id: foundBeforeUpdate?._id, isRead: foundBeforeUpdate?.isRead },
        update: { _id: updated?._id, isRead: updated?.isRead },
        delete: { deletedId: deleted?._id, confirmedRemoved: Boolean(deleted) }
      },
      sampleReads: {
        ordersCountReturned: recentOrders.length,
        returnsCountReturned: recentReturns.length,
        latestOrderNumbers: recentOrders.map((o) => `${o.orderNumber} (${o.status})`),
        latestReturnNumbers: recentReturns.map((r) => `${r.returnNumber} (${r.status})`)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/aggregations (Admin)
 */
const getAggregationDemos = async (req, res, next) => {
  try {
    const [sales, refundSummary, monthlyRefunds, returnsByStatus, returnedOrders, topProducts] =
      await Promise.all([
        getSalesAggregation(),
        getRefundSummaryAggregation(),
        getMonthlyRefundReport(),
        getReturnsByStatus(),
        getReturnedOrdersCount(),
        getMostReturnedProducts(5)
      ]);

    res.json({
      success: true,
      pipelines: {
        salesAggregation: sales,
        refundSummaryAggregation: refundSummary,
        monthlyRefundReport: monthlyRefunds,
        returnsByStatus,
        returnedOrdersCount: returnedOrders,
        mostReturnedProducts: topProducts
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/indexes (Admin)
 * Ensures all indexes (Single, Compound, Unique, Text) and runs a live Text Index search.
 */
const runIndexingDemo = async (req, res, next) => {
  try {
    const { keyword = 'wireless' } = req.body || {};
    const indexesByCollection = await ensureAllIndexes(mongoose.connection.db);
    const textSearchResult = await runTextIndexSearch(keyword);

    res.json({
      success: true,
      textSearchResult,
      indexesByCollection
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/explain (Admin)
 * Compares COLLSCAN vs IXSCAN using explain("executionStats") and runs paginated query.
 */
const runExplainDemo = async (req, res, next) => {
  try {
    const { target = 'returnRequests', status = 'Pending', page = 1, limit = 4 } = req.body || {};
    const [explainComparison, paginatedOrders] = await Promise.all([
      compareIndexedVsUnindexedExplain({ target, status }),
      runPaginatedOrdersQuery({ page, limit })
    ]);

    res.json({
      success: true,
      ...explainComparison,
      paginatedOrders
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/transaction-demo (Admin)
 */
const runTransactionDemo = async (req, res) => {
  const { simulateFailure = false } = req.body || {};

  const productBefore = await Product.findOne().sort({ createdAt: 1 });
  if (!productBefore) {
    return res.status(404).json({ success: false, message: 'No products found for demo.' });
  }

  const initialStock = productBefore.stockQuantity;
  const logCountBefore = await InventoryLog.countDocuments();

  try {
    const { result, transactionMeta } = await runWithAcidTransaction(
      'ADBMS ACID Transaction Lab Demo',
      async (session, steps) => {
        const opts = session ? { session } : {};
        const product = await Product.findById(productBefore._id, null, opts);

        const prev = product.stockQuantity;
        product.stockQuantity = prev + 1;
        await product.save(opts);

        steps.push({
          step: 'WRITE_1_PRODUCT_STOCK',
          detail: `Temporarily incremented ${product.sku} stock: ${prev} -> ${product.stockQuantity}`,
          timestamp: new Date().toISOString()
        });

        await InventoryLog.create(
          [
            {
              productId: product._id,
              changeType: 'ADMIN_ADJUSTMENT',
              quantityChange: 1,
              previousStock: prev,
              newStock: product.stockQuantity,
              referenceType: 'Manual',
              performedBy: req.user._id,
              note: 'ADBMS Transaction Lab verification write'
            }
          ],
          opts
        );

        steps.push({
          step: 'WRITE_2_INVENTORY_LOG',
          detail: 'Inserted matching audit row into inventoryLogs.',
          timestamp: new Date().toISOString()
        });

        if (simulateFailure) {
          steps.push({
            step: 'SIMULATED_FAILURE_TRIGGERED',
            detail: 'Simulated crash/constraint error mid-transaction before commit!',
            timestamp: new Date().toISOString()
          });
          const err = new Error(
            'Simulated mid-transaction failure to demonstrate ACID Atomicity & Rollback.'
          );
          err.statusCode = 409;
          throw err;
        }

        return { productId: product._id, sku: product.sku, newStock: product.stockQuantity };
      },
      { requireRealTransaction: true }
    );

    const logCountAfter = await InventoryLog.countDocuments();

    res.json({
      success: true,
      outcome: 'COMMITTED',
      before: { stockQuantity: initialStock, inventoryLogCount: logCountBefore },
      after: { stockQuantity: result.newStock, inventoryLogCount: logCountAfter },
      transactionMeta
    });
  } catch (error) {
    const productAfter = await Product.findById(productBefore._id);
    const logCountAfter = await InventoryLog.countDocuments();

    res.status(error.statusCode || 400).json({
      success: false,
      outcome: error.transactionMeta ? 'ABORTED_AND_ROLLED_BACK' : 'REPLICA_SET_REQUIRED',
      message: error.message,
      before: { stockQuantity: initialStock, inventoryLogCount: logCountBefore },
      after: {
        stockQuantity: productAfter ? productAfter.stockQuantity : initialStock,
        inventoryLogCount: logCountAfter
      },
      atomicityVerified:
        productAfter &&
        productAfter.stockQuantity === initialStock &&
        logCountAfter === logCountBefore,
      transactionMeta: error.transactionMeta || null
    });
  }
};

/**
 * GET /api/adbms/relationships (Admin)
 */
const getRelationshipsDemo = async (req, res, next) => {
  try {
    const [embedded, referenced] = await Promise.all([
      inspectEmbeddedDocuments(),
      inspectReferencedDocuments()
    ]);
    res.json({ success: true, embedded, referenced });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/lookup (Admin)
 */
const getLookupDemo = async (req, res, next) => {
  try {
    const [returnsJoined, refundsJoined] = await Promise.all([
      getReturnsWithCustomerAndOrderLookup(10),
      getRefundsWithReturnLookup(10)
    ]);
    res.json({ success: true, returnsJoined, refundsJoined });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/views (Admin)
 */
const queryMongoViews = async (req, res, next) => {
  try {
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const names = collections.map((c) => c.name);

    const viewNames = [
      'vw_customer_return_summary',
      'vw_product_return_analytics',
      'vw_refund_ledger'
    ];

    const viewsData = {};
    for (const vName of viewNames) {
      viewsData[vName] = names.includes(vName)
        ? await db.collection(vName).find().limit(20).toArray()
        : [];
    }

    res.json({
      success: true,
      viewsPresent: viewNames.filter((v) => names.includes(v)),
      viewsData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/schema-validation-test (Admin)
 */
const testSchemaValidation = async (req, res, next) => {
  try {
    const [rulesSummary, testResult] = await Promise.all([
      getValidationRulesSummary(mongoose.connection.db),
      testNativeValidationRejection(mongoose.connection.db)
    ]);

    res.json({
      ...testResult,
      rulesSummary
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/replication (Admin)
 */
const getReplicationDemo = async (req, res, next) => {
  try {
    const data = await inspectReplicationStatus();
    res.json({ success: true, ...data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/sharding (Admin)
 */
const getShardingDemo = async (req, res, next) => {
  try {
    const data = await inspectShardingArchitecture();
    res.json({ success: true, ...data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/security (Admin)
 */
const getSecurityDemo = async (req, res, next) => {
  try {
    const data = await inspectSecurityPosture();
    res.json({ success: true, ...data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/backup (Admin)
 */
const getBackupDemo = async (req, res, next) => {
  try {
    const data = await getBackupRecoveryGuide();
    res.json({ success: true, ...data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/adbms/file-organization-sim (Admin)
 */
const getFileOrganizationSim = async (req, res, next) => {
  try {
    const products = await Product.find().select('sku name category price').lean();
    const heapFile = products.map((p, idx) => ({
      slot: idx,
      sku: p.sku,
      name: p.name,
      price: p.price
    }));

    const sequentialFile = [...products]
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .map((p, idx) => ({
        slot: idx,
        sku: p.sku,
        name: p.name,
        price: p.price
      }));

    const bucketCount = 5;
    const hashBuckets = Array.from({ length: bucketCount }, (_, i) => ({
      bucket: i,
      records: []
    }));

    products.forEach((p) => {
      const asciiSum = p.sku.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const bucketIdx = asciiSum % bucketCount;
      hashBuckets[bucketIdx].records.push({
        sku: p.sku,
        name: p.name,
        hashCalculation: `${asciiSum} % ${bucketCount} = ${bucketIdx}`
      });
    });

    res.json({
      success: true,
      note: 'Educational simulation using live product SKUs. MongoDB itself stores documents using the WiredTiger B-Tree engine.',
      recordCount: products.length,
      heapFile,
      sequentialFile,
      hashBuckets
    });
  } catch (error) {
    next(error);
  }
};

const ALLOWED_PLAYGROUND_COLLECTIONS = [
  'users',
  'products',
  'orders',
  'returnRequests',
  'refunds',
  'refundLogs',
  'inventoryLogs',
  'notifications',
  'vw_customer_return_summary',
  'vw_product_return_analytics',
  'vw_refund_ledger'
];

const runQueryPlayground = async (req, res) => {
  try {
    const {
      collection = 'products',
      operation = 'find',
      query = '{}',
      sort = '{}',
      limit = 20
    } = req.body;

    if (!ALLOWED_PLAYGROUND_COLLECTIONS.includes(collection)) {
      return res.status(400).json({
        success: false,
        message: `Collection '${collection}' is not allowed in the read-only playground.`
      });
    }

    let parsedQuery;
    let parsedSort = {};
    try {
      parsedQuery = typeof query === 'string' ? JSON.parse(query || '{}') : query;
      parsedSort = typeof sort === 'string' ? JSON.parse(sort || '{}') : sort;
    } catch (parseErr) {
      return res.status(400).json({
        success: false,
        message: `Invalid JSON syntax: ${parseErr.message}`
      });
    }

    const db = mongoose.connection.db;
    const col = db.collection(collection);
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const startMs = Date.now();

    let output;
    if (operation === 'find') {
      if (Array.isArray(parsedQuery) || typeof parsedQuery !== 'object' || parsedQuery === null) {
        return res.status(400).json({
          success: false,
          message: 'For find(), query must be a JSON object such as {"category": "Audio"}.'
        });
      }
      const projection = collection === 'users' ? { passwordHash: 0 } : {};
      output = await col.find(parsedQuery, { projection }).sort(parsedSort).limit(safeLimit).toArray();
    } else if (operation === 'aggregate') {
      if (!Array.isArray(parsedQuery)) {
        return res.status(400).json({
          success: false,
          message: 'For aggregate(), pipeline must be a JSON array of stages.'
        });
      }
      const hasWriteStage = parsedQuery.some(
        (stage) =>
          stage &&
          (Object.prototype.hasOwnProperty.call(stage, '$out') ||
            Object.prototype.hasOwnProperty.call(stage, '$merge'))
      );
      if (hasWriteStage) {
        return res.status(400).json({
          success: false,
          message: '$out and $merge stages are disabled in the read-only query console.'
        });
      }
      const pipeline =
        collection === 'users' ? [...parsedQuery, { $project: { passwordHash: 0 } }] : parsedQuery;
      output = await col.aggregate(pipeline).toArray();
    } else if (operation === 'countDocuments') {
      output = { count: await col.countDocuments(parsedQuery || {}) };
    } else if (operation === 'explain') {
      const exp = await col.find(parsedQuery || {}).sort(parsedSort).explain('executionStats');
      output = {
        winningPlan: exp.queryPlanner?.winningPlan,
        executionStats: {
          nReturned: exp.executionStats?.nReturned,
          totalDocsExamined: exp.executionStats?.totalDocsExamined,
          totalKeysExamined: exp.executionStats?.totalKeysExamined,
          executionTimeMillis: exp.executionStats?.executionTimeMillis
        }
      };
    } else {
      return res.status(400).json({
        success: false,
        message: 'Supported operations: find, aggregate, countDocuments, explain.'
      });
    }

    res.json({
      success: true,
      collection,
      operation,
      durationMs: Date.now() - startMs,
      resultCount: Array.isArray(output) ? output.length : 1,
      output
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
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
};
