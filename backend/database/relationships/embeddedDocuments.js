/**
 * ADBMS Concept: Data Modeling — Embedded Documents
 * File: backend/database/relationships/embeddedDocuments.js
 *
 * Why Embed?
 * 1. `orders.items[]` & `orders.shippingAddress`: Captures historical price and address
 *    snapshots at checkout time; retrieved in a single read without joins.
 * 2. `returnRequests.statusHistory[]` & `evidence`: Audit steps and proof belong
 *    strictly to one return request and remain bounded in size.
 * 3. `users.address` & `products.specs`: 1-to-1 subdocuments always read with parent.
 */
const Order = require('../../models/Order');
const ReturnRequest = require('../../models/ReturnRequest');

const inspectEmbeddedDocuments = async () => {
  const [sampleOrder, sampleReturn] = await Promise.all([
    Order.findOne().sort({ orderDate: -1 }).lean(),
    ReturnRequest.findOne().sort({ createdAt: -1 }).lean()
  ]);

  return {
    pattern: 'Embedded Documents (Denormalization)',
    examples: {
      orderWithEmbeddedItems: sampleOrder
        ? {
            orderNumber: sampleOrder.orderNumber,
            status: sampleOrder.status,
            embeddedItemsCount: sampleOrder.items?.length || 0,
            items: sampleOrder.items,
            shippingAddress: sampleOrder.shippingAddress
          }
        : null,
      returnWithEmbeddedHistoryAndEvidence: sampleReturn
        ? {
            returnNumber: sampleReturn.returnNumber,
            status: sampleReturn.status,
            statusHistory: sampleReturn.statusHistory,
            hasEvidence: Boolean(sampleReturn.evidence?.dataUrl)
          }
        : null
    }
  };
};

module.exports = { inspectEmbeddedDocuments };
