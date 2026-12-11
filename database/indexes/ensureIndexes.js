/**
 * Index Management Script (ADBMS Section D & I)
 * Creates explicit single-field, unique, and compound indexes on collections
 * using idempotent MongoDB naming so Mongoose and native scripts stay aligned.
 */
const ensureAllIndexes = async (db) => {
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ role: 1 });

  await db.collection('products').createIndex({ sku: 1 }, { unique: true });
  await db.collection('products').createIndex({ category: 1 });
  await db.collection('products').createIndex({ category: 1, price: 1 });

  await db.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
  await db.collection('orders').createIndex({ customerId: 1 });
  await db.collection('orders').createIndex({ status: 1 });
  await db.collection('orders').createIndex({ customerId: 1, orderDate: -1 });

  await db.collection('returnRequests').createIndex({ returnNumber: 1 }, { unique: true });
  await db.collection('returnRequests').createIndex({ status: 1 });
  await db.collection('returnRequests').createIndex({ customerId: 1 });
  await db.collection('returnRequests').createIndex({ orderId: 1 });
  await db.collection('returnRequests').createIndex({ status: 1, createdAt: -1 });
  await db.collection('returnRequests').createIndex({ customerId: 1, status: 1 });

  await db.collection('refunds').createIndex({ refundNumber: 1 }, { unique: true });
  await db.collection('refunds').createIndex({ returnRequestId: 1 }, { unique: true });
  await db.collection('refunds').createIndex({ customerId: 1 });
  await db.collection('refunds').createIndex({ status: 1 });
  await db.collection('refunds').createIndex({ status: 1, processedAt: -1 });

  await db.collection('inventoryLogs').createIndex({ productId: 1, createdAt: -1 });
  await db.collection('inventoryLogs').createIndex({ changeType: 1 });

  await db.collection('refundLogs').createIndex({ createdAt: -1 });
  await db.collection('refundLogs').createIndex({ customerId: 1, createdAt: -1 });
  await db.collection('refundLogs').createIndex({ refundId: 1 });

  return listAllIndexes(db);
};

const listAllIndexes = async (db) => {
  const collections = [
    'users',
    'products',
    'orders',
    'returnRequests',
    'refunds',
    'refundLogs',
    'inventoryLogs'
  ];
  const summary = {};
  for (const col of collections) {
    try {
      summary[col] = await db.collection(col).indexes();
    } catch (error) {
      summary[col] = [];
    }
  }
  return summary;
};

module.exports = { ensureAllIndexes, listAllIndexes };
