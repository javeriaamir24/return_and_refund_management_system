import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function ReturnRequestsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [returns, setReturns] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundMethod, setRefundMethod] = useState('Original Payment Method');

  const loadReturns = async () => {
    setLoading(true);
    try {
      const q = isAdmin && statusFilter !== 'All' ? `?status=${statusFilter}` : '';
      const res = await api.getReturnRequests(q);
      setReturns(res.returnRequests);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReturns();
  }, [statusFilter]);

  const handleApprove = async (ret, restockItem) => {
    setFeedback(null);
    try {
      const res = await api.approveReturn(ret._id, {
        restockItem,
        note: restockItem ? 'Approved & inventory restocked' : 'Approved without restocking'
      });
      setFeedback({
        type: 'success',
        text: `Approved ${ret.returnNumber}. Transaction mode: ${res.transactionMeta?.mode}`
      });
      loadReturns();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const submitReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setFeedback(null);
    try {
      await api.rejectReturn(rejectTarget._id, { rejectionReason });
      setFeedback({
        type: 'success',
        text: `Rejected ${rejectTarget.returnNumber} with reason.`
      });
      setRejectTarget(null);
      setRejectionReason('');
      loadReturns();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setFeedback(null);
    try {
      const res = await api.processRefund({
        returnRequestId: refundTarget._id,
        refundMethod,
        status: 'Completed'
      });
      setFeedback({
        type: 'success',
        text: `Refund ${res.refund.refundNumber} ($${res.refund.amount.toFixed(
          2
        )}) processed! Mode: ${res.transactionMeta?.mode}`
      });
      setRefundTarget(null);
      loadReturns();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <Layout title={isAdmin ? 'Return Requests Management' : 'My Return Requests'}>
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {isAdmin && rejectTarget && (
        <div className="card" style={{ borderColor: '#991b1b' }}>
          <div className="card-header">
            <div className="card-title">Reject Return {rejectTarget.returnNumber}</div>
            <button className="btn btn-secondary btn-sm" onClick={() => setRejectTarget(null)}>
              Cancel
            </button>
          </div>
          <form onSubmit={submitReject}>
            <div className="form-group">
              <label>Rejection Reason (Required)</label>
              <textarea
                className="form-control"
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why the return request is rejected..."
                required
              />
            </div>
            <button type="submit" className="btn btn-danger">
              Confirm Rejection
            </button>
          </form>
        </div>
      )}

      {isAdmin && refundTarget && (
        <div className="card" style={{ borderColor: '#111827' }}>
          <div className="card-header">
            <div className="card-title">
              Process Refund for {refundTarget.returnNumber} ($
              {refundTarget.requestedRefundAmount.toFixed(2)})
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setRefundTarget(null)}>
              Cancel
            </button>
          </div>
          <form onSubmit={submitRefund}>
            <div className="form-group" style={{ maxWidth: 320 }}>
              <label>Refund Method</label>
              <select
                className="form-control"
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
              >
                <option value="Original Payment Method">Original Payment Method</option>
                <option value="Store Credit">Store Credit</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary">
              Execute Refund (ACID Transaction)
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Return Requests ({returns.length})</div>
          {isAdmin && (
            <select
              className="form-control"
              style={{ maxWidth: 190 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Refunded">Refunded</option>
            </select>
          )}
        </div>

        {loading ? (
          <div>Loading return requests...</div>
        ) : returns.length === 0 ? (
          <div style={{ color: '#6b7280' }}>No return requests found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Return #</th>
                  {isAdmin && <th>Customer</th>}
                  <th>Order & Product</th>
                  <th>Reason & Notes</th>
                  <th>Refund Amount</th>
                  <th>Status & History</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {returns.map((ret) => (
                  <tr key={ret._id}>
                    <td className="mono">{ret.returnNumber}</td>
                    {isAdmin && (
                      <td>
                        <strong>{ret.customerId?.name}</strong>
                        <div style={{ fontSize: 11, color: '#6b7280' }}>{ret.customerId?.email}</div>
                      </td>
                    )}
                    <td>
                      <div className="mono">{ret.orderId?.orderNumber}</div>
                      <strong>{ret.productId?.name}</strong> &times; {ret.quantity}
                    </td>
                    <td>
                      <div>
                        <strong>{ret.reason}</strong>
                      </div>
                      {ret.customerComments && (
                        <div style={{ fontSize: 12, color: '#4b5563' }}>{ret.customerComments}</div>
                      )}
                      {ret.rejectionReason && (
                        <div style={{ fontSize: 12, color: '#991b1b', marginTop: 4 }}>
                          Rejection Reason: {ret.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>${ret.requestedRefundAmount.toFixed(2)}</strong>
                    </td>
                    <td>
                      <StatusBadge status={ret.status} />
                      <div style={{ marginTop: 6, fontSize: 11, color: '#6b7280' }}>
                        {ret.statusHistory?.map((h, i) => (
                          <div key={i}>
                            {h.status}: {new Date(h.changedAt).toLocaleDateString()}
                          </div>
                        ))}
                      </div>
                    </td>
                    {isAdmin && (
                      <td>
                        {ret.status === 'Pending' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleApprove(ret, true)}
                            >
                              Approve & Restock
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleApprove(ret, false)}
                            >
                              Approve (No Restock)
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => {
                                setRejectTarget(ret);
                                setRejectionReason('');
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {ret.status === 'Approved' && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setRefundTarget(ret)}
                          >
                            Process Refund
                          </button>
                        )}
                        {['Rejected', 'Refunded'].includes(ret.status) && (
                          <span style={{ fontSize: 12, color: '#6b7280' }}>Completed</span>
                        )}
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
