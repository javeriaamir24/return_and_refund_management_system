const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { getSalesAggregation } = require('../database/aggregation/salesAggregation');
const {
  getRefundSummaryAggregation,
  getMonthlyRefundReport
} = require('../database/aggregation/refundAggregation');
const {
  getReturnsByStatus,
  getReturnedOrdersCount,
  getMostReturnedProducts,
  getMonthlyReturnsTrend,
  getReturnReasonsBreakdown
} = require('../database/aggregation/returnAnalytics');

/**
 * Analytics & Aggregation Service
 * Aggregates live statistics directly from MongoDB via modular pipeline files.
 */
const getDashboardAnalytics = async () => {
  const [
    totalCustomers,
    totalProducts,
    totalOrders,
    statusRes,
    salesRes,
    refundRes,
    returnedOrdersRes,
    topProductsRes,
    monthlyReturnsRes,
    monthlyRefundsRes,
    reasonsRes
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments(),
    Order.countDocuments(),
    getReturnsByStatus(),
    getSalesAggregation(),
    getRefundSummaryAggregation(),
    getReturnedOrdersCount(),
    getMostReturnedProducts(6),
    getMonthlyReturnsTrend(),
    getMonthlyRefundReport(),
    getReturnReasonsBreakdown()
  ]);

  const statusMap = { Pending: 0, Approved: 0, Rejected: 0, Refunded: 0 };
  statusRes.data.forEach((b) => {
    statusMap[b._id] = b.count;
  });

  const sales = salesRes.result;
  const refunds = refundRes.result;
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
      returnedOrdersCount: returnedOrdersRes.count,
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
      returnRequestsByStatus: statusRes.data,
      topReturnedProducts: topProductsRes.data,
      monthlyReturns: monthlyReturnsRes.data,
      monthlyRefunds: monthlyRefundsRes.data,
      returnReasons: reasonsRes.data
    }
  };
};

module.exports = { getDashboardAnalytics };
