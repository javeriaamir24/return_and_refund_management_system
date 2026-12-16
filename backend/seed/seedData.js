const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ReturnRequest = require('../models/ReturnRequest');
const Refund = require('../models/Refund');
const RefundLog = require('../models/RefundLog');
const InventoryLog = require('../models/InventoryLog');
const Notification = require('../models/Notification');

const { applyValidators } = require('../../database/validators/applyValidators');
const { ensureAllIndexes } = require('../../database/indexes/ensureIndexes');
const { createViews } = require('../../database/views/createViews');

const seedDatabase = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/return_refund_db';
  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db;

  console.log('Clearing existing collections for clean seed...');
  const collectionsToClear = [
    'users',
    'products',
    'orders',
    'returnRequests',
    'refunds',
    'refundLogs',
    'inventoryLogs',
    'notifications'
  ];
  for (const name of collectionsToClear) {
    try {
      await db.collection(name).deleteMany({});
    } catch (_) {
      // Collection may not exist yet
    }
  }

  // Apply latest MongoDB $jsonSchema validators before inserting seed documents
  await applyValidators(db);

  // 1. Seed Users (1 Admin + 3 Customers)
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const customerPasswordHash = await bcrypt.hash('customer123', 10);

  const [admin, customer1, customer2, customer3] = await User.create([
    {
      name: 'System Administrator',
      email: 'admin@returnsystem.com',
      passwordHash: adminPasswordHash,
      role: 'admin',
      phone: '+92-300-1110000',
      address: { street: '100 Tech Boulevard', city: 'Lahore', country: 'Pakistan', postalCode: '54000' }
    },
    {
      name: 'Ayesha Khan',
      email: 'ayesha@student.edu.pk',
      passwordHash: customerPasswordHash,
      role: 'customer',
      phone: '+92-301-5551010',
      address: { street: 'House 14, Block B', city: 'Lahore', country: 'Pakistan', postalCode: '54600' }
    },
    {
      name: 'Bilal Ahmed',
      email: 'bilal@student.edu.pk',
      passwordHash: customerPasswordHash,
      role: 'customer',
      phone: '+92-321-5552020',
      address: { street: 'Street 7, Sector F-10', city: 'Islamabad', country: 'Pakistan', postalCode: '44000' }
    },
    {
      name: 'Sara Malik',
      email: 'sara@student.edu.pk',
      passwordHash: customerPasswordHash,
      role: 'customer',
      phone: '+92-333-5553030',
      address: { street: 'Flat 8, Clifton Block 4', city: 'Karachi', country: 'Pakistan', postalCode: '75600' }
    }
  ]);

  // 2. Seed 8 Products
  const products = await Product.create([
    {
      sku: 'ELC-101',
      name: 'Wireless Mechanical Keyboard',
      description: 'Compact 75% tactile mechanical keyboard with USB-C and Bluetooth.',
      category: 'Electronics',
      price: 89.99,
      stockQuantity: 25,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'KeyForge', warrantyMonths: 24, weightGrams: 780 }
    },
    {
      sku: 'AUD-102',
      name: 'Noise Cancelling Headphones',
      description: 'Over-ear wireless ANC headphones with 35-hour battery life.',
      category: 'Audio',
      price: 149.99,
      stockQuantity: 18,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'SoundPeak', warrantyMonths: 12, weightGrams: 260 }
    },
    {
      sku: 'ACC-103',
      name: 'USB-C Multiport Hub 7-in-1',
      description: 'Aluminum hub with HDMI 4K, 100W PD charging, and SD reader.',
      category: 'Accessories',
      price: 45.0,
      stockQuantity: 40,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'PortLink', warrantyMonths: 12, weightGrams: 95 }
    },
    {
      sku: 'WRB-104',
      name: 'Fitness Smart Watch Pro',
      description: 'AMOLED fitness tracker with heart rate and sleep monitoring.',
      category: 'Wearables',
      price: 129.5,
      stockQuantity: 15,
      returnWindowDays: 14,
      isReturnable: true,
      specs: { brand: 'PulseTrack', warrantyMonths: 12, weightGrams: 48 }
    },
    {
      sku: 'HOM-105',
      name: 'Ergonomic Laptop Stand',
      description: 'Adjustable anodized aluminum desk riser for 11-17 inch laptops.',
      category: 'Home & Office',
      price: 39.99,
      stockQuantity: 32,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'DeskCraft', warrantyMonths: 24, weightGrams: 620 }
    },
    {
      sku: 'STR-106',
      name: 'Portable NVMe SSD 1TB',
      description: 'High-speed 1050MB/s external solid state drive with USB 3.2.',
      category: 'Storage',
      price: 109.0,
      stockQuantity: 22,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'DataVault', warrantyMonths: 36, weightGrams: 75 }
    },
    {
      sku: 'AUD-107',
      name: 'Studio Condenser USB Microphone',
      description: 'Cardioid desktop microphone for lectures, calls, and streaming.',
      category: 'Audio',
      price: 74.5,
      stockQuantity: 14,
      returnWindowDays: 30,
      isReturnable: true,
      specs: { brand: 'ClearVoice', warrantyMonths: 12, weightGrams: 410 }
    },
    {
      sku: 'ELC-108',
      name: '27-inch IPS Office Monitor',
      description: 'Full HD frameless display with low blue-light eye care mode.',
      category: 'Electronics',
      price: 219.0,
      stockQuantity: 10,
      returnWindowDays: 15,
      isReturnable: true,
      specs: { brand: 'ViewCore', warrantyMonths: 24, weightGrams: 4200 }
    }
  ]);

  // Initial stock inventory logs
  await InventoryLog.insertMany(
    products.map((p) => ({
      productId: p._id,
      changeType: 'INITIAL_STOCK',
      quantityChange: p.stockQuantity,
      previousStock: 0,
      newStock: p.stockQuantity,
      referenceType: 'Seed',
      performedBy: admin._id,
      note: `Initial seeded stock for ${p.sku}`
    }))
  );

  // 3. Seed 8 Orders across recent months (Sep - Dec 2026)
  const makeDate = (year, monthIndex0, day) => new Date(year, monthIndex0, day, 11, 30, 0);

  const orders = await Order.create([
    {
      orderNumber: 'ORD-2026-0001',
      customerId: customer1._id,
      items: [
        {
          productId: products[1]._id,
          productName: products[1].name,
          sku: products[1].sku,
          quantity: 1,
          unitPrice: products[1].price,
          lineTotal: products[1].price
        },
        {
          productId: products[2]._id,
          productName: products[2].name,
          sku: products[2].sku,
          quantity: 1,
          unitPrice: products[2].price,
          lineTotal: products[2].price
        }
      ],
      shippingAddress: customer1.address,
      totalAmount: 194.99,
      status: 'Partially Returned',
      paymentMethod: 'Card',
      orderDate: makeDate(2026, 8, 12)
    },
    {
      orderNumber: 'ORD-2026-0002',
      customerId: customer2._id,
      items: [
        {
          productId: products[0]._id,
          productName: products[0].name,
          sku: products[0].sku,
          quantity: 1,
          unitPrice: products[0].price,
          lineTotal: products[0].price
        }
      ],
      shippingAddress: customer2.address,
      totalAmount: 89.99,
      status: 'Returned',
      paymentMethod: 'Card',
      orderDate: makeDate(2026, 9, 5)
    },
    {
      orderNumber: 'ORD-2026-0003',
      customerId: customer1._id,
      items: [
        {
          productId: products[3]._id,
          productName: products[3].name,
          sku: products[3].sku,
          quantity: 1,
          unitPrice: products[3].price,
          lineTotal: products[3].price
        }
      ],
      shippingAddress: customer1.address,
      totalAmount: 129.5,
      status: 'Return Requested',
      paymentMethod: 'Bank Transfer',
      orderDate: makeDate(2026, 9, 20)
    },
    {
      orderNumber: 'ORD-2026-0004',
      customerId: customer3._id,
      items: [
        {
          productId: products[1]._id,
          productName: products[1].name,
          sku: products[1].sku,
          quantity: 1,
          unitPrice: products[1].price,
          lineTotal: products[1].price
        },
        {
          productId: products[4]._id,
          productName: products[4].name,
          sku: products[4].sku,
          quantity: 2,
          unitPrice: products[4].price,
          lineTotal: 79.98
        }
      ],
      shippingAddress: customer3.address,
      totalAmount: 229.97,
      status: 'Return Requested',
      paymentMethod: 'Card',
      orderDate: makeDate(2026, 10, 4)
    },
    {
      orderNumber: 'ORD-2026-0005',
      customerId: customer2._id,
      items: [
        {
          productId: products[5]._id,
          productName: products[5].name,
          sku: products[5].sku,
          quantity: 1,
          unitPrice: products[5].price,
          lineTotal: products[5].price
        }
      ],
      shippingAddress: customer2.address,
      totalAmount: 109.0,
      status: 'Delivered',
      paymentMethod: 'Cash on Delivery',
      orderDate: makeDate(2026, 10, 14)
    },
    {
      orderNumber: 'ORD-2026-0006',
      customerId: customer3._id,
      items: [
        {
          productId: products[6]._id,
          productName: products[6].name,
          sku: products[6].sku,
          quantity: 1,
          unitPrice: products[6].price,
          lineTotal: products[6].price
        }
      ],
      shippingAddress: customer3.address,
      totalAmount: 74.5,
      status: 'Return Requested',
      paymentMethod: 'Card',
      orderDate: makeDate(2026, 10, 25)
    },
    {
      orderNumber: 'ORD-2026-0007',
      customerId: customer1._id,
      items: [
        {
          productId: products[7]._id,
          productName: products[7].name,
          sku: products[7].sku,
          quantity: 1,
          unitPrice: products[7].price,
          lineTotal: products[7].price
        }
      ],
      shippingAddress: customer1.address,
      totalAmount: 219.0,
      status: 'Delivered',
      paymentMethod: 'Card',
      orderDate: makeDate(2026, 11, 1)
    },
    {
      orderNumber: 'ORD-2026-0008',
      customerId: customer2._id,
      items: [
        {
          productId: products[2]._id,
          productName: products[2].name,
          sku: products[2].sku,
          quantity: 2,
          unitPrice: products[2].price,
          lineTotal: 90.0
        }
      ],
      shippingAddress: customer2.address,
      totalAmount: 90.0,
      status: 'Pending',
      paymentMethod: 'Cash on Delivery',
      orderDate: makeDate(2026, 11, 6)
    }
  ]);

  // 4. Seed Return Requests covering Pending, Approved, Rejected, Refunded
  const ret1 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0001',
    orderId: orders[0]._id,
    customerId: customer1._id,
    productId: products[1]._id, // Headphones
    quantity: 1,
    reason: 'Defective Product',
    customerComments: 'Left earcup ANC static noise after 2 days.',
    status: 'Refunded',
    restockItem: false,
    requestedRefundAmount: 149.99,
    reviewedBy: admin._id,
    reviewedAt: makeDate(2026, 8, 18),
    createdAt: makeDate(2026, 8, 16),
    statusHistory: [
      { status: 'Pending', changedBy: customer1._id, note: 'Return submitted', changedAt: makeDate(2026, 8, 16) },
      { status: 'Approved', changedBy: admin._id, note: 'Verified defect', changedAt: makeDate(2026, 8, 18) },
      { status: 'Refunded', changedBy: admin._id, note: 'Refund issued', changedAt: makeDate(2026, 8, 19) }
    ]
  });

  const ret2 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0002',
    orderId: orders[1]._id,
    customerId: customer2._id,
    productId: products[0]._id, // Keyboard
    quantity: 1,
    reason: 'Wrong Item Received',
    customerComments: 'Ordered linear switches, received clicky switches.',
    status: 'Refunded',
    restockItem: true,
    requestedRefundAmount: 89.99,
    reviewedBy: admin._id,
    reviewedAt: makeDate(2026, 9, 10),
    createdAt: makeDate(2026, 9, 8),
    statusHistory: [
      { status: 'Pending', changedBy: customer2._id, note: 'Return submitted', changedAt: makeDate(2026, 9, 8) },
      { status: 'Approved', changedBy: admin._id, note: 'Approved & restocked', changedAt: makeDate(2026, 9, 10) },
      { status: 'Refunded', changedBy: admin._id, note: 'Refund completed', changedAt: makeDate(2026, 9, 11) }
    ]
  });

  const ret3 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0003',
    orderId: orders[2]._id,
    customerId: customer1._id,
    productId: products[3]._id, // Smart Watch
    quantity: 1,
    reason: 'Size/Compatibility Issue',
    customerComments: 'Strap size too small for wrist.',
    status: 'Approved',
    restockItem: true,
    requestedRefundAmount: 129.5,
    reviewedBy: admin._id,
    reviewedAt: makeDate(2026, 9, 25),
    createdAt: makeDate(2026, 9, 23),
    statusHistory: [
      { status: 'Pending', changedBy: customer1._id, note: 'Return submitted', changedAt: makeDate(2026, 9, 23) },
      { status: 'Approved', changedBy: admin._id, note: 'Approved and restocked. Ready for refund.', changedAt: makeDate(2026, 9, 25) }
    ]
  });

  const ret4 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0004',
    orderId: orders[3]._id,
    customerId: customer3._id,
    productId: products[1]._id, // Headphones (2nd return for Headphones!)
    quantity: 1,
    reason: 'Damaged in Shipping',
    customerComments: 'Outer box crushed and headband cracked.',
    status: 'Pending',
    restockItem: false,
    requestedRefundAmount: 149.99,
    createdAt: makeDate(2026, 10, 8),
    statusHistory: [
      { status: 'Pending', changedBy: customer3._id, note: 'Return submitted', changedAt: makeDate(2026, 10, 8) }
    ]
  });

  const ret5 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0005',
    orderId: orders[4]._id,
    customerId: customer2._id,
    productId: products[5]._id, // SSD
    quantity: 1,
    reason: 'Changed Mind',
    customerComments: 'No longer need external SSD.',
    status: 'Rejected',
    rejectionReason: 'Original packaging seal broken and past 14-day opened-media policy.',
    restockItem: false,
    requestedRefundAmount: 109.0,
    reviewedBy: admin._id,
    reviewedAt: makeDate(2026, 10, 19),
    createdAt: makeDate(2026, 10, 17),
    statusHistory: [
      { status: 'Pending', changedBy: customer2._id, note: 'Return submitted', changedAt: makeDate(2026, 10, 17) },
      { status: 'Rejected', changedBy: admin._id, note: 'Seal broken', changedAt: makeDate(2026, 10, 19) }
    ]
  });

  const ret6 = await ReturnRequest.create({
    returnNumber: 'RET-2026-0006',
    orderId: orders[5]._id,
    customerId: customer3._id,
    productId: products[6]._id, // Mic
    quantity: 1,
    reason: 'Not as Described',
    customerComments: 'Expected XLR port in addition to USB-C.',
    status: 'Pending',
    restockItem: true,
    requestedRefundAmount: 74.5,
    createdAt: makeDate(2026, 11, 2),
    statusHistory: [
      { status: 'Pending', changedBy: customer3._id, note: 'Return submitted', changedAt: makeDate(2026, 11, 2) }
    ]
  });

  // 5. Seed Refunds (for ret1 and ret2)
  const seededRefunds = await Refund.create([
    {
      refundNumber: 'RFD-2026-0001',
      returnRequestId: ret1._id,
      orderId: orders[0]._id,
      customerId: customer1._id,
      amount: 149.99,
      refundMethod: 'Original Payment Method',
      status: 'Completed',
      transactionReference: 'TXN-88102931',
      processedBy: admin._id,
      processedAt: makeDate(2026, 8, 19),
      notes: 'Full refund issued to Visa ending 4242.'
    },
    {
      refundNumber: 'RFD-2026-0002',
      returnRequestId: ret2._id,
      orderId: orders[1]._id,
      customerId: customer2._id,
      amount: 89.99,
      refundMethod: 'Store Credit',
      status: 'Completed',
      transactionReference: 'TXN-99204412',
      processedBy: admin._id,
      processedAt: makeDate(2026, 9, 11),
      notes: 'Credited to customer store wallet.'
    }
  ]);

  await RefundLog.create([
    {
      refundId: seededRefunds[0]._id,
      returnRequestId: ret1._id,
      orderId: orders[0]._id,
      customerId: customer1._id,
      performedBy: admin._id,
      action: 'REFUND_ISSUED',
      amount: 149.99,
      previousStatus: '',
      newStatus: 'Completed',
      refundMethod: 'Original Payment Method',
      message: `Refunded ${customer1.name} (${customer1.email}) $149.99 for RET-2026-0001 via Original Payment Method`,
      createdAt: makeDate(2026, 8, 19)
    },
    {
      refundId: seededRefunds[1]._id,
      returnRequestId: ret2._id,
      orderId: orders[1]._id,
      customerId: customer2._id,
      performedBy: admin._id,
      action: 'REFUND_ISSUED',
      amount: 89.99,
      previousStatus: '',
      newStatus: 'Completed',
      refundMethod: 'Store Credit',
      message: `Refunded ${customer2.name} (${customer2.email}) $89.99 for RET-2026-0002 via Store Credit`,
      createdAt: makeDate(2026, 9, 11)
    }
  ]);

  // Add restock inventory logs for ret2 and ret3
  await InventoryLog.create([
    {
      productId: products[0]._id,
      changeType: 'RETURN_RESTOCK',
      quantityChange: 1,
      previousStock: 24,
      newStock: 25,
      referenceType: 'ReturnRequest',
      referenceId: ret2._id,
      performedBy: admin._id,
      note: 'Restocked from approved return RET-2026-0002'
    },
    {
      productId: products[3]._id,
      changeType: 'RETURN_RESTOCK',
      quantityChange: 1,
      previousStock: 14,
      newStock: 15,
      referenceType: 'ReturnRequest',
      referenceId: ret3._id,
      performedBy: admin._id,
      note: 'Restocked from approved return RET-2026-0003'
    }
  ]);

  // Sample notifications for customers
  await Notification.create([
    {
      userId: customer1._id,
      title: 'Refund RFD-2026-0001 Completed',
      message: 'Your refund of $149.99 for RET-2026-0001 has been completed.',
      type: 'REFUND',
      relatedId: seededRefunds[0]._id,
      isRead: true
    },
    {
      userId: customer1._id,
      title: 'Return RET-2026-0003 Approved',
      message: 'Your return request for Fitness Smart Watch Pro has been approved and is ready for refund.',
      type: 'RETURN',
      relatedId: ret3._id,
      isRead: false
    },
    {
      userId: customer2._id,
      title: 'Order ORD-2026-0008 Pending',
      message: 'Your order ORD-2026-0008 ($90.00) has been placed and is awaiting admin confirmation.',
      type: 'ORDER',
      relatedId: orders[7]._id,
      isRead: false
    },
    {
      userId: customer3._id,
      title: 'Return RET-2026-0006 Submitted',
      message: 'Your return request for Studio Condenser USB Microphone is pending review.',
      type: 'RETURN',
      relatedId: ret6._id,
      isRead: false
    }
  ]);

  // 6. Apply database-level validators, indexes, and reporting views
  await applyValidators(db);
  await ensureAllIndexes(db);
  await createViews(db);

  console.log('Seed completed successfully:');
  console.log('  - Users: 4 (1 admin, 3 customers)');
  console.log('  - Products: 8');
  console.log('  - Orders: 8');
  console.log('  - ReturnRequests: 6 (Pending, Approved, Rejected, Refunded)');
  console.log('  - Refunds: 2');
  console.log('  - Validators, Indexes, and MongoDB Views applied.');

  await mongoose.disconnect();
};

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
