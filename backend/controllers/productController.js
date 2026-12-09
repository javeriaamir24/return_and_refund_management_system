const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const { runWithAcidTransaction } = require('../services/transactionService');

/**
 * GET /api/products
 * Supports optional ?category=...&search=... filtering.
 */
const getProducts = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { description: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, products });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/products/:id
 */
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    res.json({ success: true, product });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/products (Admin)
 * Creates a product and records an INITIAL_STOCK inventory log inside a transaction.
 */
const createProduct = async (req, res, next) => {
  try {
    const { sku, name, description, category, price, stockQuantity, returnWindowDays, isReturnable, specs } =
      req.body;

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Create Product & Initial Stock Log',
      async (session, steps) => {
        const opts = session ? { session } : {};
        const [product] = await Product.create(
          [
            {
              sku,
              name,
              description,
              category,
              price: Number(price),
              stockQuantity: Number(stockQuantity),
              returnWindowDays: returnWindowDays !== undefined ? Number(returnWindowDays) : 30,
              isReturnable: isReturnable !== undefined ? Boolean(isReturnable) : true,
              specs: specs || {}
            }
          ],
          opts
        );

        steps.push({
          step: 'PRODUCT_INSERTED',
          detail: `Inserted product ${product.sku} (${product.name}) with stock ${product.stockQuantity}.`,
          timestamp: new Date().toISOString()
        });

        await InventoryLog.create(
          [
            {
              productId: product._id,
              changeType: 'INITIAL_STOCK',
              quantityChange: product.stockQuantity,
              previousStock: 0,
              newStock: product.stockQuantity,
              referenceType: 'Manual',
              performedBy: req.user._id,
              note: `Initial stock added for ${product.sku}`
            }
          ],
          opts
        );

        steps.push({
          step: 'INVENTORY_LOG_INSERTED',
          detail: `Recorded INITIAL_STOCK audit entry in inventoryLogs.`,
          timestamp: new Date().toISOString()
        });

        return product;
      }
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product: result,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/products/:id (Admin)
 */
const updateProduct = async (req, res, next) => {
  try {
    const { name, description, category, price, returnWindowDays, isReturnable, specs } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (category !== undefined) product.category = category;
    if (price !== undefined) product.price = Number(price);
    if (returnWindowDays !== undefined) product.returnWindowDays = Number(returnWindowDays);
    if (isReturnable !== undefined) product.isReturnable = Boolean(isReturnable);
    if (specs !== undefined) product.specs = { ...product.specs.toObject(), ...specs };

    await product.save();
    res.json({ success: true, message: 'Product updated.', product });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/products/:id/inventory (Admin)
 * Updates stock quantity and writes an ADMIN_ADJUSTMENT log inside an ACID transaction.
 */
const adjustInventory = async (req, res, next) => {
  try {
    const { newStockQuantity, note } = req.body;
    const targetStock = Number(newStockQuantity);

    if (!Number.isInteger(targetStock) || targetStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'newStockQuantity must be a non-negative integer.'
      });
    }

    const { result, transactionMeta } = await runWithAcidTransaction(
      'Adjust Product Inventory',
      async (session, steps) => {
        const opts = session ? { session } : {};
        const product = await Product.findById(req.params.id, null, opts);
        if (!product) {
          const err = new Error('Product not found.');
          err.statusCode = 404;
          throw err;
        }

        const previousStock = product.stockQuantity;
        const quantityChange = targetStock - previousStock;

        product.stockQuantity = targetStock;
        await product.save(opts);

        steps.push({
          step: 'PRODUCT_STOCK_UPDATED',
          detail: `Updated ${product.sku} stock from ${previousStock} to ${targetStock}.`,
          timestamp: new Date().toISOString()
        });

        const [log] = await InventoryLog.create(
          [
            {
              productId: product._id,
              changeType: 'ADMIN_ADJUSTMENT',
              quantityChange,
              previousStock,
              newStock: targetStock,
              referenceType: 'Manual',
              performedBy: req.user._id,
              note: note || `Admin adjusted stock from ${previousStock} to ${targetStock}`
            }
          ],
          opts
        );

        steps.push({
          step: 'INVENTORY_LOG_CREATED',
          detail: `Logged ADMIN_ADJUSTMENT (${quantityChange >= 0 ? '+' : ''}${quantityChange}).`,
          timestamp: new Date().toISOString()
        });

        return { product, log };
      }
    );

    res.json({
      success: true,
      message: 'Inventory updated successfully.',
      product: result.product,
      inventoryLog: result.log,
      transactionMeta
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/products/inventory/logs (Admin)
 */
const getInventoryLogs = async (req, res, next) => {
  try {
    const logs = await InventoryLog.find()
      .populate('productId', 'name sku category stockQuantity')
      .populate('performedBy', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  adjustInventory,
  getInventoryLogs
};
