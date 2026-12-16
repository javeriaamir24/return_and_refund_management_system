/**
 * ADBMS Concept: MongoDB $lookup (Left Outer Joins Across Collections)
 * File: backend/database/lookup/returnLookup.js
 *
 * Combines:
 * 1. Returns + Customer details (`users`)
 * 2. Returns + Order details (`orders`)
 * 3. Refunds + Return + Customer details (`returnRequests`, `users`)
 */
const ReturnRequest = require('../../models/ReturnRequest');
const Refund = require('../../models/Refund');

const getReturnsWithCustomerAndOrderLookup = async (limit = 15) => {
  const pipeline = [
    { $sort: { createdAt: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: 'customerId',
        foreignField: '_id',
        as: 'customer'
      }
    },
    { $unwind: '$customer' },
    {
      $lookup: {
        from: 'orders',
        localField: 'orderId',
        foreignField: '_id',
        as: 'order'
      }
    },
    { $unwind: '$order' },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product'
      }
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: 1,
        returnNumber: 1,
        status: 1,
        reason: 1,
        quantity: 1,
        requestedRefundAmount: 1,
        createdAt: 1,
        customerName: '$customer.name',
        customerEmail: '$customer.email',
        orderNumber: '$order.orderNumber',
        orderStatus: '$order.status',
        productName: '$product.name',
        productSku: '$product.sku'
      }
    }
  ];

  const rows = await ReturnRequest.aggregate(pipeline);
  return { pipeline, rows };
};

const getRefundsWithReturnLookup = async (limit = 15) => {
  const pipeline = [
    { $sort: { processedAt: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'returnRequests',
        localField: 'returnRequestId',
        foreignField: '_id',
        as: 'returnRequest'
      }
    },
    { $unwind: '$returnRequest' },
    {
      $lookup: {
        from: 'users',
        localField: 'customerId',
        foreignField: '_id',
        as: 'customer'
      }
    },
    { $unwind: '$customer' },
    {
      $project: {
        _id: 1,
        refundNumber: 1,
        amount: 1,
        refundMethod: 1,
        status: 1,
        processedAt: 1,
        customerName: '$customer.name',
        customerEmail: '$customer.email',
        returnNumber: '$returnRequest.returnNumber',
        returnReason: '$returnRequest.reason',
        returnStatus: '$returnRequest.status'
      }
    }
  ];

  const rows = await Refund.aggregate(pipeline);
  return { pipeline, rows };
};

module.exports = {
  getReturnsWithCustomerAndOrderLookup,
  getRefundsWithReturnLookup
};
