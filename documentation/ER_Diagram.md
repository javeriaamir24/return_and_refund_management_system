# Entity-Relationship (ER) Diagram & Collection Relationships

## 1. Visual ER Diagram (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "places (customerId)"
    USERS ||--o{ RETURN_REQUESTS : "submits (customerId)"
    USERS ||--o{ RETURN_REQUESTS : "reviews (reviewedBy)"
    USERS ||--o{ REFUNDS : "receives (customerId)"
    USERS ||--o{ REFUNDS : "processes (processedBy)"
    USERS ||--o{ INVENTORY_LOGS : "performs (performedBy)"

    PRODUCTS ||--o{ ORDER_ITEMS : "referenced in (productId)"
    PRODUCTS ||--o{ RETURN_REQUESTS : "returned item (productId)"
    PRODUCTS ||--o{ INVENTORY_LOGS : "stock history (productId)"

    ORDERS ||--|{ ORDER_ITEMS : "embeds[]"
    ORDERS ||--o{ RETURN_REQUESTS : "has returns (orderId)"
    ORDERS ||--o{ REFUNDS : "refunded for (orderId)"

    RETURN_REQUESTS ||--o| REFUNDS : "1-to-1 unique (returnRequestId)"
    RETURN_REQUESTS ||--o{ STATUS_HISTORY : "embeds[]"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role
        object address_embedded
    }

    PRODUCTS {
        ObjectId _id PK
        string sku UK
        string name
        string category
        number price
        int stockQuantity
        int returnWindowDays
        object specs_embedded
    }

    ORDERS {
        ObjectId _id PK
        string orderNumber UK
        ObjectId customerId FK
        array items_embedded
        number totalAmount
        string status
        date orderDate
    }

    RETURN_REQUESTS {
        ObjectId _id PK
        string returnNumber UK
        ObjectId orderId FK
        ObjectId customerId FK
        ObjectId productId FK
        int quantity
        string reason
        string status
        string rejectionReason
        number requestedRefundAmount
        array statusHistory_embedded
    }

    REFUNDS {
        ObjectId _id PK
        string refundNumber UK
        ObjectId returnRequestId FK_UK
        ObjectId orderId FK
        ObjectId customerId FK
        number amount
        string refundMethod
        string status
        date processedAt
    }

    INVENTORY_LOGS {
        ObjectId _id PK
        ObjectId productId FK
        string changeType
        int quantityChange
        int previousStock
        int newStock
        ObjectId referenceId
        ObjectId performedBy FK
    }
```

## 2. How MongoDB Handles Related Data in This Project

MongoDB supports two complementary data-modeling patterns:

### A. Embedded Documents (Denormalization for Read Speed & Atomicity)
Used when child data belongs strictly to one parent and should be captured as a snapshot:
1. `users.address` — Customer's street, city, country, and postal code live directly inside the user document.
2. `products.specs` — Brand, warranty months, and weight live inside the product document.
3. `orders.items[]` & `orders.shippingAddress` — Each order embeds the line items (`productId`, `productName`, `sku`, `quantity`, `unitPrice`, `lineTotal`) so historical invoice prices remain accurate even if the product price changes later.
4. `returnRequests.statusHistory[]` — Every status change (`Pending -> Approved -> Refunded`) is appended to an embedded array inside the return request.

### B. Referenced Documents (`ObjectId` Links for Shared & Growing Data)
Used when entities grow independently or are shared across workflows:
- `orders.customerId` &rarr; `users._id` (1-to-Many)
- `returnRequests.orderId` &rarr; `orders._id` (1-to-Many)
- `returnRequests.customerId` &rarr; `users._id` (1-to-Many)
- `returnRequests.productId` &rarr; `products._id` (1-to-Many)
- `refunds.returnRequestId` &rarr; `returnRequests._id` (Strict **1-to-1** enforced via a `unique: true` index)
- `inventoryLogs.productId` &rarr; `products._id` (1-to-Many immutable audit trail)

At query time, Mongoose `.populate()` or MongoDB `$lookup` in Aggregation Pipelines / Views joins referenced documents cleanly.
