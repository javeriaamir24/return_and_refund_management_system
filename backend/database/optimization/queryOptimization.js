/**
 * ADBMS Concept: Query Optimization
 * File: backend/database/optimization/queryOptimization.js
 *
 * Demonstrates:
 * 1. explain("executionStats") comparing COLLSCAN vs IXSCAN
 * 2. Eliminating blocking in-memory SORT stages via compound ESR indexes
 * 3. Efficient filtering + pagination (skip/limit)
 */
const mongoose = require('mongoose');
const Order = require('../../models/Order');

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

const compareIndexedVsUnindexedExplain = async ({ target = 'returnRequests', status = 'Pending' } = {}) => {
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

  return {
    collection: collectionName,
    query: queryObj,
    sort: sortObj,
    indexUsed: indexHint,
    collectionScan: extractStats(collScanExplain),
    indexedScan: extractStats(indexScanExplain)
  };
};

/**
 * Demonstrates efficient filtered pagination on orders using index sort + limit/skip.
 */
const runPaginatedOrdersQuery = async ({ status = null, page = 1, limit = 4 } = {}) => {
  const filter = status && status !== 'All' ? { status } : {};
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 4, 1), 25);
  const skip = (safePage - 1) * safeLimit;

  const [totalCount, items] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter)
      .select('orderNumber status totalAmount paymentMethod orderDate')
      .sort({ orderDate: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean()
  ]);

  return {
    filter,
    page: safePage,
    limit: safeLimit,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / safeLimit)),
    items
  };
};

module.exports = {
  compareIndexedVsUnindexedExplain,
  runPaginatedOrdersQuery
};
