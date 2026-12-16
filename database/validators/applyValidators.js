/**
 * Native MongoDB $jsonSchema Validators (ADBMS Section M & O)
 * Enforces structural and data integrity directly inside MongoDB Server,
 * independent of Mongoose application-level validation.
 */
const validators = {
  users: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'passwordHash', 'role'],
      properties: {
        name: { bsonType: 'string', minLength: 2 },
        email: { bsonType: 'string', pattern: '^\\S+@\\S+\\.\\S+$' },
        passwordHash: { bsonType: 'string', minLength: 10 },
        role: { enum: ['customer', 'admin'] },
        isActive: { bsonType: 'bool' }
      }
    }
  },
  products: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['sku', 'name', 'category', 'price', 'stockQuantity'],
      properties: {
        sku: { bsonType: 'string', minLength: 2 },
        name: { bsonType: 'string', minLength: 2 },
        category: {
          enum: ['Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage']
        },
        price: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 },
        stockQuantity: { bsonType: ['int', 'long'], minimum: 0 },
        returnWindowDays: { bsonType: ['int', 'long'], minimum: 0 },
        isReturnable: { bsonType: 'bool' }
      }
    }
  },
  orders: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['orderNumber', 'customerId', 'items', 'totalAmount', 'status'],
      properties: {
        orderNumber: { bsonType: 'string', minLength: 3 },
        customerId: { bsonType: 'objectId' },
        totalAmount: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 },
        status: {
          enum: [
            'Pending',
            'Placed',
            'Processing',
            'Shipped',
            'Delivered',
            'Return Requested',
            'Partially Returned',
            'Returned',
            'Cancelled'
          ]
        },
        items: {
          bsonType: 'array',
          minItems: 1
        }
      }
    }
  },
  returnRequests: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'returnNumber',
        'orderId',
        'customerId',
        'productId',
        'quantity',
        'reason',
        'status',
        'requestedRefundAmount'
      ],
      properties: {
        returnNumber: { bsonType: 'string', minLength: 3 },
        orderId: { bsonType: 'objectId' },
        customerId: { bsonType: 'objectId' },
        productId: { bsonType: 'objectId' },
        quantity: { bsonType: ['int', 'long'], minimum: 1 },
        status: { enum: ['Pending', 'Approved', 'Rejected', 'Refunded'] },
        requestedRefundAmount: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 }
      }
    }
  },
  refunds: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['refundNumber', 'returnRequestId', 'orderId', 'customerId', 'amount', 'status'],
      properties: {
        refundNumber: { bsonType: 'string', minLength: 3 },
        returnRequestId: { bsonType: 'objectId' },
        orderId: { bsonType: 'objectId' },
        customerId: { bsonType: 'objectId' },
        amount: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 },
        status: { enum: ['Initiated', 'Processing', 'Completed', 'Failed'] }
      }
    }
  },
  inventoryLogs: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['productId', 'changeType', 'quantityChange', 'previousStock', 'newStock'],
      properties: {
        productId: { bsonType: 'objectId' },
        changeType: {
          enum: ['INITIAL_STOCK', 'ORDER_DEDUCTION', 'RETURN_RESTOCK', 'ADMIN_ADJUSTMENT']
        },
        previousStock: { bsonType: ['int', 'long'], minimum: 0 },
        newStock: { bsonType: ['int', 'long'], minimum: 0 }
      }
    }
  },
  refundLogs: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['refundId', 'returnRequestId', 'orderId', 'customerId', 'performedBy', 'action', 'amount', 'newStatus', 'message'],
      properties: {
        refundId: { bsonType: 'objectId' },
        returnRequestId: { bsonType: 'objectId' },
        orderId: { bsonType: 'objectId' },
        customerId: { bsonType: 'objectId' },
        performedBy: { bsonType: 'objectId' },
        action: { enum: ['REFUND_ISSUED', 'REFUND_STATUS_UPDATED'] },
        amount: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 0 },
        newStatus: { bsonType: 'string' },
        message: { bsonType: 'string', minLength: 3 }
      }
    }
  },
  notifications: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'title', 'message', 'type'],
      properties: {
        userId: { bsonType: 'objectId' },
        title: { bsonType: 'string', minLength: 2 },
        message: { bsonType: 'string', minLength: 2 },
        type: { enum: ['ORDER', 'RETURN', 'REFUND', 'SYSTEM'] },
        isRead: { bsonType: 'bool' }
      }
    }
  }
};

const applyValidators = async (db) => {
  const existingCollections = (await db.listCollections().toArray()).map((c) => c.name);
  const results = [];

  for (const [collectionName, validator] of Object.entries(validators)) {
    if (!existingCollections.includes(collectionName)) {
      await db.createCollection(collectionName, {
        validator,
        validationLevel: 'strict',
        validationAction: 'error'
      });
      results.push({ collection: collectionName, action: 'created_with_validator' });
    } else {
      await db.command({
        collMod: collectionName,
        validator,
        validationLevel: 'strict',
        validationAction: 'error'
      });
      results.push({ collection: collectionName, action: 'updated_validator' });
    }
  }

  return results;
};

module.exports = { validators, applyValidators };
