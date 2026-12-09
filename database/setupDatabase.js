const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));
require(path.resolve(__dirname, '../backend/node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../backend/.env')
});

const { applyValidators } = require('./validators/applyValidators');
const { ensureAllIndexes } = require('./indexes/ensureIndexes');
const { createViews } = require('./views/createViews');

const runSetup = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/return_refund_db';
  console.log(`Connecting to ${uri}...`);
  await mongoose.connect(uri);

  const db = mongoose.connection.db;

  console.log('1. Applying native MongoDB $jsonSchema validators...');
  const validatorResults = await applyValidators(db);
  console.table(validatorResults);

  console.log('2. Ensuring single, unique, and compound indexes...');
  const indexes = await ensureAllIndexes(db);
  Object.entries(indexes).forEach(([col, idxList]) => {
    console.log(`   - ${col}: ${idxList.length} indexes`);
  });

  console.log('3. Creating MongoDB reporting views...');
  const viewResults = await createViews(db);
  console.table(viewResults);

  await mongoose.disconnect();
  console.log('Database setup (validators, indexes, views) completed successfully.');
};

if (require.main === module) {
  runSetup().catch((err) => {
    console.error('Database setup failed:', err);
    process.exit(1);
  });
}

module.exports = { runSetup };
