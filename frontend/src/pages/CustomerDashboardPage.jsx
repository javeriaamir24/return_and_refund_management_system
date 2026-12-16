import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import TrackingStepper from '../components/TrackingStepper';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  IconBox,
  IconClock,
  IconRefund,
  IconReturn,
  IconShoppingBag
} from '../components/Icons';

export default function CustomerDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.getOrders(),
      api.getReturnRequests(),
      api.getRefunds(),
      api.getNotifications()
    ])
      .then(([ordRes, retRes, refRes, ntfRes]) => {
        setOrders(ordRes.orders || []);
        setReturns(retRes.returnRequests || []);
        setRefunds(refRes.refunds || []);
        setNotifications(ntfRes.notifications || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const validOrders = orders.filter((o) => o.status !== 'Cancelled');
  const totalSpent = validOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const pendingReturns = returns.filter((r) => r.status === 'Pending').length;
  const completedRefunds = refunds.filter((r) => r.status === 'Completed');
  const totalRefunded = completedRefunds.reduce((sum, r) => sum + (r.amount || 0), 0);
  const netSpent = Math.max(0, totalSpent - totalRefunded);

  return (
    <Layout
      title="Customer Dashboard"
      subtitle={`Welcome back, ${user?.name || 'Customer'}`}
    >
      {error && <div className="alert alert-error">{error}</div>}

      {/* Welcome Hero Card */}
      <div
        className="card card-highlight"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16
        }}
      >
        <div>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>
            Hello, {user?.name}
          </h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Manage your orders, submit return requests, and track refunds in real time.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => navigate('/products')}>
            <IconBox size={16} />
            Browse Catalog
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/orders')}>
            <IconShoppingBag size={16} />
            My Orders
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading your account overview..." />
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="kpi-grid">
            <div className="kpi-card stagger-1">
              <div className="kpi-top">
                <span className="kpi-label">Total Orders</span>
                <span className="kpi-icon"><IconShoppingBag size={17} /></span>
              </div>
              <div className="kpi-value">{orders.length}</div>
              <div className="kpi-sub">Net Spent: ${netSpent.toFixed(2)}</div>
            </div>

            <div className="kpi-card stagger-2">
              <div className="kpi-top">
                <span className="kpi-label">Return Requests</span>
                <span className="kpi-icon"><IconReturn size={17} /></span>
              </div>
              <div className="kpi-value">{returns.length}</div>
              <div className="kpi-sub">{pendingReturns} pending review</div>
            </div>

            <div className="kpi-card stagger-3">
              <div className="kpi-top">
                <span className="kpi-label">Pending Actions</span>
                <span className="kpi-icon"><IconClock size={17} /></span>
              </div>
              <div className="kpi-value">{pendingReturns}</div>
              <div className="kpi-sub">Awaiting admin approval</div>
            </div>

            <div className="kpi-card stagger-4">
              <div className="kpi-top">
                <span className="kpi-label">Total Refunded</span>
                <span className="kpi-icon"><IconRefund size={17} /></span>
              </div>
              <div className="kpi-value">${totalRefunded.toFixed(2)}</div>
              <div className="kpi-sub">{completedRefunds.length} completed refund(s)</div>
            </div>
          </div>

          <div className="grid-2">
            {/* Recent Orders with Tracking */}
            <div className="card animate-fade-in">
              <div className="card-header">
                <div>
                  <div className="card-title">Recent Orders</div>
                  <div className="card-subtitle">Live delivery &amp; return progress</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/orders')}>
                  View All
                </button>
              </div>

              {orders.length === 0 ? (
                <EmptyState
                  icon={<IconShoppingBag size={22} />}
                  title="No Orders Yet"
                  description="Place your first order from the product catalog."
                  action={
                    <button className="btn btn-primary btn-sm" onClick={() => navigate('/products')}>
                      Shop Products
                    </button>
                  }
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {orders.slice(0, 3).map((order) => (
                    <div
                      key={order._id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 10,
                          gap: 8
                        }}
                      >
                        <div>
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {order.orderNumber}
                          </span>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {new Date(order.orderDate).toLocaleDateString()} &bull; $
                            {order.totalAmount.toFixed(2)}
                          </div>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>
                      <TrackingStepper type="order" status={order.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Return Requests */}
            <div className="card animate-fade-in">
              <div className="card-header">
                <div>
                  <div className="card-title">Recent Return Requests</div>
                  <div className="card-subtitle">Status updates &amp; refund progress</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/returns')}>
                  View All
                </button>
              </div>

              {returns.length === 0 ? (
                <EmptyState
                  icon={<IconReturn size={22} />}
                  title="No Return Requests"
                  description="You can request a return on any delivered order."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {returns.slice(0, 3).map((ret) => (
                    <div
                      key={ret._id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 10,
                          gap: 8
                        }}
                      >
                        <div>
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {ret.returnNumber}
                          </span>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {ret.productId?.name} &bull; ${ret.requestedRefundAmount.toFixed(2)}
                          </div>
                        </div>
                        <StatusBadge status={ret.status} />
                      </div>
                      <TrackingStepper type="return" status={ret.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid-2">
            {/* Refund Status Tracker */}
            <div className="card animate-fade-in">
              <div className="card-header">
                <div>
                  <div className="card-title">Refund Status Tracker</div>
                  <div className="card-subtitle">Live payout progress for approved returns</div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/refunds')}>
                  View All
                </button>
              </div>
              {refunds.length === 0 ? (
                <EmptyState
                  icon={<IconRefund size={22} />}
                  title="No Refunds Yet"
                  description="Refunds appear here once your approved returns are processed."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {refunds.slice(0, 3).map((ref) => (
                    <div
                      key={ref._id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 10
                        }}
                      >
                        <div>
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {ref.refundNumber}
                          </span>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            ${ref.amount.toFixed(2)} &bull; {ref.refundMethod}
                          </div>
                        </div>
                        <StatusBadge status={ref.status} />
                      </div>
                      <TrackingStepper type="refund" status={ref.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activities & Notifications */}
            <div className="card animate-fade-in">
              <div className="card-header">
                <div>
                  <div className="card-title">Recent Activities &amp; Alerts</div>
                  <div className="card-subtitle">Latest notifications from the system</div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate('/notifications')}
                >
                  Open Inbox
                </button>
              </div>
              {notifications.length === 0 ? (
                <EmptyState
                  icon={<IconClock size={22} />}
                  title="No Recent Activity"
                  description="Order and return notifications will appear here."
                />
              ) : (
                <div className="timeline">
                  {notifications.slice(0, 4).map((n) => (
                    <div className="timeline-item" key={n._id}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {n.title}{' '}
                        <span style={{ fontWeight: 400, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          &bull; {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {n.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
