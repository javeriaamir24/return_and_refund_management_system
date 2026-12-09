import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import LoadingState from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { IconRefund, IconReturn, IconShoppingBag, IconUser } from '../components/Icons';

export default function CustomerProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({ orders: 0, returns: 0, refunds: 0, totalSpent: 0, totalRefunded: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getOrders(), api.getReturnRequests(), api.getRefunds()])
      .then(([ordRes, retRes, refRes]) => {
        const orders = ordRes.orders || [];
        const returns = retRes.returnRequests || [];
        const refunds = refRes.refunds || [];
        setStats({
          orders: orders.length,
          returns: returns.length,
          refunds: refunds.length,
          totalSpent: orders.reduce((s, o) => s + (o.totalAmount || 0), 0),
          totalRefunded: refunds
            .filter((r) => r.status === 'Completed')
            .reduce((s, r) => s + (r.amount || 0), 0)
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <Layout title="My Profile" subtitle="Account details &amp; shipping address">
      <div className="grid-2">
        {/* Account Information Card */}
        <div className="card animate-fade-in">
          <div className="card-header">
            <div className="card-title">
              <IconUser size={18} />
              Account Information
            </div>
            <span className="badge badge-dark">{user?.role}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <div
              className="user-avatar"
              style={{ width: 58, height: 58, fontSize: 20 }}
            >
              {initials}
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>{user?.name}</h3>
              <div className="mono" style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                {user?.email}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)'
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>Phone Number</span>
              <span style={{ fontWeight: 600 }}>{user?.phone || 'Not provided'}</span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)'
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>Street Address</span>
              <span style={{ fontWeight: 600 }}>{user?.address?.street || 'Not provided'}</span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)'
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>City &amp; Country</span>
              <span style={{ fontWeight: 600 }}>
                {[user?.address?.city, user?.address?.country].filter(Boolean).join(', ') ||
                  'Not provided'}
              </span>
            </div>
          </div>
        </div>

        {/* Account Activity Summary */}
        <div className="card animate-fade-in">
          <div className="card-header">
            <div className="card-title">Activity Summary</div>
          </div>

          {loading ? (
            <LoadingState message="Loading activity..." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 14,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="kpi-icon"><IconShoppingBag size={17} /></span>
                  <div>
                    <div style={{ fontWeight: 600 }}>Orders Placed</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Lifetime spend: ${stats.totalSpent.toFixed(2)}
                    </div>
                  </div>
                </div>
                <strong style={{ fontSize: 20 }}>{stats.orders}</strong>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 14,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="kpi-icon"><IconReturn size={17} /></span>
                  <div>
                    <div style={{ fontWeight: 600 }}>Return Requests</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Submitted across your orders
                    </div>
                  </div>
                </div>
                <strong style={{ fontSize: 20 }}>{stats.returns}</strong>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 14,
                  backgroundColor: 'var(--bg-surface)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="kpi-icon"><IconRefund size={17} /></span>
                  <div>
                    <div style={{ fontWeight: 600 }}>Completed Refunds</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {stats.refunds} total refund record(s)
                    </div>
                  </div>
                </div>
                <strong style={{ fontSize: 20 }}>${stats.totalRefunded.toFixed(2)}</strong>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/orders')}>
                  View My Orders
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/refunds')}>
                  Track Refunds
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
