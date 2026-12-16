/**
 * ADBMS Concept: Indexing Strategies
 * File: backend/database/indexing/indexes.js
 *
 * Implements and demonstrates 4 index types in MongoDB:
 * 1. Unique Index   (users.email, products.sku, orders.orderNumber, refunds.returnRequestId)
 * 2. Single-Field   (orders.customerId, returnRequests.status, products.category)
 * 3. Compound Index (returnRequests { status: 1, createdAt: -1 }, products { category: 1, price: 1 })
 * 4. Text Index     (products { name: 'text', description: 'text', category: 'text' })
 */
const mongoose = require('mongoose');
const Product = require('../../models/Product');

const ensureAllIndexes = async (db = mongoose.connection.db) => {
  // Unique & Single-field indexes on users
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ role: 1 });

  // Unique, Single-field, Compound & Text index on products
  await db.collection('products').createIndex({ sku: 1 }, { unique: true });
  await db.collection('products').createIndex({ category: 1 });
  await db.collection('products').createIndex({ category: 1, price: 1 });
  await db
    .collection('products')
    .createIndex({ name: 'text', description: 'text', category: 'text' });

  // Orders indexes
  await db.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
  await db.collection('orders').createIndex({ customerId: 1 });
  await db.collection('orders').createIndex({ status: 1 });
  await db.collection('orders').createIndex({ customerId: 1, orderDate: -1 });

  // Return requests indexes
  await db.collection('returnRequests').createIndex({ returnNumber: 1 }, { unique: true });
  await db.collection('returnRequests').createIndex({ status: 1 });
  await db.collection('returnRequests').createIndex({ customerId: 1 });
  await db.collection('returnRequests').createIndex({ orderId: 1 });
  await db.collection('returnRequests').createIndex({ status: 1, createdAt: -1 });
  await db.collection('returnRequests').createIndex({ customerId: 1, status: 1 });

  // Refunds indexes (returnRequestId unique enforces strict 1-to-1 return-to-refund)
  await db.collection('refunds').createIndex({ refundNumber: 1 }, { unique: true });
  await db.collection('refunds').createIndex({ returnRequestId: 1 }, { unique: true });
  await db.collection('refunds').createIndex({ customerId: 1 });
  await db.collection('refunds').createIndex({ status: 1 });
  await db.collection('refunds').createIndex({ status: 1, processedAt: -1 });

  // Audit & notification indexes
  await db.collection('inventoryLogs').createIndex({ productId: 1, createdAt: -1 });
  await db.collection('inventoryLogs').createIndex({ changeType: 1 });
  await db.collection('refundLogs').createIndex({ createdAt: -1 });
  await db.collection('refundLogs').createIndex({ customerId: 1, createdAt: -1 });
  await db.collection('refundLogs').createIndex({ refundId: 1 });
  await db.collection('notifications').createIndex({ userId: 1, createdAt: -1 });
  await db.collection('notifications').createIndex({ userId: 1, isRead: 1 });

  return listIndexesByCollection(db);
};

const listIndexesByCollection = async (db = mongoose.connection.db) => {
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
  const summary = {};
  for (const col of collections) {
    try {
      summary[col] = await db.collection(col).indexes();
    } catch (_) {
      summary[col] = [];
    }
  }
  return summary;
};

/**
 * Demonstrates the MongoDB Text Index on `products` using $text search and textScore sorting.
 */
const runTextIndexSearch = async (keyword = 'wireless') => {
  const docs = await Product.find(
    { $text: { $search: keyword } },
    { score: { $meta: 'textScore' } }
  )
    .sort({ score: { $meta: 'textScore' } })
    .select('sku name category price description')
    .lean();

  const explain = await mongoose.connection.db
    .collection('products')
    .find({ $text: { $search: keyword } })
    .explain('executionStats');

  return {
    keyword,
    matchedCount: docs.length,
    results: docs,
    executionStats: {
      winningStage: explain.queryPlanner?.winningPlan?.stage,
      totalKeysExamined: explain.executionStats?.totalKeysExamined ?? 0,
      totalDocsExamined: explain.executionStats?.totalDocsExamined ?? 0,
      executionTimeMillis: explain.executionStats?.executionTimeMillis ?? 0
    }
  };
};

module.exports = { ensureAllIndexes, listIndexesByCollection, runTextIndexSearch };
