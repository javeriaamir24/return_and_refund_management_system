# Database Design — Return and Refund Management System

**Database Name:** `return_refund_db`  
**Local Connection URI:** `mongodb://127.0.0.1:27017/return_refund_db`  
**Total Collections:** 6 (`users`, `products`, `orders`, `returnRequests`, `refunds`, `inventoryLogs`)  
**Total Native MongoDB Views:** 3 (`vw_customer_return_summary`, `vw_product_return_analytics`, `vw_refund_ledger`)

---

## 1. Collection Schemas & Validation Rules

### Collection 1: `users` (`backend/models/User.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique user ID |
| `name` | String | Required, min length 2 | Full name |
| `email` | String | Required, Unique Index, regex | Login email |
| `passwordHash` | String | Required, `select: false` | Bcrypt hashed password |
| `role` | String | Enum `['customer', 'admin']`, default `'customer'` | RBAC role |
| `phone` | String | Optional | Contact phone |
| `address` | Embedded Object | `{ street, city, country, postalCode }` | Customer address |
| `isActive` | Boolean | Default `true` | Soft-disable flag |

### Collection 2: `products` (`backend/models/Product.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique product ID |
| `sku` | String | Required, Unique Index, uppercase | Stock Keeping Unit |
| `name` | String | Required, min length 2 | Product title |
| `description` | String | Required | Product description |
| `category` | String | Required, Enum of 6 categories | Indexed category |
| `price` | Number | Required, min `0` | Unit price |
| `stockQuantity` | Number | Required, integer, min `0` | Current stock level |
| `returnWindowDays` | Number | Default `30`, min `0` | Allowed return days |
| `isReturnable` | Boolean | Default `true` | Return eligibility |
| `specs` | Embedded Object | `{ brand, warrantyMonths, weightGrams }` | Product specs |

### Collection 3: `orders` (`backend/models/Order.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique order ID |
| `orderNumber` | String | Required, Unique Index | Readable order ID (`ORD-2026-...`) |
| `customerId` | ObjectId | Required, Ref `User`, Indexed | Owner customer |
| `items` | Array (Embedded) | Min 1 item `{ productId, productName, sku, quantity, unitPrice, lineTotal }` | Line items snapshot |
| `shippingAddress` | Embedded Object | `{ street, city, country, postalCode }` | Delivery address snapshot |
| `totalAmount` | Number | Required, min `0` (computed by `pre('validate')`) | Order total |
| `status` | String | Enum (`Pending`, `Placed`, `Processing`, `Shipped`, `Delivered`, `Return Requested`, `Partially Returned`, `Returned`, `Cancelled`), default `'Pending'` | Order state |
| `paymentMethod` | String | Enum (`Card`, `Cash on Delivery`, `Bank Transfer`) | Payment method |
| `orderDate` | Date | Default `Date.now` | Order timestamp |

### Collection 4: `returnRequests` (`backend/models/ReturnRequest.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique return ID |
| `returnNumber` | String | Required, Unique Index | Readable ID (`RET-2026-...`) |
| `orderId` | ObjectId | Required, Ref `Order`, Indexed | Linked order |
| `customerId` | ObjectId | Required, Ref `User`, Indexed | Requesting customer |
| `productId` | ObjectId | Required, Ref `Product` | Returned product |
| `quantity` | Number | Required, integer, min `1` | Returned units |
| `reason` | String | Required, Enum of 6 standard reasons | Return reason |
| `customerComments` | String | Optional | Customer note |
| `status` | String | Enum (`Pending`, `Approved`, `Rejected`, `Refunded`), default `Pending` | Return workflow status |
| `rejectionReason` | String | Required on reject | Admin rejection explanation |
| `restockItem` | Boolean | Default `true` | Restock inventory on approve |
| `requestedRefundAmount` | Number | Required, min `0` | Calculated refund amount |
| `reviewedBy` | ObjectId | Ref `User`, default `null` | Reviewing admin |
| `statusHistory` | Array (Embedded) | `[{ status, changedBy, note, changedAt }]` | Audit trail |

### Collection 5: `refunds` (`backend/models/Refund.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique refund ID |
| `refundNumber` | String | Required, Unique Index | Readable ID (`RFD-2026-...`) |
| `returnRequestId` | ObjectId | Required, **Unique Index**, Ref `ReturnRequest` | 1-to-1 link (prevents double refund) |
| `orderId` | ObjectId | Required, Ref `Order` | Linked order |
| `customerId` | ObjectId | Required, Ref `User`, Indexed | Recipient customer |
| `amount` | Number | Required, min `0` | Refund amount |
| `refundMethod` | String | Enum (`Original Payment Method`, `Store Credit`, `Bank Transfer`) | Payout channel |
| `status` | String | Enum (`Initiated`, `Processing`, `Completed`, `Failed`), default `Initiated` | Refund state |
| `transactionReference` | String | Optional | Payment gateway reference |
| `processedBy` | ObjectId | Required, Ref `User` | Processing admin |

### Collection 6: `inventoryLogs` (`backend/models/InventoryLog.js`)
| Field | Type | Constraints / Defaults | Purpose |
|---|---|---|---|
| `_id` | ObjectId | Primary Key | Unique log ID |
| `productId` | ObjectId | Required, Ref `Product`, Indexed | Target product |
| `changeType` | String | Enum (`INITIAL_STOCK`, `ORDER_DEDUCTION`, `RETURN_RESTOCK`, `ADMIN_ADJUSTMENT`) | Reason for stock change |
| `quantityChange` | Number | Required (positive or negative) | Delta units |
| `previousStock` | Number | Required, min `0` | Stock before change |
| `newStock` | Number | Required, min `0` | Stock after change |
| `referenceType` | String | Enum (`Order`, `ReturnRequest`, `Manual`, `Seed`) | Source operation |
| `referenceId` | ObjectId | Optional | Source document ID |
| `performedBy` | ObjectId | Required, Ref `User` | Actor |

---

## 2. Two-Layer Integrity Enforcement
1. **Application Layer (Mongoose ODM):** `required`, `enum`, `min`, integer validators, and `pre('validate')` / `pre('save')` hooks.
2. **Database Server Layer (`database/validators/applyValidators.js`):** Native MongoDB `$jsonSchema` validators applied via `collMod` with `validationLevel: 'strict'` and `validationAction: 'error'`, blocking invalid inserts even if Mongoose is bypassed (e.g., direct Compass or driver inserts).

## 3. Indexes Summary (`database/indexes/ensureIndexes.js`)
- `users`: `{ email: 1 }` (unique), `{ role: 1 }`
- `products`: `{ sku: 1 }` (unique), `{ category: 1 }`, `{ category: 1, price: 1 }`
- `orders`: `{ orderNumber: 1 }` (unique), `{ customerId: 1 }`, `{ status: 1 }`, `{ customerId: 1, orderDate: -1 }`
- `returnRequests`: `{ returnNumber: 1 }` (unique), `{ status: 1 }`, `{ customerId: 1 }`, `{ orderId: 1 }`, `{ status: 1, createdAt: -1 }`, `{ customerId: 1, status: 1 }`
- `refunds`: `{ refundNumber: 1 }` (unique), `{ returnRequestId: 1 }` (unique), `{ customerId: 1 }`, `{ status: 1 }`, `{ status: 1, processedAt: -1 }`
- `inventoryLogs`: `{ productId: 1, createdAt: -1 }`, `{ changeType: 1 }`
