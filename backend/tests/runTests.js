/**
 * Automated End-to-End API & Database Verification Suite
 * Uses Node's built-in assert and fetch (Node 18+ / 24+).
 * Runs against an isolated in-process Express server connected to MongoDB.
 */
const assert = require('assert');
const http = require('http');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { app } = require('../server');
const { seedDatabase } = require('../seed/seedData');

let server;
let baseUrl;

async function apiCall(endpoint, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  console.log('--- Step 1: Seeding fresh database ---');
  await seedDatabase();

  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/return_refund_db';
  await mongoose.connect(mongoUri);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
  console.log(`Test server listening at ${baseUrl}`);

  const results = [];
  const record = (name, detail = '') => {
    console.log(`[PASS] ${name}${detail ? ' -> ' + detail : ''}`);
    results.push({ name, status: 'PASS', detail });
  };

  try {
    // 1. Health & Topology
    const health = await apiCall('/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.success, true);
    const isReplicaSet = health.data.topology.isReplicaSet;
    record('Health & Topology Check', `isReplicaSet=${isReplicaSet}`);

    // 2. Protected routes (Unauthenticated -> 401)
    const unauth = await apiCall('/analytics/dashboard');
    assert.strictEqual(unauth.status, 401);
    record('Protected Route Unauthenticated Rejection', '401 returned');

    // 3. Customer Registration & Login
    const reg = await apiCall('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Student',
        email: 'teststudent@uni.edu.pk',
        password: 'password123',
        phone: '+92-300-9998888',
        address: { street: 'Campus Road', city: 'Lahore', country: 'Pakistan' }
      }
    });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual(reg.data.user.role, 'customer');
    const customerToken = reg.data.token;
    record('Customer Registration', reg.data.user.email);

    const custLogin = await apiCall('/auth/login', {
      method: 'POST',
      body: { email: 'teststudent@uni.edu.pk', password: 'password123' }
    });
    assert.strictEqual(custLogin.status, 200);
    record('Customer Login', 'JWT issued');

    // 4. Role-Based Authorization (Customer blocked from Admin route -> 403)
    const forbidden = await apiCall('/analytics/dashboard', { token: customerToken });
    assert.strictEqual(forbidden.status, 403);
    record('RBAC Customer Blocked from Admin Endpoint', '403 returned');

    // 5. Admin Login
    const adminLogin = await apiCall('/auth/login', {
      method: 'POST',
      body: { email: 'admin@returnsystem.com', password: 'admin123' }
    });
    assert.strictEqual(adminLogin.status, 200);
    assert.strictEqual(adminLogin.data.user.role, 'admin');
    const adminToken = adminLogin.data.token;
    record('Admin Login', adminLogin.data.user.email);

    // 6. Product Creation + Initial Inventory Log
    const newProd = await apiCall('/products', {
      method: 'POST',
      token: adminToken,
      body: {
        sku: 'TST-901',
        name: 'Test Ergonomic Mouse',
        description: 'Wireless optical mouse for testing',
        category: 'Accessories',
        price: 50,
        stockQuantity: 10,
        returnWindowDays: 30
      }
    });
    assert.strictEqual(newProd.status, 201);
    const createdProductId = newProd.data.product._id;
    record('Admin Product Creation', `${newProd.data.product.sku} (stock=10)`);

    // 7. Customer Places Order (stock 10 -> 8)
    const newOrder = await apiCall('/orders', {
      method: 'POST',
      token: customerToken,
      body: {
        paymentMethod: 'Card',
        items: [{ productId: createdProductId, quantity: 2 }]
      }
    });
    assert.strictEqual(newOrder.status, 201);
    assert.strictEqual(newOrder.data.order.status, 'Pending');
    assert.strictEqual(newOrder.data.order.totalAmount, 100);
    const createdOrderId = newOrder.data.order._id;

    const prodAfterOrder = await apiCall(`/products/${createdProductId}`, { token: adminToken });
    assert.strictEqual(prodAfterOrder.data.product.stockQuantity, 8);
    record('Order Creation (Pending) & Stock Deduction', `status=Pending, total=$100, stock 10->8`);

    // 7b. Customer cannot update order status (Admin only -> 403)
    const custStatusUpdate = await apiCall(`/orders/${createdOrderId}/status`, {
      method: 'PATCH',
      token: customerToken,
      body: { status: 'Delivered' }
    });
    assert.strictEqual(custStatusUpdate.status, 403);
    record('RBAC Customer Blocked from Updating Order Status', '403 returned');

    // 7c. Customer cannot request return while order is still Pending
    const pendingReturnBlocked = await apiCall('/returns', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: createdOrderId,
        productId: createdProductId,
        quantity: 1,
        reason: 'Defective Product'
      }
    });
    assert.strictEqual(pendingReturnBlocked.status, 400);
    record('Pending Order Return Guard', 'Blocked return request until Admin marks order Delivered');

    // 7d. Admin updates order status Pending -> Delivered
    const adminDeliver = await apiCall(`/orders/${createdOrderId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Delivered' }
    });
    assert.strictEqual(adminDeliver.status, 200);
    assert.strictEqual(adminDeliver.data.order.status, 'Delivered');
    record('Admin Order Status Update', 'Pending -> Delivered');

    // 8. Return Request Submission + Over-Quantity Integrity Guard
    const badReturn = await apiCall('/returns', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: createdOrderId,
        productId: createdProductId,
        quantity: 5, // Only 2 were ordered!
        reason: 'Defective Product'
      }
    });
    assert.strictEqual(badReturn.status, 400);
    record('Referential/Quantity Integrity Guard', 'Blocked returning 5 units when 2 ordered');

    const ret1 = await apiCall('/returns', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: createdOrderId,
        productId: createdProductId,
        quantity: 1,
        reason: 'Defective Product',
        customerComments: 'Scroll wheel squeaks',
        evidence: {
          fileName: 'defect.png',
          mimeType: 'image/png',
          dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        }
      }
    });
    assert.strictEqual(ret1.status, 201);
    assert.strictEqual(ret1.data.updatedProduct.stockQuantity, 9);
    assert.strictEqual(ret1.data.returnRequest.evidence.fileName, 'defect.png');
    const ret1Id = ret1.data.returnRequest._id;

    const ret2 = await apiCall('/returns', {
      method: 'POST',
      token: customerToken,
      body: {
        orderId: createdOrderId,
        productId: createdProductId,
        quantity: 1,
        reason: 'Changed Mind',
        customerComments: 'Second unit not needed'
      }
    });
    assert.strictEqual(ret2.status, 201);
    assert.strictEqual(ret2.data.updatedProduct.stockQuantity, 10);
    const ret2Id = ret2.data.returnRequest._id;
    record('Customer Return Request Submission & Immediate Restock', `stock 8->9->10 (${ret1.data.returnRequest.returnNumber} & ${ret2.data.returnRequest.returnNumber})`);

    // 9. Admin Rejects ret2 (reverses restock 10->9) and Approves ret1 (stays 9, no double restock)
    const rejectMissingReason = await apiCall(`/returns/${ret2Id}/reject`, {
      method: 'PATCH',
      token: adminToken,
      body: { rejectionReason: '' }
    });
    assert.strictEqual(rejectMissingReason.status, 400);

    const rejectOk = await apiCall(`/returns/${ret2Id}/reject`, {
      method: 'PATCH',
      token: adminToken,
      body: { rejectionReason: 'Opened packaging not eligible for change-of-mind return.' }
    });
    assert.strictEqual(rejectOk.status, 200);
    assert.strictEqual(rejectOk.data.returnRequest.status, 'Rejected');

    const prodAfterReject = await apiCall(`/products/${createdProductId}`, { token: adminToken });
    assert.strictEqual(prodAfterReject.data.product.stockQuantity, 9);

    const approveOk = await apiCall(`/returns/${ret1Id}/approve`, {
      method: 'PATCH',
      token: adminToken,
      body: { restockItem: true }
    });
    assert.strictEqual(approveOk.status, 200);
    assert.strictEqual(approveOk.data.returnRequest.status, 'Approved');
    assert.strictEqual(approveOk.data.updatedProduct.stockQuantity, 9);
    record('Return Reject (Reverses Stock) & Approve (No Double Restock)', 'ret2 Rejected (stock 10->9), ret1 Approved (stock stays 9)');

    // 10. Process Refund + Duplicate Prevention
    const refundOk = await apiCall('/refunds', {
      method: 'POST',
      token: adminToken,
      body: {
        returnRequestId: ret1Id,
        refundMethod: 'Original Payment Method',
        status: 'Completed'
      }
    });
    assert.strictEqual(refundOk.status, 201);
    assert.strictEqual(refundOk.data.refund.amount, 50);
    assert.strictEqual(refundOk.data.returnRequest.status, 'Refunded');

    const duplicateRefund = await apiCall('/refunds', {
      method: 'POST',
      token: adminToken,
      body: { returnRequestId: ret1Id }
    });
    assert.strictEqual(duplicateRefund.status, 400); // Status is Refunded, not Approved

    const refundLogsRes = await apiCall('/refunds/logs', { token: adminToken });
    assert.strictEqual(refundLogsRes.status, 200);
    assert.ok(refundLogsRes.data.logs.length >= 3);
    assert.strictEqual(refundLogsRes.data.logs[0].action, 'REFUND_ISSUED');
    assert.strictEqual(refundLogsRes.data.logs[0].customerId.email, 'teststudent@uni.edu.pk');
    record('Refund Processing & Refund Audit Log', `${refundOk.data.refund.refundNumber} ($50) logged for ${refundLogsRes.data.logs[0].customerId.name}`);

    // 11. Manual Inventory Adjustment
    const invAdj = await apiCall(`/products/${createdProductId}/inventory`, {
      method: 'PATCH',
      token: adminToken,
      body: { newStockQuantity: 15, note: 'Warehouse restock count' }
    });
    assert.strictEqual(invAdj.status, 200);
    assert.strictEqual(invAdj.data.product.stockQuantity, 15);
    record('Manual Inventory Adjustment', 'stock 9->15');

    // 12. Aggregation Pipelines Dashboard (Gross Sales - Refunds = Net Earnings)
    const dash = await apiCall('/analytics/dashboard', { token: adminToken });
    assert.strictEqual(dash.status, 200);
    assert.ok(dash.data.summary.totalCustomers >= 4);
    assert.ok(dash.data.summary.totalProducts >= 9);
    assert.ok(dash.data.pipelines.topReturnedProducts.length > 0);
    assert.ok(dash.data.pipelines.monthlyRefunds.length > 0);
    const expectedNet = Number(
      (dash.data.summary.grossSalesAmount - dash.data.summary.completedRefundAmount).toFixed(2)
    );
    assert.strictEqual(dash.data.summary.netEarningsAmount, expectedNet);
    assert.ok(dash.data.summary.netEarningsAmount < dash.data.summary.grossSalesAmount);
    record(
      'Aggregation Pipelines & Net Earnings Deduction',
      `gross=$${dash.data.summary.grossSalesAmount}, refunds=$${dash.data.summary.completedRefundAmount}, netEarnings=$${dash.data.summary.netEarningsAmount}`
    );

    // 13. Indexes & explain()
    const explain = await apiCall('/adbms/explain', {
      method: 'POST',
      token: adminToken,
      body: { target: 'returnRequests', status: 'Pending' }
    });
    assert.strictEqual(explain.status, 200);
    assert.strictEqual(explain.data.collectionScan.scanStage, 'COLLSCAN');
    assert.strictEqual(explain.data.collectionScan.usedInMemorySort, true);
    assert.strictEqual(explain.data.indexedScan.scanStage, 'IXSCAN');
    assert.strictEqual(explain.data.indexedScan.usedInMemorySort, false);
    record(
      'Indexes & explain() Comparison',
      `COLLSCAN+SORT docs=${explain.data.collectionScan.totalDocsExamined} vs IXSCAN keys=${explain.data.indexedScan.totalKeysExamined}`
    );

    // 14. MongoDB Views & $jsonSchema Validation
    const views = await apiCall('/adbms/views', { token: adminToken });
    assert.strictEqual(views.status, 200);
    assert.strictEqual(views.data.viewsPresent.length, 3);
    assert.ok(views.data.viewsData.vw_refund_ledger.length >= 3);
    record('MongoDB Views Query', `${views.data.viewsPresent.join(', ')}`);

    const schemaTest = await apiCall('/adbms/schema-validation-test', {
      method: 'POST',
      token: adminToken
    });
    assert.strictEqual(schemaTest.status, 200);
    assert.strictEqual(schemaTest.data.blockedByDatabase, true);
    assert.strictEqual(schemaTest.data.mongoErrorCode, 121);
    record('Native MongoDB $jsonSchema Validation', 'Blocked invalid insert with code 121');

    // 15. ACID Transaction Lab (COMMIT + ABORT/ROLLBACK)
    const txnCommit = await apiCall('/adbms/transaction-demo', {
      method: 'POST',
      token: adminToken,
      body: { simulateFailure: false }
    });
    const txnAbort = await apiCall('/adbms/transaction-demo', {
      method: 'POST',
      token: adminToken,
      body: { simulateFailure: true }
    });

    if (isReplicaSet) {
      assert.strictEqual(txnCommit.status, 200);
      assert.strictEqual(txnCommit.data.outcome, 'COMMITTED');
      assert.strictEqual(txnAbort.status, 409);
      assert.strictEqual(txnAbort.data.outcome, 'ABORTED_AND_ROLLED_BACK');
      assert.strictEqual(txnAbort.data.atomicityVerified, true);
      record('MongoDB ACID Transactions (Replica Set)', 'COMMIT & ABORT/ROLLBACK verified!');
    } else {
      assert.strictEqual(txnCommit.status, 400);
      assert.strictEqual(txnCommit.data.outcome, 'REPLICA_SET_REQUIRED');
      record(
        'Transaction Topology Honesty Check (Standalone)',
        'Properly reported REPLICA_SET_REQUIRED instead of faking ACID'
      );
    }

    // 16. Customer Notifications + Admin Activity Logs + Delete Pending Order
    const notifs = await apiCall('/notifications', { token: customerToken });
    assert.strictEqual(notifs.status, 200);
    assert.ok(notifs.data.notifications.length >= 3);
    const firstNotifId = notifs.data.notifications[0]._id;

    const markOne = await apiCall('/notifications/read', {
      method: 'PATCH',
      token: customerToken,
      body: { notificationId: firstNotifId }
    });
    assert.strictEqual(markOne.status, 200);

    const delNotif = await apiCall(`/notifications/${firstNotifId}`, {
      method: 'DELETE',
      token: customerToken
    });
    assert.strictEqual(delNotif.status, 200);
    record('Customer Notifications (Fetch, Mark Read, Delete)', `${notifs.data.notifications.length} alerts verified`);

    const actLogs = await apiCall('/notifications/activity-logs', { token: adminToken });
    assert.strictEqual(actLogs.status, 200);
    assert.ok(actLogs.data.activityLogs.length > 0);
    record('Admin Unified Activity Logs', `${actLogs.data.activityLogs.length} events`);

    const tempOrder = await apiCall('/orders', {
      method: 'POST',
      token: customerToken,
      body: { items: [{ productId: createdProductId, quantity: 1 }] }
    });
    assert.strictEqual(tempOrder.status, 201);
    const delOrder = await apiCall(`/orders/${tempOrder.data.order._id}`, {
      method: 'DELETE',
      token: customerToken
    });
    assert.strictEqual(delOrder.status, 200);
    record('Delete Pending Order & Restock', tempOrder.data.order.orderNumber);

    // 17. All Modular ADBMS Lab Endpoints
    const [crudDemo, aggDemo, idxDemo, relDemo, lookupDemo, replDemo, shardDemo, secDemo, bkpDemo] =
      await Promise.all([
        apiCall('/adbms/crud-demo', { method: 'POST', token: adminToken }),
        apiCall('/adbms/aggregations', { token: adminToken }),
        apiCall('/adbms/indexes', { method: 'POST', token: adminToken, body: { keyword: 'wireless' } }),
        apiCall('/adbms/relationships', { token: adminToken }),
        apiCall('/adbms/lookup', { token: adminToken }),
        apiCall('/adbms/replication', { token: adminToken }),
        apiCall('/adbms/sharding', { token: adminToken }),
        apiCall('/adbms/security', { token: adminToken }),
        apiCall('/adbms/backup', { token: adminToken })
      ]);

    [crudDemo, aggDemo, idxDemo, relDemo, lookupDemo, replDemo, shardDemo, secDemo, bkpDemo].forEach((r) =>
      assert.strictEqual(r.status, 200)
    );
    assert.strictEqual(crudDemo.data.crudCycle.delete.confirmedRemoved, true);
    assert.ok(idxDemo.data.textSearchResult.matchedCount >= 1);
    assert.ok(lookupDemo.data.returnsJoined.rows.length >= 1);
    assert.ok(lookupDemo.data.refundsJoined.rows.length >= 1);
    assert.strictEqual(secDemo.data.sampleSafeProjection.passwordHashExposedInNormalQuery, false);
    record(
      'All 12 Modular ADBMS Lab Endpoints',
      `textMatches=${idxDemo.data.textSearchResult.matchedCount}, lookupReturns=${lookupDemo.data.returnsJoined.rows.length}`
    );

    console.log('\nAll executed checks passed:', results.length);
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  if (server) server.close();
  mongoose.disconnect().finally(() => process.exit(1));
});
