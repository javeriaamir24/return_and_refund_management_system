import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function RefundsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadRefunds = async () => {
    setLoading(true);
    try {
      const res = await api.getRefunds();
      setRefunds(res.refunds);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, []);

  const changeRefundStatus = async (refundId, status) => {
    setFeedback(null);
    try {
      await api.updateRefundStatus(refundId, { status });
      setFeedback({ type: 'success', text: `Refund status updated to ${status}.` });
      loadRefunds();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <Layout title={isAdmin ? 'Refunds Management' : 'My Refunds'}>
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Refund Records ({refunds.length})</div>
        </div>

        {loading ? (
          <div>Loading refunds...</div>
        ) : refunds.length === 0 ? (
          <div style={{ color: '#6b7280' }}>No refunds recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Refund #</th>
                  {isAdmin && <th>Customer</th>}
                  <th>Return / Order</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Transaction Ref</th>
                  <th>Processed At</th>
                  <th>Status</th>
                  {isAdmin && <th>Update Status</th>}
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r._id}>
                    <td className="mono">{r.refundNumber}</td>
                    {isAdmin && (
                      <td>
                        <strong>{r.customerId?.name}</strong>
                        <div style={{ fontSize: 11, color: '#6b7280' }}>{r.customerId?.email}</div>
                      </td>
                    )}
                    <td>
                      <div className="mono">{r.returnRequestId?.returnNumber}</div>
                      <div className="mono" style={{ color: '#6b7280' }}>
                        {r.orderId?.orderNumber}
                      </div>
                    </td>
                    <td>{r.refundMethod}</td>
                    <td>
                      <strong>${r.amount.toFixed(2)}</strong>
                    </td>
                    <td className="mono">{r.transactionReference || '-'}</td>
                    <td>{new Date(r.processedAt).toLocaleDateString()}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    {isAdmin && (
                      <td>
                        <select
                          className="form-control"
                          value={r.status}
                          onChange={(e) => changeRefundStatus(r._id, e.target.value)}
                        >
                          <option value="Initiated">Initiated</option>
                          <option value="Processing">Processing</option>
                          <option value="Completed">Completed</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </td>
                    )}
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
