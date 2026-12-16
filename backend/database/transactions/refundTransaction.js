/**
 * ADBMS Concept: Transactions & ACID Properties
 * File: backend/database/transactions/refundTransaction.js
 *
 * Uses MongoDB ClientSession + startTransaction() + commitTransaction() / abortTransaction()
 * to process refunds atomically across:
 * 1. refunds collection (insert refund)
 * 2. returnRequests collection (mark status 'Refunded')
 * 3. orders collection (mark 'Returned' or 'Partially Returned')
 * 4. products / inventoryLogs (restock if business rule requires and not yet restocked)
 * 5. refundLogs & notifications (record audit log & customer alert)
 *
 * NOTE: Multi-document ACID transactions require a MongoDB Replica Set (e.g., local rs0).
 */
const mongoose = require('mongoose');
const { getTopologyStatus } = require('../../config/database');
const Refund = require('../../models/Refund');
const RefundLog = require('../../models/RefundLog');
const ReturnRequest = require('../../models/ReturnRequest');
const Order = require('../../models/Order');
const Product = require('../../models/Product');
const InventoryLog = require('../../models/InventoryLog');
const Notification = require('../../models/Notification');
const User = require('../../models/User');

const runWithAcidTransaction = async (operationName, workFn, options = {}) => {
  const { requireRealTransaction = false } = options;
  const topology = await getTopologyStatus();
  const lifecycleSteps = [];
  const startedAt = new Date().toISOString();

  if (!topology.supportsMultiDocTransactions) {
    if (requireRealTransaction) {
      const err = new Error(
        'MongoDB is currently running in standalone mode. Multi-document ACID transactions require a Replica Set (single-node rs0). Follow database/scripts/setup-replicaset-instructions.txt.'
      );
      err.statusCode = 400;
      throw err;
    }

    lifecycleSteps.push({
      step: 'TOPOLOGY_CHECK',
      detail: 'Standalone MongoDB detected (no replica set). Running sequential writes without multi-document rollback.',
      timestamp: new Date().toISOString()
    });

    const result = await workFn(null, lifecycleSteps);

    lifecycleSteps.push({
      step: 'STANDALONE_COMPLETED',
      detail: `${operationName} completed on standalone server. Enable rs0 for true multi-document ACID rollback.`,
      timestamp: new Date().toISOString()
    });

    return {
      result,
      transactionMeta: {
        operationName,
        usedRealAcidTransaction: false,
        mode: 'STANDALONE_WARNING',
        warning:
          'MongoDB is running in standalone mode. Multi-document ACID transactions require a replica set (rs0).',
        startedAt,
        completedAt: new Date().toISOString(),
        lifecycleSteps
      }
    };
  }

  const session = await mongoose.startSession();
  lifecycleSteps.push({
    step: 'SESSION_STARTED',
    detail: `Created ClientSession on Replica Set '${topology.setName || 'cluster'}'.`,
    timestamp: new Date().toISOString()
  });

  try {
    session.startTransaction({
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' }
    });

    lifecycleSteps.push({
      step: 'TRANSACTION_STARTED',
      detail: 'Started ACID transaction (readConcern: snapshot, writeConcern: majority).',
      timestamp: new Date().toISOString()
    });

    const result = await workFn(session, lifecycleSteps);

    await session.commitTransaction();
    lifecycleSteps.push({
      step: 'TRANSACTION_COMMITTED',
      detail: `${operationName} committed atomically across all collections.`,
      timestamp: new Date().toISOString()
    });

    return {
      result,
      transactionMeta: {
        operationName,
        usedRealAcidTransaction: true,
        mode: 'REPLICA_SET_ACID_TRANSACTION',
        replicaSet: topology.setName,
        startedAt,
        completedAt: new Date().toISOString(),
        lifecycleSteps
      }
    };
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
      lifecycleSteps.push({
        step: 'TRANSACTION_ABORTED_ROLLBACK',
        detail: `Error (${error.message}). All writes rolled back atomically.`,
        timestamp: new Date().toISOString()
      });
    }
    error.transactionMeta = {
      operationName,
      usedRealAcidTransaction: true,
      mode: 'REPLICA_SET_ABORTED',
      replicaSet: topology.setName,
      startedAt,
      completedAt: new Date().toISOString(),
      lifecycleSteps
    };
    throw error;
  } finally {
    await session.endSession();
  }
};

/**
 * Executes the complete Refund Processing workflow inside an ACID transaction.
 */
const executeRefundTransaction = async ({
  returnRequestId,
  refundMethod = 'Original Payment Method',
  status = 'Completed',
  notes = '',
  adminUserId
}) => {
  return runWithAcidTransaction('Process Refund & Update Return/Order', async (session, steps) => {
    const opts = session ? { session } : {};

    // 1. Validate return request
    const ret = await ReturnRequest.findById(returnRequestId, null, opts);
    if (!ret) {
      const err = new Error('Return request not found.');
      err.statusCode = 404;
      throw err;
    }

    if (ret.status !== 'Approved') {
      const err = new Error(
        `Refund can only be processed for an Approved return request. Current status: ${ret.status}.`
      );
      err.statusCode = 400;
      throw err;
    }

    // 2. Verify refund amount & prevent duplicate refunds
    if (ret.requestedRefundAmount < 0) {
      const err = new Error('Invalid refund amount.');
      err.statusCode = 400;
      throw err;
    }

    const existingRefund = await Refund.findOne({ returnRequestId: ret._id }, null, opts);
    if (existingRefund) {
      const err = new Error('A refund has already been created for this return request.');
      err.statusCode = 409;
      throw err;
    }

    // 3. Create Refund record
    const count = await Refund.countDocuments({}, opts);
    const refundNumber = `RFD-${new Date().getFullYear()}-${String(count + 1).padStart(
      4,
      '0'
    )}-${Math.floor(10 + Math.random() * 89)}`;
    const txnRef = `TXN-${Date.now().toString().slice(-8)}`;

    const [refund] = await Refund.create(
      [
        {
          refundNumber,
          returnRequestId: ret._id,
          orderId: ret.orderId,
          customerId: ret.customerId,
          amount: ret.requestedRefundAmount,
          refundMethod,
          status,
          transactionReference: txnRef,
          processedBy: adminUserId,
          processedAt: new Date(),
          notes: notes || `Refund processed for ${ret.returnNumber}`
        }
      ],
      opts
    );

    steps.push({
      step: 'REFUND_CREATED',
      detail: `Created refund ${refundNumber} ($${refund.amount.toFixed(2)}) with status '${refund.status}'.`,
      timestamp: new Date().toISOString()
    });

    // 4. Ensure inventory rule is satisfied if restockItem is true and not yet restocked
    if (ret.restockItem && !ret.isRestocked) {
      const product = await Product.findById(ret.productId, null, opts);
      if (product) {
        const previousStock = product.stockQuantity;
        product.stockQuantity += ret.quantity;
        await product.save(opts);
        ret.isRestocked = true;

        await InventoryLog.create(
          [
            {
              productId: product._id,
              changeType: 'RETURN_RESTOCK',
              quantityChange: ret.quantity,
              previousStock,
              newStock: product.stockQuantity,
              referenceType: 'ReturnRequest',
              referenceId: ret._id,
              performedBy: adminUserId,
              note: `Restocked during refund ${refundNumber}`
            }
          ],
          opts
        );
      }
    }

    // 5. Update Return status
    ret.status = 'Refunded';
    ret.statusHistory.push({
      status: 'Refunded',
      changedBy: adminUserId,
      note: `Refund ${refundNumber} (${refund.status}) via ${refundMethod}`,
      changedAt: new Date()
    });
    await ret.save(opts);

    steps.push({
      step: 'RETURN_MARKED_REFUNDED',
      detail: `Updated return request ${ret.returnNumber} to 'Refunded'.`,
      timestamp: new Date().toISOString()
    });

    // 6. Update Order status
    const order = await Order.findById(ret.orderId, null, opts);
    if (order) {
      const totalOrderedQty = order.items.reduce((s, item) => s + item.quantity, 0);
      const refundedReturns = await ReturnRequest.find(
        { orderId: order._id, status: 'Refunded' },
        null,
        opts
      );
      const totalRefundedQty = refundedReturns.reduce((s, r) => s + r.quantity, 0);
      order.status = totalRefundedQty >= totalOrderedQty ? 'Returned' : 'Partially Returned';
      await order.save(opts);

      steps.push({
        step: 'ORDER_STATUS_UPDATED',
        detail: `Updated order ${order.orderNumber} status to '${order.status}'.`,
        timestamp: new Date().toISOString()
      });
    }

    // 7. Write RefundLog + Customer Notification
    const customer = await User.findById(ret.customerId, 'name email', opts);
    const customerLabel = customer ? `${customer.name} (${customer.email})` : String(ret.customerId);

    const [refundLog] = await RefundLog.create(
      [
        {
          refundId: refund._id,
          returnRequestId: ret._id,
          orderId: ret.orderId,
          customerId: ret.customerId,
          performedBy: adminUserId,
          action: 'REFUND_ISSUED',
          amount: refund.amount,
          previousStatus: '',
          newStatus: refund.status,
          refundMethod,
          message: `Refunded ${customerLabel} $${refund.amount.toFixed(2)} for ${ret.returnNumber} via ${refundMethod}`
        }
      ],
      opts
    );

    await Notification.create(
      [
        {
          userId: ret.customerId,
          title: `Refund ${refundNumber} Issued`,
          message: `Your refund of $${refund.amount.toFixed(2)} for return ${ret.returnNumber} has been ${refund.status.toLowerCase()}.`,
          type: 'REFUND',
          relatedId: refund._id
        }
      ],
      opts
    );

    steps.push({
      step: 'AUDIT_LOG_AND_NOTIFICATION_CREATED',
      detail: `Recorded RefundLog and notified ${customerLabel}.`,
      timestamp: new Date().toISOString()
    });

    return { refund, returnRequest: ret, refundLog };
  });
};

module.exports = { runWithAcidTransaction, executeRefundTransaction };
