import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import {
  IconBox,
  IconClose,
  IconEye,
  IconPlus,
  IconSearch,
  IconShoppingBag
} from '../components/Icons';

const CATEGORIES = ['All', 'Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage'];

export default function ProductsCatalogPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [message, setMessage] = useState(null);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await api.getProducts(query);
      setProducts(res.products || []);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadProducts();
  };

  const addToCart = (product) => {
    setMessage(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.product._id === product._id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) return prev;
        return prev.map((item) =>
          item.product._id === product._id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId, qty) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product._id !== productId));
    } else {
      setCart((prev) =>
        prev.map((i) =>
          i.product._id === productId
            ? { ...i, quantity: Math.min(qty, i.product.stockQuantity) }
            : i
        )
      );
    }
  };

  const placeOrder = async () => {
    if (cart.length === 0) return;
    setMessage(null);
    setPlacingOrder(true);
    try {
      const payload = {
        paymentMethod,
        items: cart.map((c) => ({ productId: c.product._id, quantity: c.quantity }))
      };
      const res = await api.createOrder(payload);
      setCart([]);
      setMessage({
        type: 'success',
        text: `Order ${res.order.orderNumber} placed successfully! (${res.transactionMeta?.mode || 'Recorded'})`
      });
      loadProducts();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPlacingOrder(false);
    }
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <Layout
      title="Products &amp; Place Order"
      subtitle="Browse live catalog items and place orders"
    >
      {message && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{message.text}</span>
          {message.type === 'success' && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/orders')}
            >
              View My Orders
            </button>
          )}
        </div>
      )}

      {/* Search & Category Filter Bar */}
      <div className="card">
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220 }}>
            <span className="input-icon-left">
              <IconSearch size={16} />
            </span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name, description, or SKU (e.g., AUD-102)..."
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search Catalog
          </button>
        </form>

        <div className="filter-pills">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`pill-btn ${category === c ? 'active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Active Order Cart */}
      {cart.length > 0 && (
        <div className="card card-highlight animate-fade-in">
          <div className="card-header">
            <div className="card-title">
              <IconShoppingBag size={18} />
              Order Cart ({cart.length} item{cart.length > 1 ? 's' : ''})
            </div>
            <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--text-primary)' }}>
              Total: ${cartTotal.toFixed(2)}
            </div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit Price</th>
                  <th>Quantity</th>
                  <th>Line Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cart.map((item) => (
                  <tr key={item.product._id}>
                    <td>
                      <strong>{item.product.name}</strong>
                      <div className="mono" style={{ color: 'var(--text-secondary)' }}>
                        {item.product.sku}
                      </div>
                    </td>
                    <td>${item.product.price.toFixed(2)}</td>
                    <td style={{ width: 110 }}>
                      <input
                        type="number"
                        className="form-control"
                        min={1}
                        max={item.product.stockQuantity}
                        value={item.quantity}
                        onChange={(e) => updateCartQty(item.product._id, Number(e.target.value))}
                      />
                    </td>
                    <td>
                      <strong>${(item.product.price * item.quantity).toFixed(2)}</strong>
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => updateCartQty(item.product._id, 0)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                Payment Method:
              </span>
              <select
                className="form-control"
                style={{ width: 200 }}
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash on Delivery">Cash on Delivery</option>
              </select>
            </div>
            <button className="btn btn-primary" onClick={placeOrder} disabled={placingOrder}>
              {placingOrder ? 'Placing Order...' : 'Confirm & Place Order'}
            </button>
          </div>
        </div>
      )}

      {/* Product Cards Grid */}
      {loading ? (
        <LoadingState message="Loading products from MongoDB..." />
      ) : products.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconBox size={24} />}
            title="No Products Found"
            description="Try adjusting your category filter or search query."
            action={
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setCategory('All');
                  setSearch('');
                }}
              >
                Reset Filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="products-grid">
          {products.map((p, idx) => {
            const outOfStock = p.stockQuantity === 0;
            const lowStock = p.stockQuantity > 0 && p.stockQuantity <= 5;
            return (
              <div
                key={p._id}
                className="product-card"
                style={{ animationDelay: `${Math.min(idx * 0.04, 0.3)}s` }}
              >
                <div>
                  <div className="product-card-top">
                    <span className="product-sku">{p.sku}</span>
                    <span
                      className={`badge ${
                        outOfStock
                          ? 'badge-rejected'
                          : lowStock
                          ? 'badge-pending'
                          : 'badge-completed'
                      }`}
                    >
                      <span className="badge-dot" />
                      {outOfStock
                        ? 'Out of Stock'
                        : lowStock
                        ? `Low Stock (${p.stockQuantity})`
                        : `${p.stockQuantity} in Stock`}
                    </span>
                  </div>

                  <div className="product-name">{p.name}</div>
                  <p className="product-desc">{p.description}</p>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                      fontSize: 12,
                      color: 'var(--text-secondary)'
                    }}
                  >
                    <span className="badge badge-neutral">{p.category}</span>
                    <span>
                      {p.isReturnable ? `${p.returnWindowDays}-day return` : 'Non-returnable'}
                    </span>
                  </div>

                  <div className="product-price-row">
                    <div className="product-price">${p.price.toFixed(2)}</div>
                    <div className="product-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedProduct(p)}
                        title="View product details"
                      >
                        <IconEye size={14} />
                        Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={outOfStock}
                        onClick={() => addToCart(p)}
                      >
                        <IconPlus size={14} />
                        {outOfStock ? 'Sold Out' : 'Add'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Details Modal */}
      {selectedProduct && (
        <div className="modal-backdrop" onClick={() => setSelectedProduct(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="product-sku">{selectedProduct.sku}</span>
                <h3 className="modal-title" style={{ marginTop: 8 }}>
                  {selectedProduct.name}
                </h3>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close product details"
              >
                <IconClose size={18} />
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
              {selectedProduct.description}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                marginBottom: 18
              }}
            >
              <div
                style={{
                  padding: 12,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Price</div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>${selectedProduct.price.toFixed(2)}</div>
              </div>

              <div
                style={{
                  padding: 12,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Availability</div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>
                  {selectedProduct.stockQuantity} unit(s) available
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Category</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{selectedProduct.category}</div>
              </div>

              <div
                style={{
                  padding: 12,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Return Policy</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {selectedProduct.isReturnable
                    ? `${selectedProduct.returnWindowDays} Days Returnable`
                    : 'Non-returnable'}
                </div>
              </div>
            </div>

            {selectedProduct.specs && Object.keys(selectedProduct.specs).length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Specifications
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {Object.entries(selectedProduct.specs).map(([k, v]) => (
                    <span key={k} className="badge badge-neutral">
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-secondary" onClick={() => setSelectedProduct(null)}>
                Close
              </button>
              <button
                className="btn btn-primary"
                disabled={selectedProduct.stockQuantity === 0}
                onClick={() => {
                  addToCart(selectedProduct);
                  setSelectedProduct(null);
                }}
              >
                <IconPlus size={15} />
                {selectedProduct.stockQuantity === 0 ? 'Out of Stock' : 'Add to Order'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
