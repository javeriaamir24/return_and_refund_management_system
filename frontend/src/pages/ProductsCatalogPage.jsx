import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { api } from '../services/api';

const CATEGORIES = ['All', 'Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage'];

export default function ProductsCatalogPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await api.getProducts(query);
      setProducts(res.products);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [category]);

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
    try {
      const payload = {
        paymentMethod,
        items: cart.map((c) => ({ productId: c.product._id, quantity: c.quantity }))
      };
      const res = await api.createOrder(payload);
      setCart([]);
      setMessage({
        type: 'success',
        text: `Order ${res.order.orderNumber} placed! Mode: ${res.transactionMeta?.mode}`
      });
      loadProducts();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <Layout title="Products & Place Order">
      {message && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {message.text}{' '}
          {message.type === 'success' && (
            <button
              className="btn btn-secondary btn-sm"
              style={{ marginLeft: 10 }}
              onClick={() => navigate('/orders')}
            >
              View My Orders
            </button>
          )}
        </div>
      )}

      <div className="card">
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Filter by Category (Indexed Query)</label>
            <select
              className="form-control"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Search Name or SKU</label>
            <input
              className="form-control"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., Headphones or AUD-102"
            />
          </div>
          <div>
            <button className="btn btn-primary" onClick={loadProducts}>
              Search Catalog
            </button>
          </div>
        </div>
      </div>

      {cart.length > 0 && (
        <div className="card" style={{ borderColor: '#111827' }}>
          <div className="card-header">
            <div className="card-title">Order Cart ({cart.length} item types)</div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Total: ${cartTotal.toFixed(2)}</div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 12 }}>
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
                      <div className="mono" style={{ color: '#6b7280' }}>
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
                    <td>${(item.product.price * item.quantity).toFixed(2)}</td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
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

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="form-control"
              style={{ maxWidth: 220 }}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Card">Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash on Delivery">Cash on Delivery</option>
            </select>
            <button className="btn btn-primary" onClick={placeOrder}>
              Confirm & Place Order (Deducts Stock)
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Available Products ({products.length})</div>
        </div>

        {loading ? (
          <div>Loading products from MongoDB...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Return Window</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td className="mono">{p.sku}</td>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>{p.description}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{p.category}</span>
                    </td>
                    <td>${p.price.toFixed(2)}</td>
                    <td>{p.stockQuantity}</td>
                    <td>{p.isReturnable ? `${p.returnWindowDays} days` : 'Non-returnable'}</td>
                    <td>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={p.stockQuantity === 0}
                        onClick={() => addToCart(p)}
                      >
                        {p.stockQuantity === 0 ? 'Out of Stock' : 'Add to Order'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
