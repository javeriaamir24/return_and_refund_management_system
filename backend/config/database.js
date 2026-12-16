const mongoose = require('mongoose');

/**
 * Connect to local MongoDB using Mongoose.
 * Connection URI is loaded from backend/.env (MONGO_URI).
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/return_refund_db';

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(
      `MongoDB connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`
    );
    return conn;
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    throw error;
  }
};

/**
 * Inspect server topology using MongoDB's `hello` admin command.
 * Accurately reports whether MongoDB is standalone, a replica set, or mongos.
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
      isMongos: hello.msg === 'isdbgrid',
      maxWireVersion: hello.maxWireVersion || null,
      supportsMultiDocTransactions: Boolean(hello.setName) || hello.msg === 'isdbgrid'
    };
  } catch (error) {
    return {
      connected: mongoose.connection.readyState === 1,
      isReplicaSet: false,
      isMongos: false,
      supportsMultiDocTransactions: false,
      error: error.message
    };
  }
};

module.exports = { connectDB, getTopologyStatus };
