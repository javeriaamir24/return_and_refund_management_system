/**
 * ============================================================================
 * Return & Refund Management System — OneCompiler MongoDB Script
 * ============================================================================
 * How to run on OneCompiler:
 * 1. Go to https://onecompiler.com/mongodb
 * 2. Paste this entire script into the editor and click "Run".
 *
 * Note: OneCompiler automatically provides an active `db` instance, so we do
 * not need `use return_refund_db`. Every collection, index, validator, query,
 * and aggregation pipeline from our project runs cleanly inside OneCompiler.
 * ============================================================================
 */

// 1. Clean collections in case of re-run
db.users.drop();
db.products.drop();
db.orders.drop();
db.returnRequests.drop();
db.refunds.drop();
db.inventoryLogs.drop();

// 2. Create `products` with native MongoDB $jsonSchema validation
db.createCollection("products", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["sku", "name", "category", "price", "stockQuantity"],
      properties: {
        sku: { bsonType: "string" },
        name: { bsonType: "string" },
        category: {
          enum: ["Electronics", "Audio", "Accessories", "Wearables", "Home & Office", "Storage"]
        },
        price: { bsonType: ["double", "int"], minimum: 0 },
        stockQuantity: { bsonType: "int", minimum: 0 }
      }
    }
  }
});

// 3. Create B-Tree Indexes (Single, Unique, and Compound)
db.users.createIndex({ email: 1 }, { unique: true });
db.products.createIndex({ sku: 1 }, { unique: true });
db.products.createIndex({ category: 1, price: 1 });
db.orders.createIndex({ orderNumber: 1 }, { unique: true });
db.orders.createIndex({ customerId: 1, orderDate: -1 });
db.returnRequests.createIndex({ returnNumber: 1 }, { unique: true });
db.returnRequests.createIndex({ status: 1, createdAt: -1 });
db.refunds.createIndex({ returnRequestId: 1 }, { unique: true }); // Enforces 1-to-1 Return -> Refund

// 4. Generate ObjectIds for Relational References
const adminId = new ObjectId();
const cust1Id = new ObjectId();
const cust2Id = new ObjectId();

const prod1Id = new ObjectId();
const prod2Id = new ObjectId();
const prod3Id = new ObjectId();

const ord1Id = new ObjectId();
const ord2Id = new ObjectId();

const ret1Id = new ObjectId();
const ret2Id = new ObjectId();
const ret3Id = new ObjectId();

// 5. Insert Users (with embedded `address` document)
db.users.insertMany([
  {
    _id: adminId,
    name: "System Admin",
    email: "admin@returnsystem.com",
    role: "admin",
    phone: "+92-300-1111111",
    address: { street: "HQ Block A", city: "Lahore", country: "Pakistan" }
  },
  {
    _id: cust1Id,
    name: "Ayesha Khan",
    email: "ayesha@student.edu.pk",
    role: "customer",
    phone: "+92-300-2222222",
    address: { street: "14 Gulberg III", city: "Lahore", country: "Pakistan" }
  },
  {
    _id: cust2Id,
    name: "Bilal Ahmed",
    email: "bilal@student.edu.pk",
    role: "customer",
    phone: "+92-301-3333333",
    address: { street: "22 Clifton Block 5", city: "Karachi", country: "Pakistan" }
  }
]);

// 6. Insert Products (with embedded `specs` document)
db.products.insertMany([
  {
    _id: prod1Id,
    sku: "AUD-102",
    name: "Noise-Cancelling Headphones",
    category: "Audio",
    price: 129.99,
    stockQuantity: 18,
    returnWindowDays: 30,
    isReturnable: true,
    specs: { brand: "SoundCore", warrantyMonths: 12 }
  },
  {
    _id: prod2Id,
    sku: "ELC-101",
    name: "Mechanical Keyboard RGB",
    category: "Electronics",
    price: 89.99,
    stockQuantity: 25,
    returnWindowDays: 30,
    isReturnable: true,
    specs: { brand: "KeyTech", warrantyMonths: 24 }
  },
  {
    _id: prod3Id,
    sku: "WRB-104",
    name: "Smart Fitness Watch",
    category: "Wearables",
    price: 149.50,
    stockQuantity: 12,
    returnWindowDays: 14,
    isReturnable: true,
    specs: { brand: "PulseFit", warrantyMonths: 12 }
  }
]);

// 7. Insert Orders (Hybrid: references customerId + embeds line item snapshots)
db.orders.insertMany([
  {
    _id: ord1Id,
    orderNumber: "ORD-2026-0001",
    customerId: cust1Id,
    items: [
      {
        productId: prod1Id,
        productName: "Noise-Cancelling Headphones",
        sku: "AUD-102",
        quantity: 1,
        unitPrice: 129.99,
        lineTotal: 129.99
      }
    ],
    totalAmount: 129.99,
    status: "Returned",
    paymentMethod: "Card",
    orderDate: new Date("2026-11-10T10:00:00Z")
  },
  {
    _id: ord2Id,
    orderNumber: "ORD-2026-0002",
    customerId: cust2Id,
    items: [
      {
        productId: prod2Id,
        productName: "Mechanical Keyboard RGB",
        sku: "ELC-101",
        quantity: 2,
        unitPrice: 89.99,
        lineTotal: 179.98
      },
      {
        productId: prod3Id,
        productName: "Smart Fitness Watch",
        sku: "WRB-104",
        quantity: 1,
        unitPrice: 149.50,
        lineTotal: 149.50
      }
    ],
    totalAmount: 329.48,
    status: "Return Requested",
    paymentMethod: "Bank Transfer",
    orderDate: new Date("2026-11-18T14:30:00Z")
  }
]);

// 8. Insert Return Requests (with embedded `statusHistory` array)
db.returnRequests.insertMany([
  {
    _id: ret1Id,
    returnNumber: "RET-2026-0001",
    orderId: ord1Id,
    customerId: cust1Id,
    productId: prod1Id,
    quantity: 1,
    reason: "Defective Product",
    status: "Refunded",
    requestedRefundAmount: 129.99,
    restockItem: true,
    createdAt: new Date("2026-11-12T09:00:00Z"),
    statusHistory: [
      { status: "Pending", changedBy: cust1Id, note: "Submitted by customer" },
      { status: "Approved", changedBy: adminId, note: "Approved & restocked" },
      { status: "Refunded", changedBy: adminId, note: "Refund completed" }
    ]
  },
  {
    _id: ret2Id,
    returnNumber: "RET-2026-0002",
    orderId: ord2Id,
    customerId: cust2Id,
    productId: prod2Id,
    quantity: 1,
    reason: "Damaged in Shipping",
    status: "Pending",
    requestedRefundAmount: 89.99,
    restockItem: false,
    createdAt: new Date("2026-11-20T11:15:00Z"),
    statusHistory: [
      { status: "Pending", changedBy: cust2Id, note: "Submitted by customer" }
    ]
  },
  {
    _id: ret3Id,
    returnNumber: "RET-2026-0003",
    orderId: ord2Id,
    customerId: cust2Id,
    productId: prod3Id,
    quantity: 1,
    reason: "Changed Mind",
    status: "Rejected",
    rejectionReason: "Opened seal outside return policy",
    requestedRefundAmount: 149.50,
    restockItem: false,
    createdAt: new Date("2026-11-21T16:00:00Z"),
    statusHistory: [
      { status: "Pending", changedBy: cust2Id, note: "Submitted by customer" },
      { status: "Rejected", changedBy: adminId, note: "Opened seal" }
    ]
  }
]);

// 9. Insert Refunds (1-to-1 with ret1Id)
db.refunds.insertMany([
  {
    refundNumber: "RFD-2026-0001",
    returnRequestId: ret1Id,
    orderId: ord1Id,
    customerId: cust1Id,
    amount: 129.99,
    refundMethod: "Original Payment Method",
    status: "Completed",
    transactionReference: "TXN-84920112",
    processedBy: adminId,
    processedAt: new Date("2026-11-13T15:00:00Z")
  }
]);

// 10. Insert Inventory Audit Logs
db.inventoryLogs.insertMany([
  {
    productId: prod1Id,
    changeType: "ORDER_DEDUCTION",
    quantityChange: -1,
    previousStock: 18,
    newStock: 17,
    performedBy: cust1Id,
    note: "Order ORD-2026-0001"
  },
  {
    productId: prod1Id,
    changeType: "RETURN_RESTOCK",
    quantityChange: 1,
    previousStock: 17,
    newStock: 18,
    performedBy: adminId,
    note: "Restocked from RET-2026-0001"
  }
]);

// ============================================================================
// DEMONSTRATION QUERIES & AGGREGATION PIPELINES
// ============================================================================

print("=== 1. TOTAL SALES (Excluding Cancelled Orders) ===");
printjson(
  db.orders.aggregate([
    { $match: { status: { $ne: "Cancelled" } } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalSalesAmount: { $sum: "$totalAmount" },
        averageOrderValue: { $avg: "$totalAmount" }
      }
    }
  ]).toArray()
);

print("=== 2. RETURN REQUESTS GROUPED BY STATUS ===");
printjson(
  db.returnRequests.aggregate([
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalRequestedRefund: { $sum: "$requestedRefundAmount" }
      }
    },
    { $sort: { count: -1 } }
  ]).toArray()
);

print("=== 3. MOST RETURNED PRODUCTS ($group + $lookup) ===");
printjson(
  db.returnRequests.aggregate([
    {
      $group: {
        _id: "$productId",
        returnCount: { $sum: 1 },
        totalUnitsReturned: { $sum: "$quantity" }
      }
    },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product"
      }
    },
    { $unwind: "$product" },
    {
      $project: {
        _id: 0,
        sku: "$product.sku",
        productName: "$product.name",
        returnCount: 1,
        totalUnitsReturned: 1
      }
    }
  ]).toArray()
);

print("=== 4. TOTAL REFUNDS BY STATUS ===");
printjson(
  db.refunds.aggregate([
    {
      $group: {
        _id: "$status",
        refundCount: { $sum: 1 },
        totalRefundAmount: { $sum: "$amount" }
      }
    }
  ]).toArray()
);

print("=== 5. TEST $jsonSchema VALIDATION (Negative Price Blocked) ===");
try {
  db.products.insertOne({
    sku: "BAD-001",
    name: "Invalid Item",
    category: "Audio",
    price: -50,
    stockQuantity: 5
  });
} catch (err) {
  print("Schema validator blocked invalid insert:", err.message);
}
