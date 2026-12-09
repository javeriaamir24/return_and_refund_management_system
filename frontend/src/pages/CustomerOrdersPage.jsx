import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { api } from '../services/api';

const RETURN_REASONS = [
  'Defective Product',
  'Wrong Item Received',
  'Damaged in Shipping',
  'Not as Described',
  'Size/Compatibility Issue',
  'Changed Mind'
];

export default function CustomerOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedReturnTarget, setSelectedReturnTarget] = useState(null);
  const [returnForm, setReturnForm] = useState({
    quantity: 1,
    reason: RETURN_REASONS[0],
    customerComments: ''
  });
  const [feedback, setFeedback] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getOrders();
      setOrders(res.orders);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const openReturnForm = (order, item) => {
    setFeedback(null);
    setSelectedReturnTarget({ order, item });
    setReturnForm({
      quantity: 1,
      reason: RETURN_REASONS[0],
      customerComments: ''
    });
  };

  const submitReturnRequest = async (e) => {
    e.preventDefault();
    if (!selectedReturnTarget) return;
    setFeedback(null);

    try {
      const res = await api.createReturnRequest({
        orderId: selectedReturnTarget.order._id,
        productId: selectedReturnTarget.item.productId,
        quantity: Number(returnForm.quantity),
        reason: returnForm.reason,
        customerComments: returnForm.customerComments
      });

      setSelectedReturnTarget(null);
      setFeedback({
        type: 'success',
        text: `Return request ${res.returnRequest.returnNumber} submitted successfully!`
      });
      loadOrders();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <Layout title="My Orders">
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}{' '}
          {feedback.type === 'success' && (
            <button
              className="btn btn-secondary btn-sm"
              style={{ marginLeft: 10 }}
              onClick={() => navigate('/returns')}
            >
              Track Return Request
            </button>
          )}
        </div>
      )}

      {selectedReturnTarget && (
        <div className="card" style={{ borderColor: '#111827' }}>
          <div className="card-header">
            <div className="card-title">
              Submit Return Request &bull; {selectedReturnTarget.order.orderNumber}
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedReturnTarget(null)}
            >
              Cancel
            </button>
          </div>

          <p style={{ fontSize: 13, marginBottom: 12 }}>
            Product: <strong>{selectedReturnTarget.item.productName}</strong> (Purchased Qty:{' '}
            {selectedReturnTarget.item.quantity}, Unit Price: $
            {selectedReturnTarget.item.unitPrice.toFixed(2)})
          </p>

          <form onSubmit={submitReturnRequest}>
            <div className="form-grid">
              <div className="form-group">
                <label>Return Quantity</label>
                <input
                  type="number"
                  className="form-control"
                  min={1}
                  max={selectedReturnTarget.item.quantity}
                  value={returnForm.quantity}
                  onChange={(e) => setReturnForm({ ...returnForm, quantity: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Reason for Return</label>
                <select
                  className="form-control"
                  value={returnForm.reason}
                  onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Additional Comments</label>
              <textarea
                className="form-control"
                rows={2}
                value={returnForm.customerComments}
                onChange={(e) => setReturnForm({ ...returnForm, customerComments: e.target.value })}
                placeholder="Describe the issue briefly..."
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Submit Return Request
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Order History ({orders.length})</div>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/products')}>
            + New Order
          </button>
        </div>

        {loading ? (
          <div>Loading your orders...</div>
        ) : orders.length === 0 ? (
          <div style={{ color: '#6b7280' }}>You have not placed any orders yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Items Purchased (Embedded Docs)</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const canReturn = ['Delivered', 'Return Requested', 'Partially Returned'].includes(
                    order.status
                  );
                  return (
                    <tr key={order._id}>
                      <td className="mono">{order.orderNumber}</td>
                      <td>{new Date(order.orderDate).toLocaleDateString()}</td>
                      <td>
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 10,
                              padding: '4px 0',
                              borderBottom:
                                idx < order.items.length - 1 ? '1px dashed #e5e7eb' : 'none'
                            }}
                          >
                            <span>
                              <strong>{item.productName}</strong> &times; {item.quantity} ($
                              {item.unitPrice.toFixed(2)})
                            </span>
                            {canReturn && (
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => openReturnForm(order, item)}
                              >
                                Request Return
                              </button>
                            )}
                          </div>
                        ))}
                      </td>
                      <td>
                        <strong>${order.totalAmount.toFixed(2)}</strong>
                      </td>
                      <td>{order.paymentMethod}</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
