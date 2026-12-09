import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';

const ORDER_STATUSES = [
  'Placed',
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
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const q = statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await api.getOrders(q);
      setOrders(res.orders);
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

  return (
    <Layout title="All Orders">
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Orders ({orders.length})</div>
          <select
            className="form-control"
            style={{ maxWidth: 210 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Order Statuses</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div>Loading orders...</div>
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
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td className="mono">{o.orderNumber}</td>
                    <td>
                      <strong>{o.customerId?.name}</strong>
                      <div style={{ fontSize: 11, color: '#6b7280' }}>{o.customerId?.email}</div>
                    </td>
                    <td>
                      {o.items.map((item, idx) => (
                        <div key={idx} style={{ fontSize: 12 }}>
                          {item.productName} &times; {item.quantity} (${item.lineTotal.toFixed(2)})
                        </div>
                      ))}
                    </td>
                    <td>
                      <strong>${o.totalAmount.toFixed(2)}</strong>
                    </td>
                    <td>{new Date(o.orderDate).toLocaleDateString()}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <select
                        className="form-control"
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
