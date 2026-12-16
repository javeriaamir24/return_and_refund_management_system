import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconBell, IconCheck } from '../components/Icons';

export default function CustomerNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id = null) => {
    setFeedback(null);
    try {
      await api.markNotificationsRead(id);
      loadNotifications();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id) => {
    setFeedback(null);
    try {
      await api.deleteNotification(id);
      setFeedback({ type: 'success', text: 'Notification removed.' });
      loadNotifications();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <Layout
      title="Notifications"
      subtitle="Live updates on your orders, return requests, and refund payouts"
    >
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <IconBell size={18} />
              Inbox ({notifications.length})
            </div>
            <div className="card-subtitle">{unreadCount} unread notification(s)</div>
          </div>
          {unreadCount > 0 && (
            <button className="btn btn-primary btn-sm" onClick={() => handleMarkRead(null)}>
              <IconCheck size={14} />
              Mark All as Read
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading your notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<IconBell size={24} />}
            title="No Notifications Yet"
            description="Alerts for order updates, return approvals, and refunds will appear here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifications.map((n) => (
              <div
                key={n._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 14,
                  flexWrap: 'wrap',
                  padding: 14,
                  borderRadius: 'var(--radius-sm)',
                  border: n.isRead
                    ? '1px solid var(--border-color)'
                    : '1px solid var(--burgundy)',
                  backgroundColor: n.isRead ? 'var(--bg-surface)' : 'var(--white)'
                }}
              >
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="badge badge-neutral">{n.type}</span>
                    {!n.isRead && <span className="badge badge-dark">Unread</span>}
                    <strong style={{ fontSize: 14 }}>{n.title}</strong>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{n.message}</p>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {!n.isRead && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleMarkRead(n._id)}
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(n._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
