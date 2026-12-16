const path = require('path');
const {
  ensureAllIndexes,
  listIndexesByCollection
} = require(path.resolve(__dirname, '../../backend/database/indexing/indexes'));

module.exports = { ensureAllIndexes, listAllIndexes: listIndexesByCollection };
