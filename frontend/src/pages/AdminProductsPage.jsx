import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconBox, IconClose, IconPlus, IconSearch } from '../components/Icons';

const CATEGORIES = ['All', 'Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage'];

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const [newProduct, setNewProduct] = useState({
    sku: '',
    name: '',
    description: '',
    category: 'Electronics',
    price: '',
    stockQuantity: '',
    returnWindowDays: 30,
    brand: ''
  });

  const [stockEdit, setStockEdit] = useState({ id: null, name: '', value: '', note: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [prodRes, logRes] = await Promise.all([api.getProducts(), api.getInventoryLogs()]);
      setProducts(prodRes.products || []);
      setLogs(logRes.logs || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.createProduct({
        sku: newProduct.sku,
        name: newProduct.name,
        description: newProduct.description,
        category: newProduct.category,
        price: Number(newProduct.price),
        stockQuantity: Number(newProduct.stockQuantity),
        returnWindowDays: Number(newProduct.returnWindowDays),
        specs: { brand: newProduct.brand || 'Generic' }
      });
      setShowCreate(false);
      setNewProduct({
        sku: '',
        name: '',
        description: '',
        category: 'Electronics',
        price: '',
        stockQuantity: '',
        returnWindowDays: 30,
        brand: ''
      });
      setFeedback({ type: 'success', text: 'Product added to catalog successfully.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.adjustInventory(stockEdit.id, {
        newStockQuantity: Number(stockEdit.value),
        note: stockEdit.note
      });
      setStockEdit({ id: null, name: '', value: '', note: '' });
      setFeedback({ type: 'success', text: 'Inventory updated and audit log recorded.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      p.name?.toLowerCase().includes(term) ||
      p.sku?.toLowerCase().includes(term) ||
      p.specs?.brand?.toLowerCase().includes(term);
    return matchesCat && matchesSearch;
  });

  return (
    <Layout
      title="Products &amp; Inventory Management"
      subtitle="Manage catalog SKUs, adjust stock quantities, and inspect audit logs"
    >
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product name, or brand..."
            />
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            <IconPlus size={15} />
            Add Product
          </button>
        </div>

        <div className="filter-pills">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`pill-btn ${categoryFilter === c ? 'active' : ''}`}
              onClick={() => setCategoryFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Products Catalog ({filteredProducts.length})</div>
        </div>

        {loading ? (
          <LoadingState message="Loading catalog and audit logs..." />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={<IconBox size={24} />}
            title="No Products Found"
            description="Try adjusting your category filter or add a new product."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Name &amp; Brand</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Return Window</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => (
                  <tr key={p._id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{p.sku}</td>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        Brand: {p.specs?.brand || 'Generic'}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{p.category}</span>
                    </td>
                    <td>
                      <strong>${p.price.toFixed(2)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          p.stockQuantity === 0
                            ? 'badge-rejected'
                            : p.stockQuantity <= 5
                            ? 'badge-pending'
                            : 'badge-completed'
                        }`}
                      >
                        <span className="badge-dot" />
                        {p.stockQuantity}
                      </span>
                    </td>
                    <td>{p.returnWindowDays} days</td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setStockEdit({
                            id: p._id,
                            name: p.name,
                            value: String(p.stockQuantity),
                            note: ''
                          })
                        }
                      >
                        Adjust Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inventory Audit Logs */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Inventory Audit Logs</div>
            <div className="card-subtitle">
              History of stock additions, order deductions, and return restocks
            </div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Product</th>
                <th>Change Type</th>
                <th>Delta</th>
                <th>Prev &rarr; New</th>
                <th>Performed By</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <span className="mono">{l.productId?.sku}</span>{' '}
                    <strong>{l.productId?.name}</strong>
                  </td>
                  <td>
                    <span className="badge badge-neutral">{l.changeType}</span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        l.quantityChange >= 0 ? 'badge-completed' : 'badge-rejected'
                      }`}
                    >
                      {l.quantityChange >= 0 ? `+${l.quantityChange}` : l.quantityChange}
                    </span>
                  </td>
                  <td className="mono">
                    {l.previousStock} &rarr; {l.newStock}
                  </td>
                  <td>{l.performedBy?.name || 'System'}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{l.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Add New Product</h3>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Add a new SKU to the store catalog and set initial stock
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>
                <IconClose size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateProduct}>
              <div className="form-grid">
                <div className="form-group">
                  <label>SKU (Unique)</label>
                  <input
                    className="form-control"
                    value={newProduct.sku}
                    onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                    placeholder="e.g., ELC-201"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Product Name</label>
                  <input
                    className="form-control"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <select
                    className="form-control"
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-control"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Initial Stock</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={newProduct.stockQuantity}
                    onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Brand</label>
                  <input
                    className="form-control"
                    value={newProduct.brand}
                    onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  className="form-control"
                  value={newProduct.description}
                  onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {stockEdit.id && (
        <div
          className="modal-backdrop"
          onClick={() => setStockEdit({ id: null, name: '', value: '', note: '' })}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Adjust Product Inventory</h3>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {stockEdit.name}
                </div>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setStockEdit({ id: null, name: '', value: '', note: '' })}
              >
                <IconClose size={18} />
              </button>
            </div>
            <form onSubmit={handleAdjustStock}>
              <div className="form-group">
                <label>New Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={stockEdit.value}
                  onChange={(e) => setStockEdit({ ...stockEdit, value: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Audit Note</label>
                <input
                  className="form-control"
                  value={stockEdit.note}
                  onChange={(e) => setStockEdit({ ...stockEdit, note: e.target.value })}
                  placeholder="Reason for stock adjustment"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStockEdit({ id: null, name: '', value: '', note: '' })}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Inventory Change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
