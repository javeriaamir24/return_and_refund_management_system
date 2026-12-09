/**
 * MongoDB Views Creation Script (ADBMS Section M)
 * Views are read-only virtual collections backed by stored aggregation pipelines.
 */
const viewDefinitions = [
  {
    name: 'vw_customer_return_summary',
    viewOn: 'returnRequests',
    pipeline: [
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
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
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
          productName: '$product.name',
          productSku: '$product.sku',
          orderNumber: '$order.orderNumber'
        }
      }
    ]
  },
  {
    name: 'vw_product_return_analytics',
    viewOn: 'returnRequests',
    pipeline: [
      {
        $group: {
          _id: '$productId',
          totalRequests: { $sum: 1 },
          totalUnitsReturned: { $sum: '$quantity' },
          totalRequestedRefund: { $sum: '$requestedRefundAmount' },
          approvedOrRefunded: {
            $sum: {
              $cond: [{ $in: ['$status', ['Approved', 'Refunded']] }, 1, 0]
            }
          },
          rejectedCount: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0]
            }
          }
        }
      },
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
          sku: '$product.sku',
          productName: '$product.name',
          category: '$product.category',
          currentStock: '$product.stockQuantity',
          totalRequests: 1,
          totalUnitsReturned: 1,
          totalRequestedRefund: 1,
          approvedOrRefunded: 1,
          rejectedCount: 1
        }
      },
      { $sort: { totalRequests: -1 } }
    ]
  },
  {
    name: 'vw_refund_ledger',
    viewOn: 'refunds',
    pipeline: [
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
          from: 'returnRequests',
          localField: 'returnRequestId',
          foreignField: '_id',
          as: 'returnRequest'
        }
      },
      { $unwind: '$returnRequest' },
      {
        $project: {
          _id: 1,
          refundNumber: 1,
          amount: 1,
          refundMethod: 1,
          status: 1,
          transactionReference: 1,
          processedAt: 1,
          customerName: '$customer.name',
          customerEmail: '$customer.email',
          orderNumber: '$order.orderNumber',
          returnNumber: '$returnRequest.returnNumber',
          returnReason: '$returnRequest.reason'
        }
      },
      { $sort: { processedAt: -1 } }
    ]
  }
];

const createViews = async (db) => {
  const existing = await db.listCollections().toArray();
  const existingNames = existing.map((c) => c.name);
  const results = [];

  for (const viewDef of viewDefinitions) {
    if (existingNames.includes(viewDef.name)) {
      await db.dropCollection(viewDef.name);
    }
    await db.createCollection(viewDef.name, {
      viewOn: viewDef.viewOn,
      pipeline: viewDef.pipeline
    });
    results.push({ view: viewDef.name, viewOn: viewDef.viewOn, status: 'created' });
  }

  return results;
};

module.exports = { viewDefinitions, createViews };
