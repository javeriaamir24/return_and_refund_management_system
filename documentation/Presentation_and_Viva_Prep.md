# ADBMS Presentation & Viva Preparation Guide

## Part 1: Presentation Outline (16 Key Topics)

1. **Project Introduction:** Return and Refund Management System built on MERN (`MongoDB`, `Express.js`, `React.js`, `Node.js`) running locally on `mongodb://127.0.0.1:27017/return_refund_db`.
2. **Problem Statement:** Manual return handling leads to stock mismatches, duplicate refunds, and zero audit trail.
3. **Project Objectives:** Give customers self-service ordering, return submission, and refund tracking; give admins transactional return approval, refund execution, inventory control, and live MongoDB analytics.
4. **System Architecture:** React SPA (`5173`) &rarr; Express REST API (`5000`, JWT + RBAC) &rarr; Mongoose ODM &rarr; MongoDB (`27017`).
5. **Database Design:** 6 collections (`users`, `products`, `orders`, `returnRequests`, `refunds`, `inventoryLogs`) with strict Mongoose + native `$jsonSchema` validation.
6. **ER Diagram:** See `documentation/ER_Diagram.md` (1-to-Many User&rarr;Orders, Order&rarr;Returns, Product&rarr;InventoryLogs; 1-to-1 ReturnRequest&rarr;Refund).
7. **MongoDB Collection Explanation:** Hybrid schema design—embedding `address`, `specs`, `items[]`, and `statusHistory[]` while referencing `customerId`, `orderId`, `productId`, and `returnRequestId`.
8. **Important Queries:** Filtered product queries, customer order history sorted by date, pending returns queue, and return-quantity integrity checks.
9. **Aggregation Pipelines:** All 6 pipelines in `backend/services/analyticsService.js` (`totalSales`, `totalRefunds`, `returnedOrdersCount`, `topReturnedProducts` using `$lookup`, `monthlyRefunds`, `returnRequestsByStatus`).
10. **Indexing Demonstration:** Live `COLLSCAN + SORT` vs `IXSCAN` comparison via `explain('executionStats')` in **ADBMS Lab Tab 1**.
11. **Transaction Demonstration:** Live `startTransaction -> write product + log -> commitTransaction` vs simulated crash `abortTransaction` rollback in **ADBMS Lab Tab 2**.
12. **ACID Properties:** Atomicity (all-or-nothing rollback), Consistency (schema validators + unique indexes), Isolation (`snapshot` readConcern), Durability (`majority` writeConcern + WiredTiger journal).
13. **Security Implementation:** `bcryptjs` hashing, `select: false` on `passwordHash`, JWT tokens, `protect` & `authorizeRoles('admin')`, owner-only access checks.
14. **Recovery & Concurrency Concepts:** WiredTiger MVCC & document-level locks + WAL journal/checkpoints, paired with interactive 2PL/Deadlock, Timestamp, and ARIES simulations in **ADBMS Lab Tab 5**.
15. **ADBMS Course Outline Coverage Table:** Sections A–P mapped in `documentation/ADBMS_Concepts.md`.
16. **Limitations & Future Improvements:** Simulated payment gateway, single-node replica set for local ACID only, future email alerts & multi-node sharding.

---

## Part 2: Step-by-Step Practical Live Demo Sequence (5–7 Minutes)

1. **Open MongoDB Compass** connected to `mongodb://127.0.0.1:27017/return_refund_db` and briefly show the 6 collections + 3 views (`vw_*`).
2. **Customer Login:** Sign in as `ayesha@student.edu.pk` / `customer123` (or click *Fill Customer*).
3. **Place an Order:** Go to **Products & Place Order**, add a product, place order &rarr; show stock decreased and order created in **My Orders**.
4. **Submit Return Request:** On a `Delivered` order in **My Orders**, click **Request Return**, pick reason (`Defective Product`), submit &rarr; track it in **My Return Requests** (`Pending`).
5. **Admin Login & Dashboard:** Sign out, sign in as `admin@returnsystem.com` / `admin123`. Show **Dashboard & Reports** (8 KPIs + 4 charts from MongoDB aggregations).
6. **Approve Return & Process Refund:** Open **Return Requests**, click **Approve & Restock** (updates return + restocks product + writes `inventoryLogs`), then click **Process Refund** (creates `Refund`, marks return `Refunded`, updates order status).
7. **Show ADBMS Concepts Lab:**
   - **Tab 1:** Click **Run Live explain()** &rarr; point out `COLLSCAN` + `SORT` vs `IXSCAN` (zero in-memory sort).
   - **Tab 2:** Show Replica Set status and run **COMMIT** vs **ABORT / ROLLBACK** (when running on `rs0`).
   - **Tab 3:** Click **Attempt Invalid Direct Insert** (MongoDB rejects with code `121`) and **Query Live MongoDB Views**.

---

## Part 3: 30 Possible Viva Questions & Beginner-Friendly Answers

1. **Why did you choose MongoDB instead of a relational database like MySQL?**  
   Because orders have nested line items and return requests have status timelines that map naturally to embedded arrays in JSON/BSON documents, while still letting us use `ObjectId` references where normalization is needed.
2. **What is the difference between embedded documents and referenced documents in your project?**  
   Embedded documents live inside a parent (e.g., `orders.items[]`, `users.address`, `returnRequests.statusHistory[]`). Referenced documents store an `ObjectId` pointing to another collection (e.g., `orders.customerId` pointing to `users._id`).
3. **Why did you embed `unitPrice` and `productName` inside `orders.items[]` instead of only storing `productId`?**  
   If an admin edits a product's price next month, past order invoices and refund amounts must still reflect the original purchase price.
4. **How do you enforce a strict 1-to-1 relationship between a Return Request and a Refund?**  
   In `Refund.js`, `returnRequestId` has `unique: true`, creating a unique index in MongoDB that prevents two refunds from referencing the same return request.
5. **What is `inventoryLogs` used for?**  
   It is an append-only audit log recording `INITIAL_STOCK`, `ORDER_DEDUCTION`, `RETURN_RESTOCK`, and `ADMIN_ADJUSTMENT` with `previousStock` and `newStock`.
6. **What is the difference between Mongoose validation and `$jsonSchema` validation?**  
   Mongoose validates inside Node.js before sending a query; `$jsonSchema` (`database/validators/applyValidators.js`) enforces rules inside MongoDB Server itself, blocking bad writes even from MongoDB Compass or raw driver calls (error code `121`).
7. **What indexes did you create and why?**  
   Unique indexes on `email`, `sku`, `orderNumber`, `returnNumber`, `refundNumber`, and `returnRequestId`; single indexes on `category`, `customerId`, `status`; and compound indexes like `{ status: 1, createdAt: -1 }` for sorted admin queues.
8. **What does `explain('executionStats')` show?**  
   It shows the winning execution plan (`COLLSCAN` vs `IXSCAN`), `totalDocsExamined`, `totalKeysExamined`, `nReturned`, whether an in-memory `SORT` was needed, and `executionTimeMillis`.
9. **Why did your compound index `{ status: 1, createdAt: -1 }` remove the `SORT` stage?**  
   Because index entries are already sorted by `status` and descending `createdAt`, so MongoDB reads matching documents in order directly from the B-Tree index.
10. **What are ACID properties?**  
    Atomicity (all steps succeed or roll back), Consistency (database invariants remain valid), Isolation (concurrent transactions don't see half-finished writes), Durability (committed writes survive crashes).
11. **Which operations in your system use transactions?**  
    Creating a product + initial log, adjusting inventory, placing an order + deducting stock, submitting a return + updating order, approving a return + restocking + logging, and processing a refund + updating return & order.
12. **Why does MongoDB require a Replica Set for multi-document transactions?**  
    MongoDB coordinates multi-document atomicity and rollback using the replica set's OpLog (`local.oplog.rs`), which does not exist on a standalone `mongod` instance.
13. **Does a single-node replica set provide real high availability?**  
    No. It only enables the OpLog and multi-document ACID transactions locally for development; real high availability requires 3+ nodes across separate machines.
14. **What happens in your app if MongoDB is running in standalone mode?**  
    `transactionService.js` checks `hello.setName`. In the ADBMS Transaction Lab (`requireRealTransaction: true`), it explicitly informs the user that a replica set is required rather than pretending an ACID transaction ran.
15. **How does MongoDB handle concurrency internally?**  
    The WiredTiger storage engine uses document-level concurrency control and MVCC (Multiversion Concurrency Control), so readers do not block writers.
16. **What is a deadlock in 2PL, and how is it resolved?**  
    A cycle in the Wait-For Graph (T1 holds lock A waiting for B; T2 holds B waiting for A). Resolved by aborting one victim transaction and releasing its locks.
17. **What are the three phases of the ARIES recovery algorithm?**  
    Analysis (scan from last checkpoint to find active transactions and dirty pages), Redo (replay history forward), and Undo (roll back uncommitted transactions using Compensation Log Records).
18. **How does MongoDB actually recover after a crash?**  
    WiredTiger writes changes to its Write-Ahead Log (journal) and takes checkpoints every 60 seconds, replaying the journal from the last valid checkpoint on restart.
19. **What is the difference between Heap, Sequential, and Hashed file organization?**  
    Heap stores unsorted records (`O(N)` search); Sequential keeps records sorted by key (`O(log N)` binary search); Hashed uses `h(key)` to jump straight to a bucket (`O(1)` lookup).
20. **Does MongoDB expose Heap or Hashed files directly in your code?**  
    No—WiredTiger uses B-Trees internally. Our File Organization tab in ADBMS Lab is clearly labeled as an educational simulation using live product SKUs.
21. **What is a MongoDB View, and which views did you create?**  
    A read-only virtual collection computed by a stored aggregation pipeline. We created `vw_customer_return_summary`, `vw_product_return_analytics`, and `vw_refund_ledger`.
22. **What is the difference between `$match` before `$group` vs after `$group`?**  
    Putting `$match` first (heuristic optimization) filters out irrelevant documents (like `Cancelled` orders) before expensive grouping and memory aggregation.
23. **How does `$lookup` work in your aggregation pipelines?**  
    `$lookup` performs a left outer join between collections—for example joining `returnRequests.productId` with `products._id` to get product names and SKUs.
24. **How do you implement database security in this project?**  
    Passwords are salted and hashed with `bcryptjs`, `passwordHash` has `select: false`, routes verify JWTs (`protect`), and admin routes enforce `authorizeRoles('admin')`.
25. **Can a normal user register themselves as an admin via `/api/auth/register`?**  
    No. The `register` controller explicitly hardcodes `role: 'customer'` regardless of the request body.
26. **What is the Mongoose equivalent of a SQL Trigger?**  
    Mongoose middleware hooks such as `userSchema.pre('save')` (auto-hashing passwords) and `orderSchema.pre('validate')` (auto-calculating `lineTotal` and `totalAmount`).
27. **What is the Mongoose/Node equivalent of a SQL Stored Procedure?**  
    Reusable backend service functions like `runWithAcidTransaction` and `processRefund` that encapsulate multi-step validated business logic.
28. **How would you shard (horizontally fragment) this database at scale?**  
    Hash shard `orders` and `returnRequests` by `customerId` so all orders and returns for a given customer reside on the same shard.
29. **How could a Graph Database help an e-commerce returns system?**  
    Graph DBs (like Neo4j) traverse multi-hop relationships (`Customer -> Shared Address -> Device ID -> Return`) to detect organized refund fraud rings.
30. **What is the difference between Horizontal Scaling (NoSQL) and Vertical Scaling (Traditional SQL)?**  
    Vertical scaling adds CPU/RAM to one server; horizontal scaling distributes collections across multiple shard servers for high write throughput.

---

## Part 4: Extra Questions an Instructor Might Ask About Implementation
- *"Show me where `populate()` vs `$lookup` is used in your code."* &rarr; `returnController.js` uses `.populate()`, while `analyticsService.js` and `createViews.js` use `$lookup`.
- *"What prevents a customer from returning 5 items when they only bought 1?"* &rarr; `createReturnRequest` in `backend/controllers/returnController.js` sums existing `Pending`/`Approved`/`Refunded` return quantities for that `(orderId, productId)` and rejects if `alreadyReturnedQty + reqQty > purchasedItem.quantity`.
- *"What happens if you try to insert a negative product price in MongoDB Compass?"* &rarr; MongoDB's `$jsonSchema` validator (`database/validators/applyValidators.js`) rejects it at the server level with error code `121`.
