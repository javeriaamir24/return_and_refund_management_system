const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ReturnRequest = require('../models/ReturnRequest');
const Refund = require('../models/Refund');

/**
 * Analytics & Aggregation Service (ADBMS Section 7 & Section O)
 * All statistics come directly from MongoDB using the Aggregation Framework.
 */
const getDashboardAnalytics = async () => {
  const [
    totalCustomers,
    totalProducts,
    totalOrders,
    returnStatusBuckets,
    salesSummary,
    refundSummary,
    returnedOrdersSummary,
    topReturnedProducts,
    monthlyReturns,
    monthlyRefunds,
    returnReasons
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments(),
    Order.countDocuments(),

    // Aggregation 6: Return requests grouped by status
    ReturnRequest.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalRequestedAmount: { $sum: '$requestedRefundAmount' }
        }
      },
      { $sort: { count: -1 } }
    ]),

    // Aggregation 1: Total sales (excluding cancelled orders)
    Order.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: null,
          totalSalesAmount: { $sum: '$totalAmount' },
          averageOrderValue: { $avg: '$totalAmount' },
          orderCount: { $sum: 1 }
        }
      }
    ]),

    // Aggregation 2: Total refunds count and amount
    Refund.aggregate([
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
      }
    ]),

    // Aggregation 3: Number of distinct orders that have return requests
    ReturnRequest.aggregate([
      { $group: { _id: '$orderId' } },
      { $count: 'returnedOrdersCount' }
    ]),

    // Aggregation 4: Most frequently returned products ($group + $lookup)
    ReturnRequest.aggregate([
      {
        $group: {
          _id: '$productId',
          returnCount: { $sum: 1 },
          totalUnitsReturned: { $sum: '$quantity' },
          totalRequestedRefund: { $sum: '$requestedRefundAmount' }
        }
      },
      { $sort: { returnCount: -1, totalUnitsReturned: -1 } },
      { $limit: 6 },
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
          totalRequestedRefund: 1
        }
      }
    ]),

    // Monthly returns trend
    ReturnRequest.aggregate([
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
          requestedAmount: 1
        }
      }
    ]),

    // Aggregation 5: Monthly refund statistics
    Refund.aggregate([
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
          totalAmount: 1
        }
      }
    ]),

    // Return reasons distribution
    ReturnRequest.aggregate([
      {
        $group: {
          _id: '$reason',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      {
        $project: {
          _id: 0,
          reason: '$_id',
          count: 1
        }
      }
    ])
  ]);

  const statusMap = {
    Pending: 0,
    Approved: 0,
    Rejected: 0,
    Refunded: 0
  };
  returnStatusBuckets.forEach((b) => {
    statusMap[b._id] = b.count;
  });

  const sales = salesSummary[0] || { totalSalesAmount: 0, averageOrderValue: 0, orderCount: 0 };
  const refunds = refundSummary[0] || {
    totalRefunds: 0,
    totalRefundAmount: 0,
    completedRefunds: 0,
    completedRefundAmount: 0
  };
  const returnedOrdersCount = returnedOrdersSummary[0]?.returnedOrdersCount || 0;

  const grossSalesAmount = Number((sales.totalSalesAmount || 0).toFixed(2));
  const completedRefundAmount = Number((refunds.completedRefundAmount || 0).toFixed(2));
  const netEarningsAmount = Number(Math.max(0, grossSalesAmount - completedRefundAmount).toFixed(2));

  return {
    summary: {
      totalCustomers,
      totalProducts,
      totalOrders,
      pendingReturns: statusMap.Pending,
      approvedReturns: statusMap.Approved,
      rejectedReturns: statusMap.Rejected,
      refundedReturns: statusMap.Refunded,
      totalReturnRequests:
        statusMap.Pending + statusMap.Approved + statusMap.Rejected + statusMap.Refunded,
      returnedOrdersCount,
      grossSalesAmount,
      netEarningsAmount,
      totalSalesAmount: grossSalesAmount,
      averageOrderValue: Number((sales.averageOrderValue || 0).toFixed(2)),
      totalRefunds: refunds.totalRefunds,
      totalRefundAmount: Number((refunds.totalRefundAmount || 0).toFixed(2)),
      completedRefunds: refunds.completedRefunds,
      completedRefundAmount
    },
    pipelines: {
      returnRequestsByStatus: returnStatusBuckets,
      topReturnedProducts,
      monthlyReturns,
      monthlyRefunds,
      returnReasons
    }
  };
};

module.exports = { getDashboardAnalytics };
