/**
 * ADBMS Concept: Aggregation Framework — Sales Aggregation
 * File: backend/database/aggregation/salesAggregation.js
 *
 * Uses $match (heuristic filter before grouping) and $group ($sum, $avg)
 * to calculate total orders, gross sales, and average order value.
 */
const Order = require('../../models/Order');

const getSalesAggregation = async () => {
  const pipeline = [
    { $match: { status: { $ne: 'Cancelled' } } },
    {
      $group: {
        _id: null,
        totalSalesAmount: { $sum: '$totalAmount' },
        averageOrderValue: { $avg: '$totalAmount' },
        orderCount: { $sum: 1 }
      }
    },
    {
      $project: {
        _id: 0,
        orderCount: 1,
        totalSalesAmount: { $round: ['$totalSalesAmount', 2] },
        averageOrderValue: { $round: ['$averageOrderValue', 2] }
      }
    }
  ];

  const rows = await Order.aggregate(pipeline);
  return {
    pipeline,
    result: rows[0] || { totalSalesAmount: 0, averageOrderValue: 0, orderCount: 0 }
  };
};

module.exports = { getSalesAggregation };
