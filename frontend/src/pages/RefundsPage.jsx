import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import TrackingStepper from '../components/TrackingStepper';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { IconCheck, IconClock, IconRefund, IconSearch } from '../components/Icons';

const REFUND_STATUSES = ['All', 'Initiated', 'Processing', 'Completed', 'Failed'];

export default function RefundsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [refunds, setRefunds] = useState([]);
  const [refundLogs, setRefundLogs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadRefunds = async () => {
    setLoading(true);
    try {
      const q = isAdmin && statusFilter !== 'All' ? `?status=${statusFilter}` : '';
      if (isAdmin) {
        const [res, logsRes] = await Promise.all([api.getRefunds(q), api.getRefundLogs()]);
        setRefunds(res.refunds || []);
        setRefundLogs(logsRes.logs || []);
      } else {
        const res = await api.getRefunds(q);
        setRefunds(res.refunds || []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, [statusFilter]);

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

  const filteredRefunds = refunds.filter((r) => {
    const matchesStatus = isAdmin || statusFilter === 'All' || r.status === statusFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      r.refundNumber?.toLowerCase().includes(term) ||
      r.returnRequestId?.returnNumber?.toLowerCase().includes(term) ||
      r.orderId?.orderNumber?.toLowerCase().includes(term) ||
      r.customerId?.name?.toLowerCase().includes(term) ||
      r.transactionReference?.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  const completedTotal = refunds
    .filter((r) => r.status === 'Completed')
    .reduce((sum, r) => sum + (r.amount || 0), 0);
  const inProgressCount = refunds.filter((r) => ['Initiated', 'Processing'].includes(r.status)).length;
  const completedCount = refunds.filter((r) => r.status === 'Completed').length;

  return (
    <Layout
      title={isAdmin ? 'Refunds Management' : 'Refund Tracking'}
      subtitle={
        isAdmin
          ? 'Monitor refund payouts, transaction references, and update statuses'
          : 'Track your refund payout status and transaction references'
      }
    >
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card stagger-1">
          <div className="kpi-top">
            <span className="kpi-label">Total Refunds</span>
            <span className="kpi-icon"><IconRefund size={17} /></span>
          </div>
          <div className="kpi-value">{refunds.length}</div>
          <div className="kpi-sub">Total refund records</div>
        </div>

        <div className="kpi-card stagger-2">
          <div className="kpi-top">
            <span className="kpi-label">Completed Payouts</span>
            <span className="kpi-icon"><IconCheck size={17} /></span>
          </div>
          <div className="kpi-value">${completedTotal.toFixed(2)}</div>
          <div className="kpi-sub">{completedCount} completed refund(s)</div>
        </div>

        <div className="kpi-card stagger-3">
          <div className="kpi-top">
            <span className="kpi-label">In Progress</span>
            <span className="kpi-icon"><IconClock size={17} /></span>
          </div>
          <div className="kpi-value">{inProgressCount}</div>
          <div className="kpi-sub">Initiated or processing</div>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 440 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Refund #, Return #, Order #, or TXN Ref..."
            />
          </div>
          <span className="badge badge-neutral">{filteredRefunds.length} Record(s)</span>
        </div>

        <div className="filter-pills">
          {REFUND_STATUSES.map((st) => (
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
          <div className="card-title">Refund Records ({filteredRefunds.length})</div>
        </div>

        {loading ? (
          <LoadingState message="Loading refund records..." />
        ) : filteredRefunds.length === 0 ? (
          <EmptyState
            icon={<IconRefund size={24} />}
            title="No Refunds Found"
            description="Refund records will appear here once approved return requests are processed."
          />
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
                  <th>Tracking &amp; Status</th>
                  {isAdmin && <th>Update Status</th>}
                </tr>
              </thead>
              <tbody>
                {filteredRefunds.map((r) => (
                  <tr key={r._id}>
                    <td className="mono" style={{ fontWeight: 600 }}>{r.refundNumber}</td>
                    {isAdmin && (
                      <td>
                        <strong>{r.customerId?.name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {r.customerId?.email}
                        </div>
                      </td>
                    )}
                    <td>
                      <div className="mono">{r.returnRequestId?.returnNumber}</div>
                      <div className="mono" style={{ color: 'var(--text-secondary)', fontSize: 11.5 }}>
                        {r.orderId?.orderNumber}
                      </div>
                    </td>
                    <td>{r.refundMethod}</td>
                    <td>
                      <strong style={{ fontSize: 14 }}>${r.amount.toFixed(2)}</strong>
                    </td>
                    <td className="mono">{r.transactionReference || '-'}</td>
                    <td>{new Date(r.processedAt).toLocaleDateString()}</td>
                    <td style={{ minWidth: 210 }}>
                      <div style={{ marginBottom: 8 }}>
                        <StatusBadge status={r.status} />
                      </div>
                      <TrackingStepper type="refund" status={r.status} />
                    </td>
                    {isAdmin && (
                      <td>
                        <select
                          className="form-control"
                          style={{ minWidth: 135 }}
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

      {isAdmin && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Refund Audit Logs (`refundLogs`)</div>
              <div className="card-subtitle">
                Chronological log of every customer refund issued and status update
              </div>
            </div>
            <span className="badge badge-neutral">{refundLogs.length} Log(s)</span>
          </div>

          {refundLogs.length === 0 ? (
            <EmptyState
              icon={<IconRefund size={24} />}
              title="No Refund Logs Yet"
              description="Logs are recorded automatically whenever an admin processes or updates a refund."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Refund #</th>
                    <th>Refunded User</th>
                    <th>Action</th>
                    <th>Amount</th>
                    <th>Performed By</th>
                    <th>Log Message</th>
                  </tr>
                </thead>
                <tbody>
                  {refundLogs.map((log) => (
                    <tr key={log._id}>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="mono">{log.refundId?.refundNumber || '-'}</td>
                      <td>
                        <strong>{log.customerId?.name || 'Customer'}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {log.customerId?.email}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{log.action}</span>
                      </td>
                      <td>
                        <strong>${(log.amount || 0).toFixed(2)}</strong>
                      </td>
                      <td>{log.performedBy?.name || 'Admin'}</td>
                      <td style={{ fontSize: 12.5 }}>{log.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
