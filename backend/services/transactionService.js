const mongoose = require('mongoose');
const { getTopologyStatus } = require('../config/db');

/**
 * Execute multi-document database work inside a MongoDB ACID Transaction
 * when running on a Replica Set (e.g., local single-node rs0).
 *
 * Lifecycle:
 * 1. Check MongoDB topology (Replica Set vs Standalone)
 * 2. Start ClientSession -> startTransaction()
 * 3. Execute multi-collection read/write operations passing { session }
 * 4. CommitTransaction (all writes become durable) OR AbortTransaction (rollback on error)
 * 5. End ClientSession
 */
const runWithAcidTransaction = async (operationName, workFn, options = {}) => {
  const { requireRealTransaction = false } = options;
  const topology = await getTopologyStatus();
  const lifecycleSteps = [];
  const startedAt = new Date().toISOString();

  if (!topology.isReplicaSet) {
    if (requireRealTransaction) {
      const err = new Error(
        'MongoDB is currently running in standalone mode. Multi-document ACID transactions require a Replica Set (single-node rs0). See documentation/ADBMS_Concepts.md or run database/scripts/setup-replicaset-instructions.txt.'
      );
      err.statusCode = 400;
      throw err;
    }

    lifecycleSteps.push({
      step: 'TOPOLOGY_CHECK',
      detail: 'Standalone MongoDB detected (no replica set). Multi-document ACID session is unavailable.',
      timestamp: new Date().toISOString()
    });

    const result = await workFn(null, lifecycleSteps);

    lifecycleSteps.push({
      step: 'STANDALONE_COMPLETED',
      detail: `${operationName} executed sequentially WITHOUT multi-document ACID rollback. Configure single-node replica set (rs0) to enable real MongoDB transactions.`,
      timestamp: new Date().toISOString()
    });

    return {
      result,
      transactionMeta: {
        operationName,
        usedRealAcidTransaction: false,
        mode: 'STANDALONE_WARNING',
        warning:
          'MongoDB is running as standalone. Multi-document ACID transactions require a replica set (rs0).',
        startedAt,
        completedAt: new Date().toISOString(),
        lifecycleSteps
      }
    };
  }

  const session = await mongoose.startSession();
  lifecycleSteps.push({
    step: 'SESSION_STARTED',
    detail: `Created Mongoose ClientSession on Replica Set '${topology.setName}'.`,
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
        detail: `Error occurred (${error.message}). All changes rolled back atomically.`,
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

module.exports = { runWithAcidTransaction };
