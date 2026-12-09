# Return and Refund Management System (ADBMS Semester Project)

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application built for a BS Computer Science **Advanced Database Management Systems (ADBMS)** project. It combines a complete Customer & Admin Return/Refund workflow with a live **ADBMS Concepts Lab** demonstrating indexing, `explain()`, ACID transactions, `$jsonSchema` validation, native MongoDB Views, aggregation pipelines, and educational simulations.

---

## Tech Stack
- **Frontend:** React 19, React Router, Vite, custom clean CSS (no external UI CDNs)
- **Backend:** Node.js, Express.js, Mongoose ODM, `bcryptjs`, `jsonwebtoken`
- **Database:** Local MongoDB (`mongodb://127.0.0.1:27017/return_refund_db`)

---

## Project Structure
```text
ADBMS_THEORY_PROJECT/
├── frontend/                   # React + Vite SPA
│   └── src/
│       ├── components/         # Layout, StatusBadge, SimpleCharts
│       ├── context/            # AuthContext (JWT session)
│       ├── pages/              # Customer, Admin & ADBMS Lab pages
│       └── services/           # API client (api.js)
├── backend/                    # Express REST API
│   ├── config/                 # MongoDB connection & topology check
│   ├── controllers/            # Route handlers
│   ├── middleware/             # JWT auth, RBAC, error handler
│   ├── models/                 # 6 Mongoose schemas + hooks + indexes
│   ├── routes/                 # API route definitions
│   ├── seed/                   # Sample seed script
│   ├── services/               # ACID transaction wrapper & analytics
│   ├── tests/                  # Automated integration test suite
│   └── server.js               # Express entry point
├── database/                   # Native MongoDB scripts
│   ├── aggregation/            # 6 reference aggregation pipelines
│   ├── indexes/                # Index creation & inspection
│   ├── scripts/                # Windows single-node replica set helper
│   ├── validators/             # Native $jsonSchema validators
│   ├── views/                  # 3 MongoDB reporting views
│   └── setupDatabase.js        # Standalone DB setup runner
└── documentation/              # ER diagram, DB design, ADBMS mapping, Report & Viva Prep
```

---

## Windows Installation & Startup Guide

### 1. Prerequisites
1. **Node.js (v18+ or v24+)** installed on Windows.
2. **MongoDB Community Server** installed and running locally on port `27017`.
3. **MongoDB Compass** (optional GUI) connected to:
   ```text
   mongodb://127.0.0.1:27017/return_refund_db
   ```

### 2. Install Dependencies
Open two PowerShell terminals in the project root:

**Backend:**
```powershell
cd backend
npm install
```

**Frontend:**
```powershell
cd frontend
npm install
```

### 3. Configure Environment Variables
`backend/.env` is preconfigured for local Windows development:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/return_refund_db
JWT_SECRET=adbms_return_refund_secret_key_2026
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 4. Seed the Database (Creates Collections, Validators, Indexes & Views)
```powershell
cd backend
npm run seed
```
To re-apply validators, indexes, and views independently without wiping data:
```powershell
cd backend
npm run setup-db
```

### 5. Run the Application
**Terminal 1 — Backend API (`http://localhost:5000`):**
```powershell
cd backend
npm run dev
```

**Terminal 2 — Frontend UI (`http://localhost:5173`):**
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

*(The login screen also includes quick **Fill Customer** and **Fill Admin** buttons.)*

---

## Enabling Single-Node Replica Set (For Real MongoDB ACID Transactions)
MongoDB requires a Replica Set (`rs0`) for multi-document ACID transactions (`startTransaction`, `commitTransaction`, `abortTransaction`). Full instructions are in `database/scripts/setup-replicaset-instructions.txt`.

Quick isolated option (without editing `Program Files`):
1. Terminal 1: `.\database\scripts\start-local-replicaset.ps1`
2. Terminal 2: `node database/scripts/init-replicaset.js 27018`
3. Set `MONGO_URI=mongodb://127.0.0.1:27018/return_refund_db?replicaSet=rs0` in `backend/.env`, run `npm run seed`, and restart the backend.

---

## Running Automated Tests
```powershell
cd backend
npm test
```
