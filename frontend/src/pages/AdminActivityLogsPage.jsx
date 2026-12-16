import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconActivity, IconSearch } from '../components/Icons';

const CATEGORIES = ['ALL', 'INVENTORY', 'REFUND', 'NOTIFICATION'];

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [counts, setCounts] = useState({ inventoryLogs: 0, refundLogs: 0, notifications: 0 });
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getActivityLogs()
      .then((res) => {
        setLogs(res.activityLogs || []);
        setCounts(res.counts || { inventoryLogs: 0, refundLogs: 0, notifications: 0 });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter((item) => {
    const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      item.action?.toLowerCase().includes(term) ||
      item.actor?.toLowerCase().includes(term) ||
      item.target?.toLowerCase().includes(term) ||
      item.detail?.toLowerCase().includes(term);
    return matchesCat && matchesSearch;
  });

  return (
    <Layout
      title="Activity Logs"
      subtitle="Unified audit trail across inventory movements, refund payouts, and customer alerts"
    >
      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card stagger-1">
          <div className="kpi-label">Inventory Audit Logs</div>
          <div className="kpi-value">{counts.inventoryLogs}</div>
          <div className="kpi-sub">Collection: inventoryLogs</div>
        </div>
        <div className="kpi-card stagger-2">
          <div className="kpi-label">Refund Audit Logs</div>
          <div className="kpi-value">{counts.refundLogs}</div>
          <div className="kpi-sub">Collection: refundLogs</div>
        </div>
        <div className="kpi-card stagger-3">
          <div className="kpi-label">System Notifications</div>
          <div className="kpi-value">{counts.notifications}</div>
          <div className="kpi-sub">Collection: notifications</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 440 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, actor, customer, SKU, or message..."
            />
          </div>
          <span className="badge badge-neutral">{filtered.length} Event(s)</span>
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

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <IconActivity size={18} />
            Chronological System Activity
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading MongoDB activity logs..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<IconActivity size={24} />}
            title="No Activity Logs Found"
            description="Try adjusting your category filter or search term."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Category</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item._id}>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.category === 'REFUND'
                            ? 'badge-rejected'
                            : item.category === 'INVENTORY'
                            ? 'badge-approved'
                            : 'badge-neutral'
                        }`}
                      >
                        {item.category}
                      </span>
                    </td>
                    <td className="mono">{item.action}</td>
                    <td>{item.actor}</td>
                    <td style={{ fontWeight: 600 }}>{item.target}</td>
                    <td style={{ fontSize: 12.5 }}>{item.detail}</td>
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
