import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { api } from '../services/api';

const CATEGORIES = ['Electronics', 'Audio', 'Accessories', 'Wearables', 'Home & Office', 'Storage'];

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [logs, setLogs] = useState([]);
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

  const [stockEdit, setStockEdit] = useState({ id: null, value: '', note: '' });

  const loadData = async () => {
    try {
      const [prodRes, logRes] = await Promise.all([api.getProducts(), api.getInventoryLogs()]);
      setProducts(prodRes.products);
      setLogs(logRes.logs);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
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
      setFeedback({ type: 'success', text: 'Product created and INITIAL_STOCK logged.' });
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
      setStockEdit({ id: null, value: '', note: '' });
      setFeedback({ type: 'success', text: 'Inventory updated and audit log recorded.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <Layout title="Products & Inventory Management">
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {showCreate && (
        <div className="card" style={{ borderColor: '#111827' }}>
          <div className="card-header">
            <div className="card-title">Add New Product</div>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowCreate(false)}>
              Close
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
                  {CATEGORIES.map((c) => (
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
            <button type="submit" className="btn btn-primary">
              Save Product
            </button>
          </form>
        </div>
      )}

      {stockEdit.id && (
        <div className="card" style={{ borderColor: '#111827' }}>
          <div className="card-header">
            <div className="card-title">Adjust Product Inventory</div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setStockEdit({ id: null, value: '', note: '' })}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={handleAdjustStock} className="form-grid" style={{ alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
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
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Audit Note</label>
              <input
                className="form-control"
                value={stockEdit.note}
                onChange={(e) => setStockEdit({ ...stockEdit, note: e.target.value })}
                placeholder="Reason for stock adjustment"
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary">
                Save Inventory Change
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Products Catalog ({products.length})</div>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(!showCreate)}>
            + Add Product
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name & Brand</th>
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
                    <div style={{ fontSize: 11, color: '#6b7280' }}>
                      Brand: {p.specs?.brand || 'Generic'}
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td>${p.price.toFixed(2)}</td>
                  <td>
                    <strong>{p.stockQuantity}</strong>
                  </td>
                  <td>{p.returnWindowDays} days</td>
                  <td>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        setStockEdit({ id: p._id, value: String(p.stockQuantity), note: '' })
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
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Inventory Audit Logs (`inventoryLogs` collection)</div>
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
                  <td>{new Date(l.createdAt).toLocaleString()}</td>
                  <td>
                    <span className="mono">{l.productId?.sku}</span> {l.productId?.name}
                  </td>
                  <td>
                    <span className="badge badge-neutral">{l.changeType}</span>
                  </td>
                  <td className="mono">
                    {l.quantityChange >= 0 ? `+${l.quantityChange}` : l.quantityChange}
                  </td>
                  <td className="mono">
                    {l.previousStock} &rarr; {l.newStock}
                  </td>
                  <td>{l.performedBy?.name || 'System'}</td>
                  <td>{l.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
