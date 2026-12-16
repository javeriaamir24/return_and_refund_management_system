/**
 * ADBMS Concept: Sharding & Horizontal Scaling
 * File: backend/database/sharding/sharding.js
 *
 * Explains Shard Keys, Range-Based Sharding, Hashed Sharding, and Horizontal Scaling.
 * Checks honestly whether the active connection is a mongos router or standalone/replica-set.
 */
const { getTopologyStatus } = require('../../config/database');

const inspectShardingArchitecture = async () => {
  const topology = await getTopologyStatus();

  return {
    isShardedCluster: Boolean(topology.isMongos),
    currentTopology: topology.isMongos
      ? 'Sharded Cluster (mongos)'
      : topology.isReplicaSet
      ? `Replica Set (${topology.setName}) — NOT Sharded`
      : 'Standalone Server — NOT Sharded',
    honestNote: topology.isMongos
      ? 'Connected to a mongos router.'
      : 'A standalone MongoDB server or single replica set is NOT a sharded cluster. Below are the exact mongosh commands to shard return_refund_db across shards.',
    concepts: {
      sharding: 'Distributes large collections horizontally across multiple shard replica sets.',
      shardKey: 'Indexed field(s) used by mongos to route documents to the appropriate chunk/shard.',
      hashedSharding:
        'sh.shardCollection("return_refund_db.orders", { customerId: "hashed" }) — spreads writes evenly across shards.',
      rangeSharding:
        'sh.shardCollection("return_refund_db.returnRequests", { createdAt: 1 }) — keeps contiguous date ranges together for range analytics.',
      horizontalScaling:
        'Adds additional shard nodes to scale storage and write throughput instead of buying a larger single server.'
    },
    clusterCommands: [
      'sh.enableSharding("return_refund_db")',
      'db.orders.createIndex({ customerId: "hashed" })',
      'sh.shardCollection("return_refund_db.orders", { customerId: "hashed" })',
      'db.returnRequests.createIndex({ customerId: 1, createdAt: 1 })',
      'sh.shardCollection("return_refund_db.returnRequests", { customerId: 1, createdAt: 1 })',
      'sh.status()'
    ]
  };
};

module.exports = { inspectShardingArchitecture };
