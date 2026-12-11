import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconSearch, IconShoppingBag } from '../components/Icons';

const ORDER_STATUSES = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Return Requested',
  'Partially Returned',
  'Returned',
  'Cancelled'
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const q = statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await api.getOrders(q);
      setOrders(res.orders || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  const handleStatusChange = async (orderId, newStatus) => {
    setFeedback(null);
    try {
      await api.updateOrderStatus(orderId, newStatus);
      setFeedback({ type: 'success', text: `Order status updated to ${newStatus}.` });
      loadOrders();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filteredOrders = orders.filter((o) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      o.orderNumber?.toLowerCase().includes(term) ||
      o.customerId?.name?.toLowerCase().includes(term) ||
      o.customerId?.email?.toLowerCase().includes(term)
    );
  });

  return (
    <Layout title="All Orders" subtitle="Monitor customer orders and manage fulfillment statuses">
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order # or customer name/email..."
            />
          </div>
          <span className="badge badge-neutral">{filteredOrders.length} Order(s)</span>
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`pill-btn ${statusFilter === 'All' ? 'active' : ''}`}
            onClick={() => setStatusFilter('All')}
          >
            All
          </button>
          {ORDER_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`pill-btn ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Orders ({filteredOrders.length})</div>
        </div>

        {loading ? (
          <LoadingState message="Loading orders..." />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon={<IconShoppingBag size={24} />}
            title="No Orders Found"
            description="Try selecting a different status filter or clearing the search."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Update Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o._id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{o.orderNumber}</td>
                    <td>
                      <strong>{o.customerId?.name}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {o.customerId?.email}
                      </div>
                    </td>
                    <td>
                      {o.items.map((item, idx) => (
                        <div key={idx} style={{ fontSize: 12.5 }}>
                          {item.productName} &times; {item.quantity}{' '}
                          <span style={{ color: 'var(--text-secondary)' }}>
                            (${item.lineTotal.toFixed(2)})
                          </span>
                        </div>
                      ))}
                    </td>
                    <td>
                      <strong style={{ fontSize: 14 }}>${o.totalAmount.toFixed(2)}</strong>
                    </td>
                    <td>{new Date(o.orderDate).toLocaleDateString()}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <select
                        className="form-control"
                        style={{ minWidth: 165 }}
                        value={o.status}
                        onChange={(e) => handleStatusChange(o._id, e.target.value)}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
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
