const mongoose = require('mongoose');

/**
 * Connect to local MongoDB using Mongoose.
 * Also checks whether MongoDB is running as a single-node replica set
 * (needed for multi-document ACID transactions).
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/return_refund_db';

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    throw error;
  }
};

/**
 * Inspect server topology using MongoDB's `hello` admin command.
 * Helps verify if multi-document ACID transactions are supported (requires replica set).
 */
const getTopologyStatus = async () => {
  try {
    const adminDb = mongoose.connection.db.admin();
    const hello = await adminDb.command({ hello: 1 });
    return {
      connected: mongoose.connection.readyState === 1,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      database: mongoose.connection.name,
      isReplicaSet: Boolean(hello.setName),
      setName: hello.setName || null,
      isWritablePrimary: Boolean(hello.isWritablePrimary),
      maxWireVersion: hello.maxWireVersion || null,
      supportsMultiDocTransactions: Boolean(hello.setName)
    };
  } catch (error) {
    return {
      connected: mongoose.connection.readyState === 1,
      isReplicaSet: false,
      supportsMultiDocTransactions: false,
      error: error.message
    };
  }
};

module.exports = { connectDB, getTopologyStatus };
