/**
 * Reference Aggregation Pipelines (ADBMS Section O)
 * All 6 required practical pipelines can be inspected or pasted into MongoDB Compass.
 */
module.exports = {
  // 1. Total sales (filtering out cancelled orders before grouping - Heuristic Optimization)
  totalSalesPipeline: [
    { $match: { status: { $ne: 'Cancelled' } } },
    {
      $group: {
        _id: null,
        totalSalesAmount: { $sum: '$totalAmount' },
        averageOrderValue: { $avg: '$totalAmount' },
        orderCount: { $sum: 1 }
      }
    }
  ],

  // 2. Total refunds
  totalRefundsPipeline: [
    {
      $group: {
        _id: '$status',
        refundCount: { $sum: 1 },
        totalAmount: { $sum: '$amount' }
      }
    }
  ],

  // 3. Number of returned orders
  returnedOrdersCountPipeline: [
    { $group: { _id: '$orderId' } },
    { $count: 'returnedOrdersCount' }
  ],

  // 4. Most frequently returned products
  mostReturnedProductsPipeline: [
    {
      $group: {
        _id: '$productId',
        returnCount: { $sum: 1 },
        totalUnitsReturned: { $sum: '$quantity' },
        totalRequestedRefund: { $sum: '$requestedRefundAmount' }
      }
    },
    { $sort: { returnCount: -1, totalUnitsReturned: -1 } },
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
        productName: '$product.name',
        sku: '$product.sku',
        category: '$product.category',
        returnCount: 1,
        totalUnitsReturned: 1,
        totalRequestedRefund: 1
      }
    }
  ],

  // 5. Monthly refund statistics
  monthlyRefundStatsPipeline: [
    {
      $group: {
        _id: { year: { $year: '$processedAt' }, month: { $month: '$processedAt' } },
        refundCount: { $sum: 1 },
        totalAmount: { $sum: '$amount' }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ],

  // 6. Return requests grouped by status
  returnsByStatusPipeline: [
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalRequestedRefund: { $sum: '$requestedRefundAmount' }
      }
    },
    { $sort: { count: -1 } }
  ]
};
