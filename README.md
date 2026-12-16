# Return and Refund Management System (ADBMS Semester Project)

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application built for a BS Computer Science **Advanced Database Management Systems (ADBMS)** semester project, featuring a **Mocha, Cream, Burgundy, Noir, Beige, and White** luxury operations UI and modular backend database files for every core ADBMS concept.

---

## Technologies Used
- **Frontend:** React 19, React Router, Vite, custom CSS (`#6F4E37` Mocha, `#3B2A23` Dark Mocha, `#F5EBDD` Cream, `#800020` Burgundy, `#4A0E1F` Deep Burgundy, `#151515` Noir, `#242424` Soft Black, `#FFFFFF` White, `#D8C3A5` Muted Beige)
- **Backend:** Node.js, Express.js, Mongoose ODM, `bcryptjs`, `jsonwebtoken`, `dotenv`
- **Database:** Local MongoDB (`mongodb://127.0.0.1:27017/return_refund_db`)

---

## Project Features

### Customer Panel
- Customer Registration & Login (JWT + bcrypt)
- Customer Dashboard (orders summary, return cards, refund tracker, recent alerts)
- Products Catalog & Order Checkout (newly placed orders start as `Pending`; stock deducted atomically)
- Order Details modal & Safe Cancel/Delete for `Pending` orders
- Return Request submission with Reason selection & **Return Evidence image upload**
- Immediate restock on return submission (safely reversed if admin rejects or chooses No Restock)
- Return Status Tracking (`Pending → Approved → Refunded` or `Rejected` with reason)
- Refund Status & History Tracking
- Notifications Inbox (mark read, delete) & Profile Summary

### Admin Panel
- Admin Dashboard & Reports (Net Earnings = Gross Sales − Completed Refunds, KPI cards, monthly charts, recent returns)
- Customers Directory (with order count, return count, and net spend)
- All Orders Management (only Admin can update order status: `Pending → Processing → Shipped → Delivered`)
- Return Requests Review (Approve & Restock, Approve No Restock, Reject with reason, inspect uploaded evidence, Process Refund)
- Refunds Management & `refundLogs` Audit Trail
- Products & Inventory Management + `inventoryLogs`
- Unified Activity Logs (`inventoryLogs`, `refundLogs`, `notifications`)
- **ADBMS Lab / Database Concepts** (12 dedicated interactive modules + live Query Console)

---

## Folder Structure
```text
Return_and_Refund_Management_System/
├── frontend/
│   └── src/
│       ├── components/         # Layout, ConceptCard, SimpleCharts, StatusBadge, TrackingStepper, Icons
│       ├── context/            # AuthContext (JWT session)
│       ├── pages/              # Customer, Admin, Notifications, Activity Logs & ADBMS Lab pages
│       └── services/           # api.js
├── backend/
│   ├── config/
│   │   ├── database.js         # MongoDB connection & live topology inspector
│   │   └── db.js               # Compatibility re-export
│   ├── models/                 # User, Product, Order, ReturnRequest, Return, Refund, RefundLog, InventoryLog, Notification
│   ├── database/               # Separate file per ADBMS concept
│   │   ├── crud/               # insert.js, find.js, update.js, delete.js
│   │   ├── aggregation/        # salesAggregation.js, refundAggregation.js, returnAnalytics.js
│   │   ├── indexing/           # indexes.js (Single, Compound, Unique, Text)
│   │   ├── transactions/       # refundTransaction.js (ACID session + commit/rollback)
│   │   ├── relationships/      # embeddedDocuments.js, referencedDocuments.js
│   │   ├── lookup/             # returnLookup.js ($lookup joins)
│   │   ├── validation/         # schemaValidation.js ($jsonSchema)
│   │   ├── replication/        # replicaSet.js
│   │   ├── sharding/           # sharding.js
│   │   ├── optimization/       # queryOptimization.js (explain executionStats & pagination)
│   │   ├── security/           # databaseSecurity.js
│   │   └── backup/             # backupRecovery.js (mongodump / mongorestore)
│   ├── controllers/
│   ├── routes/
│   ├── middleware/
│   ├── seed/
│   ├── tests/
│   └── server.js
├── database/                   # Standalone MongoDB setup & Windows PowerShell scripts
└── documentation/              # ER diagram, DB design, ADBMS coverage, Report & Viva Prep
```

---

## Database Collections (`return_refund_db`)
1. `users` — Customers & admins (`email` unique index, embedded `address`, bcrypt `passwordHash`)
2. `products` — Catalog items (`sku` unique index, `category` + `{category, price}` + **Text Index**, embedded `specs`)
3. `orders` — Customer orders (`orderNumber` unique, `customerId` ref, embedded `items[]` & `shippingAddress`)
4. `returnRequests` — Returns (`returnNumber` unique, refs to order/customer/product, embedded `statusHistory[]` & `evidence`)
5. `refunds` — Payouts (`refundNumber` unique, `returnRequestId` unique 1-to-1)
6. `refundLogs` — Audit trail of refunded customers and status updates
7. `inventoryLogs` — Stock audit log (`INITIAL_STOCK`, `ORDER_DEDUCTION`, `RETURN_RESTOCK`, `ADMIN_ADJUSTMENT`)
8. `notifications` — Customer alerts for orders, returns, and refunds
9. **3 MongoDB Views:** `vw_customer_return_summary`, `vw_product_return_analytics`, `vw_refund_ledger`

---

## Setup & Startup Instructions (Windows)

### 1. Prerequisites
- **Node.js (v18+ or v24+)**
- **MongoDB Community Server** running locally on `127.0.0.1:27017`
- **MongoDB Compass** connected to `mongodb://127.0.0.1:27017/return_refund_db`

### 2. Install & Configure
```powershell
cd backend
npm install

cd ..\frontend
npm install
```
`backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/return_refund_db
JWT_SECRET=adbms_return_refund_secret_key_2026
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Seed MongoDB (Creates Collections, Validators, Indexes, Views & Sample Data)
```powershell
cd backend
npm run seed
```
*(Sample data is clearly seeded for initial development/demo. Refresh MongoDB Compass after running `npm run seed` to inspect all collections, indexes, validators, and views.)*

### 4. Run Backend & Frontend
Terminal 1:
```powershell
cd backend
npm run dev
```
Terminal 2:
```powershell
cd frontend
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## Sample Login Credentials
| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@returnsystem.com` | `admin123` |
| **Customer 1** | `ayesha@student.edu.pk` | `customer123` |
| **Customer 2** | `bilal@student.edu.pk` | `customer123` |
| **Customer 3** | `sara@student.edu.pk` | `customer123` |

---

## Enabling Single-Node Replica Set (Required for Real ACID Transactions)
```powershell
.\database\scripts\start-local-replicaset.ps1
# In a second terminal:
node database/scripts/init-replicaset.js 27018
```
Update `MONGO_URI=mongodb://127.0.0.1:27018/return_refund_db?replicaSet=rs0` in `backend/.env` and run `npm run seed`.

## Backup & Restore Commands
```powershell
.\database\scripts\backup-and-restore.ps1 -Mode backup
.\database\scripts\backup-and-restore.ps1 -Mode restore
```

## Automated Verification
```powershell
cd backend
npm test
```
