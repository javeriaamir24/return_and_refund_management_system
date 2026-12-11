const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ReturnRequest = require('../models/ReturnRequest');
const Refund = require('../models/Refund');
const User = require('../models/User');
const InventoryLog = require('../models/InventoryLog');
const { getTopologyStatus } = require('../config/db');
const { runWithAcidTransaction } = require('../services/transactionService');

/**
 * GET /api/adbms/overview (Admin)
 * Returns MongoDB topology, collection counts, and live indexes for all 6 collections.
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
      'inventoryLogs'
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

    res.json({
      success: true,
      topology,
      collectionStats
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/explain (Admin)
 * Executes real MongoDB explain('executionStats') comparing:
 * 1. Unindexed Full Collection Scan (COLLSCAN via hint $natural)
 * 2. Indexed Scan (IXSCAN using compound index)
 */
const runExplainDemo = async (req, res, next) => {
  try {
    const { target = 'returnRequests', status = 'Pending' } = req.body;
    const db = mongoose.connection.db;

    let queryObj = { status };
    let sortObj = { createdAt: -1 };
    let indexHint = { status: 1, createdAt: -1 };
    let collectionName = 'returnRequests';

    if (target === 'products') {
      collectionName = 'products';
      queryObj = { category: 'Electronics', price: { $gte: 50 } };
      sortObj = { price: 1 };
      indexHint = { category: 1, price: 1 };
    } else if (target === 'orders') {
      collectionName = 'orders';
      queryObj = { status: 'Delivered' };
      sortObj = { orderDate: -1 };
      indexHint = { status: 1 };
    }

    const col = db.collection(collectionName);

    const [collScanExplain, indexScanExplain] = await Promise.all([
      col.find(queryObj).sort(sortObj).hint({ $natural: 1 }).explain('executionStats'),
      col.find(queryObj).sort(sortObj).hint(indexHint).explain('executionStats')
    ]);

    const collectStages = (node, list = []) => {
      if (!node || typeof node !== 'object') return list;
      if (node.stage) list.push(node.stage);
      if (node.inputStage) collectStages(node.inputStage, list);
      if (Array.isArray(node.inputStages)) {
        node.inputStages.forEach((child) => collectStages(child, list));
      }
      return list;
    };

    const extractStats = (exp) => {
      const stats = exp.executionStats || {};
      const plan = exp.queryPlanner?.winningPlan || {};
      const stages = collectStages(plan);
      const scanStage = stages.includes('IXSCAN')
        ? 'IXSCAN'
        : stages.includes('COLLSCAN')
        ? 'COLLSCAN'
        : plan.stage || 'UNKNOWN';

      return {
        winningStage: plan.stage || 'UNKNOWN',
        scanStage,
        stagesPipeline: stages.join(' <- '),
        usedInMemorySort: stages.includes('SORT'),
        winningPlan: plan,
        nReturned: stats.nReturned ?? 0,
        executionTimeMillis: stats.executionTimeMillis ?? 0,
        totalKeysExamined: stats.totalKeysExamined ?? 0,
        totalDocsExamined: stats.totalDocsExamined ?? 0
      };
    };

    res.json({
      success: true,
      collection: collectionName,
      query: queryObj,
      sort: sortObj,
      indexUsed: indexHint,
      collectionScan: extractStats(collScanExplain),
      indexedScan: extractStats(indexScanExplain)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/transaction-demo (Admin)
 * Demonstrates real MongoDB multi-document ACID transaction (COMMIT vs ABORT/ROLLBACK).
 */
const runTransactionDemo = async (req, res) => {
  const { simulateFailure = false } = req.body;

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
          const err = new Error('Simulated mid-transaction failure to demonstrate ACID Atomicity & Rollback.');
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
 * GET /api/adbms/views (Admin)
 * Queries the 3 native MongoDB Views created in return_refund_db.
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
      if (names.includes(vName)) {
        viewsData[vName] = await db.collection(vName).find().limit(20).toArray();
      } else {
        viewsData[vName] = [];
      }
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
 * Attempts to insert an invalid document directly into MongoDB (bypassing Mongoose)
 * to prove MongoDB's native $jsonSchema validator blocks bad data at the database level.
 */
const testSchemaValidation = async (req, res) => {
  const db = mongoose.connection.db;
  const invalidDoc = {
    sku: 'INVALID-TEST',
    name: 'X', // too short
    category: 'InvalidCategory', // not in enum
    price: -99.99, // negative price
    stockQuantity: -5 // negative stock
  };

  try {
    await db.collection('products').insertOne(invalidDoc);
    res.json({
      success: false,
      blockedByDatabase: false,
      message:
        'Document was inserted because $jsonSchema validator is not yet attached. Run `npm run setup-db` in backend.'
    });
  } catch (error) {
    res.json({
      success: true,
      blockedByDatabase: true,
      attemptedDocument: invalidDoc,
      mongoErrorCode: error.code,
      mongoErrorMessage: error.message
    });
  }
};

/**
 * GET /api/adbms/file-organization-sim (Admin)
 * Educational simulation of Heap, Sequential, and Hashed file organization
 * using real product records from MongoDB.
 */
const getFileOrganizationSim = async (req, res, next) => {
  try {
    const products = await Product.find().select('sku name category price').lean();

    // 1. Heap file: unsorted insertion order
    const heapFile = products.map((p, idx) => ({
      slot: idx,
      sku: p.sku,
      name: p.name,
      price: p.price
    }));

    // 2. Sequential file: sorted by SKU search key
    const sequentialFile = [...products]
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .map((p, idx) => ({
        slot: idx,
        sku: p.sku,
        name: p.name,
        price: p.price
      }));

    // 3. Hashed file: simple ASCII sum modulo 5 buckets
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
      note: 'Educational simulation using live product SKUs. MongoDB itself stores documents using the WiredTiger B-Tree/LSM storage engine.',
      recordCount: products.length,
      heapFile,
      sequentialFile,
      hashBuckets
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/adbms/query-playground (Admin)
 * Safe, read-only MongoDB query console (similar to OneCompiler / mongosh)
 * allowing admins to run find, aggregate, countDocuments, or explain on whitelisted collections.
 */
const ALLOWED_PLAYGROUND_COLLECTIONS = [
  'users',
  'products',
  'orders',
  'returnRequests',
  'refunds',
  'refundLogs',
  'inventoryLogs',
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
      // Never project passwordHash even if users is queried
      const projection = collection === 'users' ? { passwordHash: 0 } : {};
      output = await col
        .find(parsedQuery, { projection })
        .sort(parsedSort)
        .limit(safeLimit)
        .toArray();
    } else if (operation === 'aggregate') {
      if (!Array.isArray(parsedQuery)) {
        return res.status(400).json({
          success: false,
          message: 'For aggregate(), pipeline must be a JSON array of stages such as [{"$match": ...}].'
        });
      }
      // Strip $out / $merge stages to guarantee read-only execution
      const hasWriteStage = parsedQuery.some(
        (stage) => stage && (Object.prototype.hasOwnProperty.call(stage, '$out') || Object.prototype.hasOwnProperty.call(stage, '$merge'))
      );
      if (hasWriteStage) {
        return res.status(400).json({
          success: false,
          message: '$out and $merge stages are disabled in the read-only query console.'
        });
      }
      const pipeline =
        collection === 'users'
          ? [...parsedQuery, { $project: { passwordHash: 0 } }]
          : parsedQuery;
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

    const durationMs = Date.now() - startMs;

    res.json({
      success: true,
      collection,
      operation,
      durationMs,
      resultCount: Array.isArray(output) ? output.length : 1,
      output
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getAdbmsOverview,
  runExplainDemo,
  runTransactionDemo,
  queryMongoViews,
  testSchemaValidation,
  getFileOrganizationSim,
  runQueryPlayground
};
