/**
 * ADBMS Concept: Aggregation Framework — Return Analytics
 * File: backend/database/aggregation/returnAnalytics.js
 *
 * Implements aggregation pipelines for:
 * - Returns grouped by status (Pending, Approved, Rejected, Refunded)
 * - Distinct returned orders count ($count)
 * - Most frequently returned products ($group + $lookup + $unwind + $project)
 * - Monthly returns trend & return reasons distribution
 */
const ReturnRequest = require('../../models/ReturnRequest');

const getReturnsByStatus = async () => {
  const pipeline = [
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalRequestedAmount: { $sum: '$requestedRefundAmount' }
      }
    },
    { $sort: { count: -1 } }
  ];
  const data = await ReturnRequest.aggregate(pipeline);
  return { pipeline, data };
};

const getReturnedOrdersCount = async () => {
  const pipeline = [{ $group: { _id: '$orderId' } }, { $count: 'returnedOrdersCount' }];
  const rows = await ReturnRequest.aggregate(pipeline);
  return { pipeline, count: rows[0]?.returnedOrdersCount || 0 };
};

const getMostReturnedProducts = async (limit = 6) => {
  const pipeline = [
    {
      $group: {
        _id: '$productId',
        returnCount: { $sum: 1 },
        totalUnitsReturned: { $sum: '$quantity' },
        totalRequestedRefund: { $sum: '$requestedRefundAmount' }
      }
    },
    { $sort: { returnCount: -1, totalUnitsReturned: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'product'
      }
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: 0,
        productId: '$_id',
        productName: '$product.name',
        sku: '$product.sku',
        category: '$product.category',
        returnCount: 1,
        totalUnitsReturned: 1,
        totalRequestedRefund: { $round: ['$totalRequestedRefund', 2] }
      }
    }
  ];
  const data = await ReturnRequest.aggregate(pipeline);
  return { pipeline, data };
};

const getMonthlyReturnsTrend = async () => {
  const pipeline = [
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 },
        requestedAmount: { $sum: '$requestedRefundAmount' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    {
      $project: {
        _id: 0,
        period: {
          $concat: [
            { $toString: '$_id.year' },
            '-',
            {
              $cond: [
                { $lt: ['$_id.month', 10] },
                { $concat: ['0', { $toString: '$_id.month' }] },
                { $toString: '$_id.month' }
              ]
            }
          ]
        },
        count: 1,
        requestedAmount: { $round: ['$requestedAmount', 2] }
      }
    }
  ];
  const data = await ReturnRequest.aggregate(pipeline);
  return { pipeline, data };
};

const getReturnReasonsBreakdown = async () => {
  const pipeline = [
    { $group: { _id: '$reason', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $project: { _id: 0, reason: '$_id', count: 1 } }
  ];
  const data = await ReturnRequest.aggregate(pipeline);
  return { pipeline, data };
};

module.exports = {
  getReturnsByStatus,
  getReturnedOrdersCount,
  getMostReturnedProducts,
  getMonthlyReturnsTrend,
  getReturnReasonsBreakdown
};
