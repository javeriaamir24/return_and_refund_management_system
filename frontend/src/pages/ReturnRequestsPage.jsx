import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import TrackingStepper from '../components/TrackingStepper';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { IconClose, IconEye, IconReturn, IconSearch } from '../components/Icons';

const RETURN_STATUSES = ['All', 'Pending', 'Approved', 'Rejected', 'Refunded'];

export default function ReturnRequestsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [returns, setReturns] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundMethod, setRefundMethod] = useState('Original Payment Method');

  const loadReturns = async () => {
    setLoading(true);
    try {
      const q = isAdmin && statusFilter !== 'All' ? `?status=${statusFilter}` : '';
      const res = await api.getReturnRequests(q);
      setReturns(res.returnRequests || []);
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
        text: `Return request ${ret.returnNumber} has been approved.`
      });
      setDetailTarget(null);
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
      setDetailTarget(null);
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
        text: `Refund ${res.refund.refundNumber} ($${res.refund.amount.toFixed(2)}) processed successfully.`
      });
      setRefundTarget(null);
      setDetailTarget(null);
      loadReturns();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const filteredReturns = returns.filter((ret) => {
    const matchesStatus = isAdmin || statusFilter === 'All' || ret.status === statusFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      ret.returnNumber?.toLowerCase().includes(term) ||
      ret.orderId?.orderNumber?.toLowerCase().includes(term) ||
      ret.productId?.name?.toLowerCase().includes(term) ||
      ret.customerId?.name?.toLowerCase().includes(term) ||
      ret.reason?.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <Layout
      title={isAdmin ? 'Return Requests Management' : 'My Return Requests'}
      subtitle={
        isAdmin
          ? 'Review customer return requests, restock inventory, and authorize refunds'
          : 'Track approval status and full timeline for your return requests'
      }
    >
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Status Filter Card */}
      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 440 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Return #, Order #, Product, or Reason..."
            />
          </div>
          <span className="badge badge-neutral">{filteredReturns.length} Request(s)</span>
        </div>

        <div className="filter-pills">
          {RETURN_STATUSES.map((st) => (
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

      {/* Main Content */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Return Requests ({filteredReturns.length})</div>
        </div>

        {loading ? (
          <LoadingState message="Loading return requests..." />
        ) : filteredReturns.length === 0 ? (
          <EmptyState
            icon={<IconReturn size={24} />}
            title="No Return Requests Found"
            description="No return requests match the selected filter or search criteria."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Return #</th>
                  {isAdmin && <th>Customer</th>}
                  <th>Order &amp; Product</th>
                  <th>Reason</th>
                  <th>Refund Amount</th>
                  <th>Status &amp; Progress</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReturns.map((ret) => (
                  <tr key={ret._id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{ret.returnNumber}</td>
                    {isAdmin && (
                      <td>
                        <strong>{ret.customerId?.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {ret.customerId?.email}
                        </div>
                      </td>
                    )}
                    <td>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {ret.orderId?.orderNumber}
                      </div>
                      <strong>{ret.productId?.name}</strong> &times; {ret.quantity}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ret.reason}</div>
                      {ret.customerComments && (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 240 }}>
                          {ret.customerComments}
                        </div>
                      )}
                      {ret.rejectionReason && (
                        <div style={{ fontSize: 12, color: 'var(--burgundy)', marginTop: 4, fontWeight: 600 }}>
                          Rejected: {ret.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong style={{ fontSize: 14 }}>${ret.requestedRefundAmount.toFixed(2)}</strong>
                    </td>
                    <td style={{ minWidth: 210 }}>
                      <div style={{ marginBottom: 8 }}>
                        <StatusBadge status={ret.status} />
                      </div>
                      <TrackingStepper type="return" status={ret.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => setDetailTarget(ret)}
                        >
                          <IconEye size={14} />
                          Details
                        </button>

                        {isAdmin && ret.status === 'Pending' && (
                          <>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleApprove(ret, true)}
                            >
                              Approve &amp; Restock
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
                          </>
                        )}

                        {isAdmin && ret.status === 'Approved' && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setRefundTarget(ret)}
                          >
                            Process Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Return Request Details Modal */}
      {detailTarget && (
        <div className="modal-backdrop" onClick={() => setDetailTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h3 className="modal-title mono">{detailTarget.returnNumber}</h3>
                  <StatusBadge status={detailTarget.status} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Order {detailTarget.orderId?.orderNumber}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setDetailTarget(null)}>
                <IconClose size={18} />
              </button>
            </div>

            <div style={{ marginBottom: 18 }}>
              <TrackingStepper type="return" status={detailTarget.status} />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                marginBottom: 16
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
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Product</div>
                <div style={{ fontWeight: 600 }}>
                  {detailTarget.productId?.name} (&times;{detailTarget.quantity})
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
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Requested Refund</div>
                <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--accent-crimson)' }}>
                  ${detailTarget.requestedRefundAmount.toFixed(2)}
                </div>
              </div>

              {isAdmin && (
                <div
                  style={{
                    padding: 12,
                    backgroundColor: 'var(--bg-surface)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    gridColumn: '1 / -1'
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Customer</div>
                  <div style={{ fontWeight: 600 }}>
                    {detailTarget.customerId?.name} ({detailTarget.customerId?.email})
                  </div>
                </div>
              )}
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Reason &amp; Customer Notes
              </div>
              <div style={{ fontWeight: 600 }}>{detailTarget.reason}</div>
              {detailTarget.customerComments && (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {detailTarget.customerComments}
                </p>
              )}
              {detailTarget.rejectionReason && (
                <div className="alert alert-error" style={{ marginTop: 10, marginBottom: 0 }}>
                  Rejection Reason: {detailTarget.rejectionReason}
                </div>
              )}
            </div>

            {detailTarget.evidence?.dataUrl && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Uploaded Return Evidence ({detailTarget.evidence.fileName || 'Attachment'})
                </div>
                <div
                  style={{
                    padding: 10,
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  <img
                    src={detailTarget.evidence.dataUrl}
                    alt={detailTarget.evidence.fileName || 'Return evidence'}
                    style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 'var(--radius-sm)', display: 'block' }}
                  />
                </div>
              </div>
            )}

            {detailTarget.statusHistory?.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Status History Timeline
                </div>
                <div className="timeline">
                  {detailTarget.statusHistory.map((h, i) => (
                    <div className="timeline-item" key={i}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {h.status}{' '}
                        <span style={{ fontWeight: 400, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          &bull; {new Date(h.changedAt).toLocaleString()}
                        </span>
                      </div>
                      {h.note && (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{h.note}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => setDetailTarget(null)}>
                Close
              </button>
              {isAdmin && detailTarget.status === 'Pending' && (
                <>
                  <button
                    className="btn btn-danger"
                    onClick={() => {
                      setRejectTarget(detailTarget);
                      setRejectionReason('');
                    }}
                  >
                    Reject
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => handleApprove(detailTarget, true)}
                  >
                    Approve &amp; Restock
                  </button>
                </>
              )}
              {isAdmin && detailTarget.status === 'Approved' && (
                <button
                  className="btn btn-primary"
                  onClick={() => setRefundTarget(detailTarget)}
                >
                  Process Refund
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {isAdmin && rejectTarget && (
        <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Reject Return {rejectTarget.returnNumber}</h3>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Provide a clear reason for rejecting this return request.
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setRejectTarget(null)}>
                <IconClose size={18} />
              </button>
            </div>
            <form onSubmit={submitReject}>
              <div className="form-group">
                <label>Rejection Reason (Required)</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why the return request is rejected..."
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setRejectTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger">
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Process Refund Modal */}
      {isAdmin && refundTarget && (
        <div className="modal-backdrop" onClick={() => setRefundTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Process Refund</h3>
                <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {refundTarget.returnNumber} &bull; Amount: $
                  {refundTarget.requestedRefundAmount.toFixed(2)}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setRefundTarget(null)}>
                <IconClose size={18} />
              </button>
            </div>
            <form onSubmit={submitRefund}>
              <div className="form-group">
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
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setRefundTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm &amp; Issue Refund
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
