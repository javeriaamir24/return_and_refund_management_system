# ADBMS Course Outline Coverage (Sections A – P)

This document maps every topic from the Advanced Database Management Systems (ADBMS) course outline to concrete files, live MongoDB operations, and clearly labeled educational simulations in this project.

---

## A. Introduction and Relational Database Concepts
- **DBMS Concept:** A Database Management System manages structured/semi-structured data with concurrency, recovery, security, and query execution.
- **Relational (SQL) vs NoSQL (MongoDB):**
  - Relational DBs store normalized rows across fixed-schema tables using foreign keys and `JOIN`s.
  - MongoDB stores BSON documents in collections, supporting flexible schemas, embedded subdocuments, and `ObjectId` references.
- **Project Implementation:** 6 collections (`users`, `products`, `orders`, `returnRequests`, `refunds`, `inventoryLogs`) documented in `documentation/ER_Diagram.md` and `documentation/Database_Design.md`.

## B. Advanced Data Models
- **Document Model vs Relational Tables:** Instead of splitting `order_items`, `shipping_address`, and `return_status_history` into 3 extra join tables, MongoDB embeds them directly inside `orders` and `returnRequests`.
- **Embedded vs Referenced Documents:**
  - *Embedded:* `users.address`, `products.specs`, `orders.items[]`, `returnRequests.statusHistory[]`.
  - *Referenced (`ObjectId`):* `orders.customerId`, `returnRequests.orderId`, `refunds.returnRequestId`.
- **Object-Relational vs Object-Oriented DBs (Conceptual):**
  - *OODBMS:* Stores programming-language objects directly with OIDs and methods, tightly coupled to one language.
  - *ORDBMS (e.g., PostgreSQL):* Extends relational tables with user-defined types, JSONB, and inheritance.
  - *Document DB (MongoDB):* Stores JSON/BSON trees directly without an object-relational impedance mismatch.

## C. File Organization
- **Heap File:** Unsorted arrival order (`O(1)` insert, `O(N)` linear scan).
- **Sequential File:** Sorted by search key (`O(log N)` binary search, faster range queries).
- **Hashed File:** Hash function `h(key)` maps directly to a bucket (`O(1)` equality lookup).
- **Project Implementation (Educational Simulation):** Because MongoDB's WiredTiger storage engine manages B-Tree files internally and does not expose raw Heap/Sequential/Hashed disk files, `GET /api/adbms/file-organization-sim` (`backend/controllers/adbmsController.js`) and **ADBMS Lab Tab 4** provide an educational simulation populated with live `products` SKUs.

## D. Indexing Strategies
- **Implemented Indexes (`database/indexes/ensureIndexes.js`):**
  - Unique Indexes: `users.email`, `products.sku`, `orders.orderNumber`, `returnRequests.returnNumber`, `refunds.refundNumber`, `refunds.returnRequestId`.
  - Single-Field Indexes: `users.role`, `products.category`, `orders.customerId`, `orders.status`, `returnRequests.status`, `returnRequests.customerId`, `returnRequests.orderId`, `refunds.customerId`, `refunds.status`.
  - Compound Indexes: `products { category: 1, price: 1 }`, `orders { customerId: 1, orderDate: -1 }`, `returnRequests { status: 1, createdAt: -1 }`, `returnRequests { customerId: 1, status: 1 }`, `refunds { status: 1, processedAt: -1 }`, `inventoryLogs { productId: 1, createdAt: -1 }`.
- **Live `explain('executionStats')`:** `POST /api/adbms/explain` and **ADBMS Lab Tab 1** compare `COLLSCAN` (`hint({ $natural: 1 })`) vs `IXSCAN`.

## E. Transaction Management (ACID)
- **Implemented in `backend/services/transactionService.js` (`runWithAcidTransaction`):**
  - Uses `mongoose.startSession()`, `session.startTransaction({ readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } })`, `commitTransaction()`, and `abortTransaction()`.
  - Used in: Product creation, Inventory adjustment, Order placement + stock deduction, Return approval + restock + log, Return rejection, and Refund processing + return/order updates.
- **ACID Properties Demonstrated:**
  - *Atomicity:* All writes commit together or roll back on error (testable live via "Simulate Failure" in **ADBMS Lab Tab 2**).
  - *Consistency:* Schema validators + unique indexes + stock `>= 0` rules prevent invalid states.
  - *Isolation:* `readConcern: 'snapshot'` isolates concurrent transactions.
  - *Durability:* `writeConcern: 'majority'` + WiredTiger Write-Ahead Log (journal).
- **Single-Node Replica Set Note:** Local MongoDB transactions require a replica set (`rs0`). Setup scripts are in `database/scripts/`.

## F. Concurrency Control
- **MongoDB's Actual Behavior:** WiredTiger uses document-level concurrency control and Multiversion Concurrency Control (MVCC) snapshots so readers do not block writers; concurrent writes to the same document trigger `WriteConflict` retries.
- **Educational Simulations (ADBMS Lab Tab 5):** Interactive walkthroughs of Strict Two-Phase Locking (2PL) with Wait-For Graph Deadlock detection, Basic Timestamp Ordering (`TS(T) < W-timestamp(X)`), and MVCC.

## G. Recovery Techniques
- **MongoDB's Actual Mechanism:** WiredTiger Write-Ahead Log (journal) + periodic 60-second checkpoints.
- **Educational Simulation (ADBMS Lab Tab 5):** 5-step interactive **ARIES** walkthrough (`WAL -> Checkpoint -> Crash -> Analysis -> Redo -> Undo with CLRs`) applied to a product stock & refund transaction.

## H. Query Processing
- **Parsing -> Query Plan Selection -> Execution:** Demonstrated live via `POST /api/adbms/explain`, displaying the MongoDB query planner's `winningPlan` tree (`SORT <- COLLSCAN` vs `FETCH <- IXSCAN`), `totalDocsExamined`, `totalKeysExamined`, and `executionTimeMillis`.

## I. Query Optimization
- **Heuristic Optimization:** Filtering (`$match`) before grouping (`$group`) in `backend/services/analyticsService.js` (e.g., `$match: { status: { $ne: 'Cancelled' } }` before `$group`).
- **Compound Index ESR Rule (Equality, Sort, Range):** `{ status: 1, createdAt: -1 }` on `returnRequests` eliminates the blocking in-memory `SORT` stage completely.

## J. Database Programming (PL/SQL & T-SQL Comparison)
- MongoDB executes JavaScript-based queries/pipelines rather than PL/SQL or T-SQL. **ADBMS Lab Tab 6** compares SQL triggers/procedures with Mongoose hooks (`pre('save')`, `pre('validate')`) and backend service transactions.

## K. Stored Procedures, Triggers, and Functions
- **Triggers Equivalent:** `User.js` `pre('save')` password hashing hook; `Order.js` `pre('validate')` automatic `lineTotal` and `totalAmount` calculation.
- **Stored Procedures Equivalent:** Reusable transactional service/controller workflows (`runWithAcidTransaction`, `processRefund`, `approveReturnRequest`).

## L. Database Security
- **Authentication & Password Hashing:** `bcryptjs` salt+hash stored in `passwordHash` (`select: false`).
- **JWT + RBAC:** `backend/middleware/authMiddleware.js` (`protect` & `authorizeRoles('admin')`).
- **Validation & Access Control:** Customers can only view/return their own orders; public registration always enforces `role: 'customer'`.

## M. Views and Integrity Enforcement
- **Native MongoDB Views (`database/views/createViews.js`):**
  1. `vw_customer_return_summary`
  2. `vw_product_return_analytics`
  3. `vw_refund_ledger`
- **Native `$jsonSchema` Validation (`database/validators/applyValidators.js`):** Enforced at DB server level (`code: 121` error tested live in **ADBMS Lab Tab 3**).
- **Application-Level Referential Integrity:** Order ownership checks, purchased-vs-returned quantity checks, and 1-to-1 refund uniqueness.

## N. Distributed Database Concepts
- **Replication:** OpLog-based Primary/Secondary replication. Note: A local single-node replica set enables transactions for development/demo, **not** true high availability.
- **Fragmentation (Sharding):** Hash sharding `orders` and `returnRequests` on `customerId` co-locates customer history on one shard.
- **Consistency Models:** Strong (`majority` read/write concern) vs Eventual (reading from secondaries).

## O. NoSQL and MongoDB
- **6 Required Aggregation Pipelines (`backend/services/analyticsService.js` & `database/aggregation/pipelines.js`):**
  1. Total sales
  2. Total refunds
  3. Number of returned orders
  4. Most frequently returned products (`$group` + `$lookup` + `$unwind`)
  5. Monthly refund statistics (`$year` + `$month`)
  6. Return requests grouped by status

## P. Emerging Database Technologies
- **Big Data:** Streaming return telemetry into Spark/Kafka to spot defective batches early.
- **Cloud Databases:** Managed MongoDB Atlas multi-region clusters for seasonal peak traffic.
- **Graph Databases (Neo4j):** Modeling `Customer -> Shared Address / Card / Device -> ReturnRequest` to uncover coordinated refund-fraud rings.
