import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconReturn, IconSearch, IconShoppingBag, IconUsers } from '../components/Icons';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getCustomers()
      .then((res) => setCustomers(res.customers || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filteredCustomers = customers.filter((c) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      c.name?.toLowerCase().includes(term) ||
      c.email?.toLowerCase().includes(term) ||
      c.address?.city?.toLowerCase().includes(term)
    );
  });

  const totalOrders = customers.reduce((s, c) => s + (c.orderCount || 0), 0);
  const totalReturns = customers.reduce((s, c) => s + (c.returnCount || 0), 0);

  return (
    <Layout title="Customers Directory" subtitle="Registered customer accounts and order/return metrics">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card stagger-1">
          <div className="kpi-top">
            <span className="kpi-label">Registered Customers</span>
            <span className="kpi-icon"><IconUsers size={17} /></span>
          </div>
          <div className="kpi-value">{customers.length}</div>
          <div className="kpi-sub">Active customer accounts</div>
        </div>

        <div className="kpi-card stagger-2">
          <div className="kpi-top">
            <span className="kpi-label">Customer Orders</span>
            <span className="kpi-icon"><IconShoppingBag size={17} /></span>
          </div>
          <div className="kpi-value">{totalOrders}</div>
          <div className="kpi-sub">Combined orders placed</div>
        </div>

        <div className="kpi-card stagger-3">
          <div className="kpi-top">
            <span className="kpi-label">Customer Returns</span>
            <span className="kpi-icon"><IconReturn size={17} /></span>
          </div>
          <div className="kpi-value">{totalReturns}</div>
          <div className="kpi-sub">Combined return requests</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Registered Customers ({filteredCustomers.length})</div>
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 360 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or city..."
            />
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading customers..." />
        ) : filteredCustomers.length === 0 ? (
          <EmptyState
            icon={<IconUsers size={24} />}
            title="No Customers Found"
            description="No customer accounts match your search query."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Shipping Address</th>
                  <th>Orders</th>
                  <th>Returns</th>
                  <th>Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td className="mono">{c.email}</td>
                    <td>{c.phone || '-'}</td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {c.address?.street ? `${c.address.street}, ` : ''}
                      {c.address?.city || ''} {c.address?.country || ''}
                    </td>
                    <td>
                      <span className="badge badge-neutral">{c.orderCount}</span>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{c.returnCount}</span>
                    </td>
                    <td>
                      <strong style={{ fontSize: 14 }}>${c.totalSpent.toFixed(2)}</strong>
                      {c.totalRefunded > 0 && (
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          Refunded: -${c.totalRefunded.toFixed(2)}
                        </div>
                      )}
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
