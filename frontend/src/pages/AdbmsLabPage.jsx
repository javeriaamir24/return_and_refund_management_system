import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { api } from '../services/api';

const TABS = [
  { id: 'indexes', label: '1. Indexes & explain()' },
  { id: 'transactions', label: '2. ACID Transactions' },
  { id: 'views', label: '3. Views & $jsonSchema' },
  { id: 'fileorg', label: '4. File Organization Sim' },
  { id: 'concurrency', label: '5. Concurrency & Recovery' },
  { id: 'concepts', label: '6. SQL, Distributed & Emerging' },
  { id: 'playground', label: '7. MongoDB Query Console' }
];

const PLAYGROUND_PRESETS = [
  {
    label: 'All Products (Price Desc)',
    collection: 'products',
    operation: 'find',
    query: '{}',
    sort: '{"price": -1}',
    limit: 10
  },
  {
    label: 'Pending Return Requests',
    collection: 'returnRequests',
    operation: 'find',
    query: '{"status": "Pending"}',
    sort: '{"createdAt": -1}',
    limit: 10
  },
  {
    label: 'Top Returned Products ($lookup)',
    collection: 'returnRequests',
    operation: 'aggregate',
    query: JSON.stringify(
      [
        {
          $group: {
            _id: '$productId',
            returnCount: { $sum: 1 },
            totalUnits: { $sum: '$quantity' },
            totalRefund: { $sum: '$requestedRefundAmount' }
          }
        },
        { $sort: { returnCount: -1 } },
        {
          $lookup: {
            from: 'products',
            localField: '_id',
            foreignField: '_id',
            as: 'product'
          }
        },
        { $unwind: '$product' },
        {
          $project: {
            _id: 0,
            sku: '$product.sku',
            name: '$product.name',
            returnCount: 1,
            totalUnits: 1,
            totalRefund: 1
          }
        }
      ],
      null,
      2
    ),
    sort: '{}',
    limit: 20
  },
  {
    label: 'Total Sales ($match + $group)',
    collection: 'orders',
    operation: 'aggregate',
    query: JSON.stringify(
      [
        { $match: { status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalSalesAmount: { $sum: '$totalAmount' },
            avgOrderValue: { $avg: '$totalAmount' }
          }
        }
      ],
      null,
      2
    ),
    sort: '{}',
    limit: 20
  },
  {
    label: 'Refund Ledger View',
    collection: 'vw_refund_ledger',
    operation: 'find',
    query: '{}',
    sort: '{"processedAt": -1}',
    limit: 10
  },
  {
    label: 'Inventory Audit Logs',
    collection: 'inventoryLogs',
    operation: 'find',
    query: '{}',
    sort: '{"createdAt": -1}',
    limit: 10
  }
];

export default function AdbmsLabPage() {
  const [activeTab, setActiveTab] = useState('indexes');
  const [overview, setOverview] = useState(null);
  const [explainTarget, setExplainTarget] = useState('returnRequests');
  const [explainResult, setExplainResult] = useState(null);
  const [txnResult, setTxnResult] = useState(null);
  const [viewsResult, setViewsResult] = useState(null);
  const [schemaTestResult, setSchemaTestResult] = useState(null);
  const [fileOrgData, setFileOrgData] = useState(null);
  const [ariesStep, setAriesStep] = useState(0);
  const [concurrencyMode, setConcurrencyMode] = useState('2PL_DEADLOCK');
  const [pgCollection, setPgCollection] = useState('products');
  const [pgOperation, setPgOperation] = useState('find');
  const [pgQuery, setPgQuery] = useState('{}');
  const [pgSort, setPgSort] = useState('{"price": -1}');
  const [pgLimit, setPgLimit] = useState(10);
  const [pgResult, setPgResult] = useState(null);
  const [pgLoading, setPgLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAdbmsOverview()
      .then((res) => setOverview(res))
      .catch((err) => setError(err.message));
  }, []);

  const handleRunExplain = async () => {
    setError('');
    try {
      const res = await api.runExplainDemo({ target: explainTarget, status: 'Pending' });
      setExplainResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRunTxnDemo = async (simulateFailure) => {
    setError('');
    setTxnResult(null);
    try {
      const res = await api.runTransactionDemo({ simulateFailure });
      setTxnResult(res);
    } catch (err) {
      setTxnResult(err.data || { success: false, message: err.message });
    }
  };

  const handleLoadViews = async () => {
    setError('');
    try {
      const res = await api.getMongoViews();
      setViewsResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSchemaTest = async () => {
    setError('');
    try {
      const res = await api.testSchemaValidation();
      setSchemaTestResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLoadFileOrg = async () => {
    setError('');
    try {
      const res = await api.getFileOrganizationSim();
      setFileOrgData(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const applyPreset = (preset) => {
    setError('');
    setPgCollection(preset.collection);
    setPgOperation(preset.operation);
    setPgQuery(preset.query);
    setPgSort(preset.sort);
    setPgLimit(preset.limit);
  };

  const handleRunPlayground = async (e) => {
    e.preventDefault();
    setError('');
    setPgLoading(true);
    try {
      const res = await api.runQueryPlayground({
        collection: pgCollection,
        operation: pgOperation,
        query: pgQuery,
        sort: pgSort,
        limit: Number(pgLimit) || 20
      });
      setPgResult(res);
    } catch (err) {
      setError(err.message);
      setPgResult(null);
    } finally {
      setPgLoading(false);
    }
  };

  const mongoshPreview =
    pgOperation === 'aggregate'
      ? `db.${pgCollection}.aggregate(${pgQuery.trim() || '[]'})`
      : pgOperation === 'countDocuments'
      ? `db.${pgCollection}.countDocuments(${pgQuery.trim() || '{}'})`
      : pgOperation === 'explain'
      ? `db.${pgCollection}.find(${pgQuery.trim() || '{}'}).sort(${pgSort.trim() || '{}'}).explain("executionStats")`
      : `db.${pgCollection}.find(${pgQuery.trim() || '{}'}).sort(${pgSort.trim() || '{}'}).limit(${pgLimit})`;

  const ariesSteps = [
    {
      phase: 'Normal Execution (WAL)',
      log: '[LSN 101] <T1, START>\n[LSN 102] <T1, products.ELC-101.stock, old=25, new=26>\n[LSN 103] <CHECKPOINT active={T1}>'
    },
    {
      phase: 'Uncommitted Write + System Crash',
      log: '[LSN 104] <T1, refunds.RFD-NEW, old=null, new=89.99>\n*** POWER FAILURE BEFORE <T1, COMMIT> WRITTEN TO WAL ***'
    },
    {
      phase: 'ARIES Phase 1: Analysis',
      log: 'Scans forward from last CHECKPOINT (LSN 103).\nFinds T1 in Transaction Table with status=RUNNING (uncommitted) and Dirty Page Table = {products, refunds}.'
    },
    {
      phase: 'ARIES Phase 2: Redo (Repeating History)',
      log: 'Replays all logged updates from RedoLSN forward (LSN 102, 104) to restore buffer pool state right before crash.'
    },
    {
      phase: 'ARIES Phase 3: Undo (Rollback Uncommitted T1)',
      log: 'Walks T1 log records backward:\n- Undoes LSN 104 (deletes uncommitted refund)\n- Undoes LSN 102 (restores stock 26 -> 25)\n- Writes Compensation Log Records (CLR) & <T1, ABORT>. Consistency restored!'
    }
  ];

  return (
    <Layout
      title="ADBMS Concepts Lab"
      subtitle="Live MongoDB execution stats, transactions, views, schema validation &amp; simulations"
    >
      {error && <div className="alert alert-error">{error}</div>}

      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: INDEXES & EXPLAIN */}
      {activeTab === 'indexes' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Live Query Optimization &amp; explain(&quot;executionStats&quot;)</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select
                  className="form-control"
                  style={{ width: 'auto', minWidth: 230 }}
                  value={explainTarget}
                  onChange={(e) => setExplainTarget(e.target.value)}
                >
                  <option value="returnRequests">returnRequests (status + createdAt)</option>
                  <option value="products">products (category + price)</option>
                  <option value="orders">orders (status)</option>
                </select>
                <button className="btn btn-primary" onClick={handleRunExplain}>
                  Run Live explain()
                </button>
              </div>
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Compares a forced full collection scan (<code>COLLSCAN</code> via{' '}
              <code>hint(&#123;$natural: 1&#125;)</code>) against our MongoDB B-Tree index scan (
              <code>IXSCAN</code>) on actual project data.
            </p>

            {explainResult && (
              <div className="grid-2">
                <div className="card" style={{ marginBottom: 0, backgroundColor: 'var(--bg-surface)' }}>
                  <div className="card-title" style={{ marginBottom: 10 }}>
                    Without Index (COLLSCAN)
                  </div>
                  <div className="code-box">
                    {JSON.stringify(
                      {
                        collection: explainResult.collection,
                        query: explainResult.query,
                        scanStage: explainResult.collectionScan.scanStage,
                        stagesPipeline: explainResult.collectionScan.stagesPipeline,
                        usedInMemorySort: explainResult.collectionScan.usedInMemorySort,
                        nReturned: explainResult.collectionScan.nReturned,
                        totalDocsExamined: explainResult.collectionScan.totalDocsExamined,
                        totalKeysExamined: explainResult.collectionScan.totalKeysExamined,
                        executionTimeMillis: explainResult.collectionScan.executionTimeMillis
                      },
                      null,
                      2
                    )}
                  </div>
                </div>
                <div className="card card-highlight" style={{ marginBottom: 0, backgroundColor: 'var(--bg-surface)' }}>
                  <div className="card-title" style={{ marginBottom: 10 }}>
                    With Index (IXSCAN)
                  </div>
                  <div className="code-box">
                    {JSON.stringify(
                      {
                        collection: explainResult.collection,
                        indexUsed: explainResult.indexUsed,
                        scanStage: explainResult.indexedScan.scanStage,
                        stagesPipeline: explainResult.indexedScan.stagesPipeline,
                        usedInMemorySort: explainResult.indexedScan.usedInMemorySort,
                        nReturned: explainResult.indexedScan.nReturned,
                        totalDocsExamined: explainResult.indexedScan.totalDocsExamined,
                        totalKeysExamined: explainResult.indexedScan.totalKeysExamined,
                        executionTimeMillis: explainResult.indexedScan.executionTimeMillis
                      },
                      null,
                      2
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Live Indexes Inventory Across All 6 Collections</div>
            </div>
            {overview && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Collection</th>
                      <th>Docs</th>
                      <th>Indexes (B-Tree)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.collectionStats.map((c) => (
                      <tr key={c.collection}>
                        <td className="mono">
                          <strong>{c.collection}</strong>
                        </td>
                        <td>{c.documentCount}</td>
                        <td>
                          {c.indexes.map((idx) => (
                            <div key={idx.name} style={{ fontSize: 12, marginBottom: 4 }}>
                              <span className="mono">{idx.name}</span> &rarr;{' '}
                              <code>{JSON.stringify(idx.key)}</code>{' '}
                              {idx.unique && <span className="badge badge-dark">UNIQUE</span>}
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ACID TRANSACTIONS */}
      {activeTab === 'transactions' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">MongoDB Multi-Document ACID Transactions</div>
          </div>

          <div
            className={`alert ${
              overview?.topology?.isReplicaSet ? 'alert-success' : 'alert-warn'
            }`}
          >
            <div>
              <strong>Live Topology Status:</strong>{' '}
              {overview?.topology?.isReplicaSet
                ? `Replica Set '${overview.topology.setName}' is ACTIVE. Real ACID transactions (startTransaction / commitTransaction / abortTransaction) are enabled.`
                : `Standalone mode detected on ${overview?.topology?.host}:${overview?.topology?.port}. Multi-document ACID transactions require a single-node Replica Set (rs0).`}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
            <button className="btn btn-primary" onClick={() => handleRunTxnDemo(false)}>
              Run ACID Transaction (COMMIT)
            </button>
            <button className="btn btn-danger" onClick={() => handleRunTxnDemo(true)}>
              Run ACID Transaction with Mid-Way Crash (ABORT / ROLLBACK)
            </button>
          </div>

          {txnResult && (
            <div className="code-box" style={{ marginBottom: 16 }}>
              {JSON.stringify(txnResult, null, 2)}
            </div>
          )}

          <div className="card" style={{ backgroundColor: 'var(--bg-surface)', marginBottom: 0 }}>
            <div className="card-title" style={{ marginBottom: 10 }}>
              Windows Single-Node Replica Set Setup (Required for Real MongoDB ACID Transactions)
            </div>
            <div className="code-box">
              {`# Option A (Using local isolated rs0 without touching Program Files):\n.\\database\\scripts\\start-local-replicaset.ps1\n# In a second terminal:\nnode database/scripts/init-replicaset.js 27018\n# Set MONGO_URI=mongodb://127.0.0.1:27018/return_refund_db?replicaSet=rs0 in backend/.env`}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VIEWS & $jsonSchema */}
      {activeTab === 'views' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Native MongoDB $jsonSchema Integrity Test</div>
              <button className="btn btn-danger btn-sm" onClick={handleSchemaTest}>
                Attempt Invalid Direct Insert (Bypass Mongoose)
              </button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Attempts to insert a product with <code>price: -99.99</code>,{' '}
              <code>stockQuantity: -5</code>, and invalid <code>category</code> directly via the
              MongoDB driver. MongoDB Server rejects it with error code <code>121</code>.
            </p>
            {schemaTestResult && (
              <div className="code-box">{JSON.stringify(schemaTestResult, null, 2)}</div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">MongoDB Reporting Views (Virtual Collections)</div>
              <button className="btn btn-primary btn-sm" onClick={handleLoadViews}>
                Query Live MongoDB Views
              </button>
            </div>
            {viewsResult && (
              <div>
                <p style={{ fontSize: 13, marginBottom: 12 }}>
                  Views found in <code>return_refund_db</code>:{' '}
                  <strong>{viewsResult.viewsPresent.join(', ')}</strong>
                </p>
                {Object.entries(viewsResult.viewsData).map(([viewName, rows]) => (
                  <div key={viewName} style={{ marginBottom: 14 }}>
                    <div className="mono" style={{ fontWeight: 700, marginBottom: 6 }}>
                      {viewName} ({rows.length} rows)
                    </div>
                    <div className="code-box">{JSON.stringify(rows.slice(0, 3), null, 2)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FILE ORGANIZATION SIM */}
      {activeTab === 'fileorg' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              File Organization Simulator (Educational Simulation Using Live SKUs)
            </div>
            <button className="btn btn-primary btn-sm" onClick={handleLoadFileOrg}>
              Load Live Records into Simulator
            </button>
          </div>
          <div className="alert">
            <div>
              <strong>Honest Technical Note:</strong> MongoDB uses the WiredTiger storage engine
              (B-Trees internally) and does not expose raw Heap/Sequential/Hashed disk files via
              application queries. This educational simulation maps your live <code>products</code>{' '}
              documents into Heap, Sequential, and Hashed layouts.
            </div>
          </div>

          {fileOrgData && (
            <div className="grid-3">
              <div className="card" style={{ marginBottom: 0, backgroundColor: 'var(--bg-surface)' }}>
                <div className="card-title">1. Heap File (O(N) Search)</div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Records stored in arrival order; inserting is O(1), searching requires linear scan.
                </p>
                <div className="code-box">
                  {JSON.stringify(fileOrgData.heapFile, null, 2)}
                </div>
              </div>
              <div className="card" style={{ marginBottom: 0, backgroundColor: 'var(--bg-surface)' }}>
                <div className="card-title">2. Sequential File (O(log N) Binary Search)</div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Records sorted physically by SKU key for fast range and binary search.
                </p>
                <div className="code-box">
                  {JSON.stringify(fileOrgData.sequentialFile, null, 2)}
                </div>
              </div>
              <div className="card" style={{ marginBottom: 0, backgroundColor: 'var(--bg-surface)' }}>
                <div className="card-title">3. Hashed File (O(1) Bucket Lookup)</div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Hash function: <code>sum(ASCII(sku)) % 5</code> maps keys directly to buckets.
                </p>
                <div className="code-box">
                  {JSON.stringify(fileOrgData.hashBuckets, null, 2)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CONCURRENCY & RECOVERY */}
      {activeTab === 'concurrency' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                Concurrency Control Simulator (Educational + WiredTiger Behavior)
              </div>
              <select
                className="form-control"
                style={{ maxWidth: 300 }}
                value={concurrencyMode}
                onChange={(e) => setConcurrencyMode(e.target.value)}
              >
                <option value="2PL_DEADLOCK">Lock-Based (Strict 2PL &amp; Deadlock)</option>
                <option value="TIMESTAMP">Timestamp Ordering Protocol</option>
                <option value="MVCC">MVCC (Snapshot Isolation &amp; MongoDB WiredTiger)</option>
              </select>
            </div>
            {concurrencyMode === '2PL_DEADLOCK' && (
              <div className="code-box">
                {`Educational Simulation: Strict Two-Phase Locking (2PL) & Deadlock\n--------------------------------------------------------------\nT1 (Approve Return RET-0004): Acquires X-Lock(returnRequests.RET-0004)\nT2 (Admin Restock AUD-102):    Acquires X-Lock(products.AUD-102)\nT1 requests X-Lock(products.AUD-102)       -> BLOCKED (waiting for T2)\nT2 requests X-Lock(returnRequests.RET-0004)-> BLOCKED (waiting for T1)\n\nWait-For Graph Cycle Detected: T1 -> T2 -> T1 (DEADLOCK)\nResolution (Wait-Die / Victim Selection): Abort younger transaction T2, release locks, T1 commits, retry T2.`}
              </div>
            )}
            {concurrencyMode === 'TIMESTAMP' && (
              <div className="code-box">
                {`Educational Simulation: Basic Timestamp Ordering\n-------------------------------------------------\nTS(T1) = 100, TS(T2) = 105\nProduct AUD-102 has W-timestamp = 105 (written by T2).\nT1 (older, TS=100) attempts to read/write AUD-102:\nSince TS(T1) < W-timestamp(AUD-102), T1 is aborted and restarted with a new timestamp\nto preserve serializability order T1 -> T2.`}
              </div>
            )}
            {concurrencyMode === 'MVCC' && (
              <div className="code-box">
                {`MongoDB Accurate Behavior (WiredTiger Storage Engine MVCC):\n-----------------------------------------------------------\n1. WiredTiger uses document-level concurrency control (no full-collection lock for CRUD).\n2. Multiple readers never block writers, and writers never block readers.\n3. With readConcern: "snapshot" inside a Replica Set transaction, T1 sees a consistent point-in-time snapshot.\n4. If two transactions update the SAME document concurrently, WiredTiger raises a WriteConflict and retries/aborts one.`}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">
                ARIES Recovery &amp; WAL Simulator (Educational Walkthrough)
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={ariesStep === 0}
                  onClick={() => setAriesStep((s) => Math.max(0, s - 1))}
                >
                  Prev Step
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={ariesStep === ariesSteps.length - 1}
                  onClick={() => setAriesStep((s) => Math.min(ariesSteps.length - 1, s + 1))}
                >
                  Next Step ({ariesStep + 1}/{ariesSteps.length})
                </button>
              </div>
            </div>
            <p style={{ fontSize: 13, marginBottom: 10 }}>
              <strong>Current Stage:</strong> {ariesSteps[ariesStep].phase}
            </p>
            <div className="code-box">{ariesSteps[ariesStep].log}</div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10 }}>
              Note: Internally, MongoDB WiredTiger uses Write-Ahead Logging (the journal) + periodic
              checkpoints every 60 seconds to guarantee Durability after crash recovery.
            </p>
          </div>
        </div>
      )}

      {/* TAB 6: SQL/PL-SQL, DISTRIBUTED & EMERGING */}
      {activeTab === 'concepts' && (
        <div className="grid-2">
          <div className="card">
            <div className="card-title" style={{ marginBottom: 10 }}>
              SQL / PL-SQL vs MongoDB &amp; Mongoose Middleware
            </div>
            <div className="code-box">
              {`-- SQL Trigger Example (PL/SQL / T-SQL):\nCREATE TRIGGER trg_hash_password BEFORE INSERT ON users\nFOR EACH ROW BEGIN ... END;\n\n// Equivalent in our Project (User.js Mongoose Pre-Save Hook):\nuserSchema.pre('save', async function(next) {\n  if (!this.isModified('passwordHash')) return next();\n  this.passwordHash = await bcrypt.hash(this.passwordHash, 10);\n});\n\n// Stored Procedure Equivalent:\n// backend/controllers/refundController.js -> processRefund() inside runWithAcidTransaction()`}
            </div>
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: 10 }}>
              Distributed Databases &amp; Emerging Technologies
            </div>
            <ul style={{ paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Replication:</strong> Primary + Secondary nodes replicate via OpLog. A single-node
                replica set enables ACID transactions locally, NOT real high availability.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Horizontal Fragmentation (Sharding):</strong> Hash sharding{' '}
                <code>orders</code> &amp; <code>returnRequests</code> by <code>customerId</code>{' '}
                keeps customer history co-located on the same shard.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Big Data:</strong> Streaming return logs to Spark/Hadoop to detect regional
                defective product spikes in real time.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Cloud Databases:</strong> MongoDB Atlas / managed multi-region clusters for
                elastic holiday return traffic.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Graph Databases (Neo4j):</strong> Modeling Customer &rarr; Address &rarr;
                Device &rarr; Return edges to detect coordinated refund fraud rings.
              </li>
            </ul>
          </div>
        </div>
      )}
      {/* TAB 7: MONGODB QUERY CONSOLE (ONECOMPILER-STYLE PLAYGROUND) */}
      {activeTab === 'playground' && (
        <div>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Live MongoDB Query Console (OneCompiler-Style Runner)</div>
                <div className="card-subtitle">
                  Run read-only <code>find()</code>, <code>aggregate()</code>,{' '}
                  <code>countDocuments()</code>, and <code>explain()</code> queries directly on{' '}
                  <code>return_refund_db</code>
                </div>
              </div>
              <span className="badge badge-dark">Read-Only Sandbox</span>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                Quick Query Presets:
              </div>
              <div className="filter-pills">
                {PLAYGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="pill-btn"
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleRunPlayground}>
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Collection or View</label>
                  <select
                    className="form-control"
                    value={pgCollection}
                    onChange={(e) => setPgCollection(e.target.value)}
                  >
                    <option value="products">products</option>
                    <option value="orders">orders</option>
                    <option value="returnRequests">returnRequests</option>
                    <option value="refunds">refunds</option>
                    <option value="users">users</option>
                    <option value="inventoryLogs">inventoryLogs</option>
                    <option value="vw_customer_return_summary">vw_customer_return_summary (View)</option>
                    <option value="vw_product_return_analytics">vw_product_return_analytics (View)</option>
                    <option value="vw_refund_ledger">vw_refund_ledger (View)</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Operation</label>
                  <select
                    className="form-control"
                    value={pgOperation}
                    onChange={(e) => setPgOperation(e.target.value)}
                  >
                    <option value="find">find() — Filter &amp; Sort</option>
                    <option value="aggregate">aggregate() — Pipeline</option>
                    <option value="countDocuments">countDocuments() — Count</option>
                    <option value="explain">explain(&quot;executionStats&quot;)</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Limit (for find)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    className="form-control"
                    value={pgLimit}
                    onChange={(e) => setPgLimit(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ marginBottom: 14 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>
                    {pgOperation === 'aggregate'
                      ? 'Aggregation Pipeline (JSON Array)'
                      : 'Query Filter (JSON Object)'}
                  </label>
                  <textarea
                    className="form-control mono"
                    rows={7}
                    value={pgQuery}
                    onChange={(e) => setPgQuery(e.target.value)}
                    placeholder={
                      pgOperation === 'aggregate'
                        ? '[{"$match": {"status": "Pending"}}]'
                        : '{"category": "Audio"}'
                    }
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Sort Spec (JSON Object) &amp; mongosh Equivalent</label>
                  <input
                    className="form-control mono"
                    style={{ marginBottom: 10 }}
                    value={pgSort}
                    onChange={(e) => setPgSort(e.target.value)}
                    placeholder='{"createdAt": -1}'
                    disabled={pgOperation === 'aggregate' || pgOperation === 'countDocuments'}
                  />
                  <div className="code-box" style={{ minHeight: 112 }}>
                    {mongoshPreview}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Tip: A standalone OneCompiler script is also saved at{' '}
                  <code>database/scripts/onecompiler_mongodb.js</code>.
                </span>
                <button type="submit" className="btn btn-primary" disabled={pgLoading}>
                  {pgLoading ? 'Executing...' : 'Run Query'}
                </button>
              </div>
            </form>
          </div>

          {pgResult && (
            <div className="card card-highlight animate-fade-in">
              <div className="card-header">
                <div className="card-title">
                  Query Output ({pgResult.resultCount} document{pgResult.resultCount === 1 ? '' : 's'})
                </div>
                <span className="badge badge-completed">
                  Executed in {pgResult.durationMs} ms
                </span>
              </div>
              <div className="code-box" style={{ maxHeight: 440, overflowY: 'auto' }}>
                {JSON.stringify(pgResult.output, null, 2)}
              </div>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
