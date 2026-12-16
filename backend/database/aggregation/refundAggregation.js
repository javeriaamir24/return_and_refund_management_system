/**
 * ADBMS Concept: Aggregation Framework — Refund Aggregation
 * File: backend/database/aggregation/refundAggregation.js
 *
 * Uses $group, $cond, $year, $month, $sort, and $project
 * to calculate total refunded amounts and monthly refund reports.
 */
const Refund = require('../../models/Refund');

const getRefundSummaryAggregation = async () => {
  const pipeline = [
    {
      $group: {
        _id: null,
        totalRefunds: { $sum: 1 },
        totalRefundAmount: { $sum: '$amount' },
        completedRefunds: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
        },
        completedRefundAmount: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, '$amount', 0] }
        }
      }
    },
    {
      $project: {
        _id: 0,
        totalRefunds: 1,
        totalRefundAmount: { $round: ['$totalRefundAmount', 2] },
        completedRefunds: 1,
        completedRefundAmount: { $round: ['$completedRefundAmount', 2] }
      }
    }
  ];

  const rows = await Refund.aggregate(pipeline);
  return {
    pipeline,
    result: rows[0] || {
      totalRefunds: 0,
      totalRefundAmount: 0,
      completedRefunds: 0,
      completedRefundAmount: 0
    }
  };
};

const getMonthlyRefundReport = async () => {
  const pipeline = [
    {
      $group: {
        _id: {
          year: { $year: '$processedAt' },
          month: { $month: '$processedAt' }
        },
        refundCount: { $sum: 1 },
        totalAmount: { $sum: '$amount' }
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
        refundCount: 1,
        totalAmount: { $round: ['$totalAmount', 2] }
      }
    }
  ];

  const data = await Refund.aggregate(pipeline);
  return { pipeline, data };
};

module.exports = { getRefundSummaryAggregation, getMonthlyRefundReport };
