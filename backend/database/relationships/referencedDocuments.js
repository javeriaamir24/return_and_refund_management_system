/**
 * ADBMS Concept: Data Modeling — Referenced Documents
 * File: backend/database/relationships/referencedDocuments.js
 *
 * Why Reference via ObjectId?
 * - `orders.customerId` -> `users._id`: One customer can place many orders over time.
 * - `returnRequests.orderId` & `productId` -> `orders._id` / `products._id`: Shared entities.
 * - `refunds.returnRequestId` -> `returnRequests._id`: Strict 1-to-1 unique reference.
 * - `inventoryLogs.productId` -> `products._id`: Unbounded log array must stay separate.
 */
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');
const Refund = require('../../models/Refund');

const inspectReferencedDocuments = async () => {
  const [populatedOrder, populatedRefund] = await Promise.all([
    Order.findOne().populate('customerId', 'name email role').sort({ orderDate: -1 }).lean(),
    Refund.findOne()
      .populate('customerId', 'name email')
      .populate('orderId', 'orderNumber totalAmount status')
      .populate('returnRequestId', 'returnNumber reason status')
      .sort({ processedAt: -1 })
      .lean()
  ]);

  const totalReturns = await ReturnRequest.countDocuments();

  return {
    pattern: 'Referenced Documents (Normalized ObjectId Links)',
    totalReturnDocuments: totalReturns,
    examples: {
      orderReferencingCustomer: populatedOrder
        ? {
            orderNumber: populatedOrder.orderNumber,
            customerRef: populatedOrder.customerId
          }
        : null,
      refundReferencingReturnOrderCustomer: populatedRefund
        ? {
            refundNumber: populatedRefund.refundNumber,
            amount: populatedRefund.amount,
            customerRef: populatedRefund.customerId,
            orderRef: populatedRefund.orderId,
            returnRef: populatedRefund.returnRequestId
          }
        : null
    }
  };
};

module.exports = { inspectReferencedDocuments };
