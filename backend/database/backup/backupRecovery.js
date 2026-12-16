/**
 * ADBMS Concept: Backup & Recovery
 * File: backend/database/backup/backupRecovery.js
 *
 * Provides MongoDB backup/restore commands using `mongodump` and `mongorestore`,
 * plus a read-only metadata summary of all collections ready to be backed up.
 */
const mongoose = require('mongoose');

const getBackupRecoveryGuide = async () => {
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const collectionNames = collections.filter((c) => c.type === 'collection').map((c) => c.name);

  const counts = {};
  for (const name of collectionNames) {
    counts[name] = await db.collection(name).countDocuments();
  }

  return {
    database: mongoose.connection.name,
    collectionsReadyForBackup: counts,
    commands: {
      fullBackup:
        'mongodump --uri="mongodb://127.0.0.1:27017/return_refund_db" --out="./backups/return_refund_backup"',
      fullRestore:
        'mongorestore --uri="mongodb://127.0.0.1:27017/return_refund_db" --drop "./backups/return_refund_backup/return_refund_db"',
      singleCollectionExport:
        'mongoexport --uri="mongodb://127.0.0.1:27017/return_refund_db" --collection=refunds --out="./backups/refunds.json" --jsonArray',
      windowsScript: '.\\database\\scripts\\backup-and-restore.ps1'
    },
    notes: [
      'Use mongodump for binary BSON backups preserving indexes and $jsonSchema validators.',
      'Use --drop on mongorestore when restoring a clean snapshot to avoid duplicate _id errors.',
      'Internally, MongoDB WiredTiger also writes a Write-Ahead Log (journal) and checkpoints every 60s for crash recovery.'
    ]
  };
};

module.exports = { getBackupRecoveryGuide };
