/**
 * ADBMS Concept: Replication & Replica Sets
 * File: backend/database/replication/replicaSet.js
 *
 * Explains Primary node, Secondary nodes, OpLog synchronization, and automatic Failover.
 * Accurately inspects live MongoDB topology without faking replication on a standalone node.
 */
const mongoose = require('mongoose');
const { getTopologyStatus } = require('../../config/database');

const inspectReplicationStatus = async () => {
  const topology = await getTopologyStatus();
  let replSetMembers = null;

  if (topology.isReplicaSet) {
    try {
      const status = await mongoose.connection.db.admin().command({ replSetGetStatus: 1 });
      replSetMembers = (status.members || []).map((m) => ({
        id: m._id,
        name: m.name,
        stateStr: m.stateStr,
        health: m.health
      }));
    } catch (_) {
      replSetMembers = null;
    }
  }

  return {
    topology,
    replSetMembers,
    infrastructureNote: topology.isReplicaSet
      ? 'Replica set is active. Note: A single-node local replica set enables OpLog & ACID transactions, not multi-node high availability.'
      : 'Standalone MongoDB detected. Replication & failover are NOT active until configured as a Replica Set.',
    concepts: {
      primaryNode: 'Receives all write operations and records every change in local.oplog.rs.',
      secondaryNodes: 'Asynchronously tail the Primary OpLog and apply changes to maintain identical data copies.',
      dataSynchronization: 'Initial sync copies collections, then continuous OpLog streaming keeps secondaries in sync.',
      failover: 'If the Primary becomes unreachable, eligible Secondaries hold an election (majority vote) and promote a new Primary.'
    },
    setupCommands: [
      '.\\database\\scripts\\start-local-replicaset.ps1',
      'node database/scripts/init-replicaset.js 27018',
      'Set MONGO_URI=mongodb://127.0.0.1:27018/return_refund_db?replicaSet=rs0 in backend/.env'
    ]
  };
};

module.exports = { inspectReplicationStatus };
