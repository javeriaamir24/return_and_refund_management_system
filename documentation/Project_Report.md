# Project Report: Return and Refund Management System

## 1. Introduction
E-commerce platforms handle thousands of customer purchases daily, and a predictable percentage of orders result in product returns, exchanges, or refunds. Managing returns manually across spreadsheets causes stock discrepancies, duplicate refunds, slow customer support, and poor auditability. The **Return and Refund Management System** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) web application engineered specifically to demonstrate Advanced Database Management Systems (ADBMS) principles in a realistic, beginner-friendly business domain.

## 2. Problem Statement
Without a unified transactional database system:
- Customers lack transparency into return status and refund timelines.
- Administrators risk approving duplicate refunds or losing track of returned stock.
- Non-atomic updates (e.g., approving a return without updating product stock or writing an audit log) leave the database in an inconsistent state.

## 3. Objectives
1. Provide a clean Customer Portal for browsing products, placing orders, submitting return requests with reasons, tracking return statuses, and viewing refunds.
2. Provide an Admin Portal for reviewing returns (approve/reject with reason), processing refunds, managing products/inventory, viewing customers, and inspecting live aggregation reports.
3. Implement practical ADBMS concepts—indexing, `explain()` query optimization, multi-document ACID transactions, native `$jsonSchema` validation, MongoDB Views, aggregation pipelines, RBAC security, and educational simulations for file organization, concurrency, and recovery.

## 4. System Architecture
```
[ React 19 + Vite Frontend (Port 5173) ]
         |  HTTP/JSON + JWT Bearer Token (/api proxy)
         v
[ Express.js + Node.js REST API (Port 5000) ]
   |-- Auth & RBAC Middleware (JWT + bcryptjs)
   |-- Controllers (Auth, Products, Orders, Returns, Refunds, Analytics, ADBMS Lab)
   |-- Services (runWithAcidTransaction, getDashboardAnalytics)
   |-- Mongoose ODM (Schemas, Pre-save/Pre-validate Hooks, Indexes)
         |
         v
[ Local MongoDB Server (127.0.0.1:27017 / return_refund_db) ]
   |-- 6 Collections (users, products, orders, returnRequests, refunds, inventoryLogs)
   |-- 3 Native Views (vw_customer_return_summary, vw_product_return_analytics, vw_refund_ledger)
   |-- Native $jsonSchema Validators + Single/Unique/Compound Indexes
```

## 5. Implemented Modules
1. **Authentication & User Management:** Registration, bcrypt password hashing, JWT login, customer/admin roles, customer directory with aggregated order/return totals.
2. **Product & Inventory Management:** Catalog browsing, category/search filtering, product creation, stock adjustment, and immutable `inventoryLogs` audit trail.
3. **Order Management:** Multi-item cart checkout, historical price snapshots in embedded `items[]`, automatic stock deduction, admin order status updates.
4. **Return Request Management:** Quantity validation against purchased items, reason selection, embedded `statusHistory[]`, admin approval (with optional restock) and rejection (mandatory reason).
5. **Refund Management:** 1-to-1 refund creation linked to approved returns, payment method tracking, status updates (`Initiated`, `Processing`, `Completed`, `Failed`).
6. **Admin Dashboard & Analytics:** 8 KPI cards and 4 live MongoDB aggregation charts.
7. **ADBMS Concepts Lab:** Live interactive testing of indexes/`explain()`, ACID transactions (commit & rollback), native views, `$jsonSchema` validation, and educational simulations for file organization, 2PL/Deadlock/MVCC, and ARIES recovery.

## 6. Limitations & Future Improvements
- **Limitations:** Payment gateway integration is simulated (`transactionReference`); single-node replica set is for local ACID demonstration rather than production high availability; file organization, 2PL, and ARIES modules are educational simulations.
- **Future Improvements:** Automated email notifications, PDF credit-note generation, image upload for damaged-product evidence, and multi-node MongoDB Atlas sharded deployment.
