/**
 * Initializes a single-node MongoDB replica set (rs0) using the Node MongoDB driver.
 * Works even when mongosh is not installed on Windows!
 * Usage: node database/scripts/init-replicaset.js [port]
 */
const path = require('path');
const { MongoClient } = require(path.resolve(__dirname, '../../backend/node_modules/mongodb'));

const port = process.argv[2] || '27017';
const uri = `mongodb://127.0.0.1:${port}/admin?directConnection=true`;

async function initReplicaSet() {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const admin = client.db('admin');
    const hello = await admin.command({ hello: 1 });

    if (hello.setName) {
      console.log(`Replica set '${hello.setName}' is already initialized on port ${port}.`);
      return;
    }

    const res = await admin.command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: `127.0.0.1:${port}` }]
      }
    });
    console.log('Replica set initialized:', res);
  } catch (err) {
    console.error('Failed to initialize replica set:', err.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

initReplicaSet();
