import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  IconActivity,
  IconBell,
  IconBox,
  IconDashboard,
  IconLogOut,
  IconMenu,
  IconRefund,
  IconReturn,
  IconShield,
  IconShoppingBag,
  IconUser,
  IconUsers
} from './Icons';

export default function Layout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!user || isAdmin) return;
    api
      .getNotifications()
      .then((res) => setUnreadCount(res.unreadCount || 0))
      .catch(() => {});
  }, [user, isAdmin]);

  const customerLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: <IconDashboard size={17} /> },
    { to: '/products', label: 'Products & Shop', icon: <IconBox size={17} /> },
    { to: '/orders', label: 'My Orders', icon: <IconShoppingBag size={17} /> },
    { to: '/returns', label: 'Return Requests', icon: <IconReturn size={17} /> },
    { to: '/refunds', label: 'Refund Tracking', icon: <IconRefund size={17} /> },
    {
      to: '/notifications',
      label: 'Notifications',
      icon: <IconBell size={17} />,
      badge: unreadCount > 0 ? unreadCount : null
    },
    { to: '/profile', label: 'My Profile', icon: <IconUser size={17} /> }
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dashboard & Reports', icon: <IconDashboard size={17} /> },
    { to: '/admin/returns', label: 'Return Requests', icon: <IconReturn size={17} /> },
    { to: '/admin/refunds', label: 'Refund Management', icon: <IconRefund size={17} /> },
    { to: '/admin/orders', label: 'All Orders', icon: <IconShoppingBag size={17} /> },
    { to: '/admin/products', label: 'Products & Inventory', icon: <IconBox size={17} /> },
    { to: '/admin/customers', label: 'Customers Directory', icon: <IconUsers size={17} /> },
    { to: '/admin/activity-logs', label: 'Activity Logs', icon: <IconActivity size={17} /> }
  ];

  const links = isAdmin ? adminLinks : customerLinks;
  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <IconReturn size={19} />
          </div>
          <div>
            <h1>Return &amp; Refund</h1>
            <span>ADBMS Operations</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">
            {isAdmin ? 'Store Management' : 'Customer Portal'}
          </div>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <span className="nav-link-inner">
                {link.icon}
                <span>{link.label}</span>
              </span>
              {link.badge ? <span className="nav-count-pill">{link.badge}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-row">
            <div className="user-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{user?.email}</div>
            </div>
          </div>
          <button
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={logout}
          >
            <IconLogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle navigation menu"
            >
              <IconMenu size={17} />
            </button>
            <div>
              <h2 className="topbar-title">{title}</h2>
              {subtitle && <div className="topbar-subtitle">{subtitle}</div>}
            </div>
          </div>

          <div className="topbar-meta">
            <span className="badge badge-neutral badge-hide-sm">MongoDB: return_refund_db</span>
            <span className="badge badge-dark">
              <IconShield size={12} />
              {isAdmin ? 'Administrator' : 'Customer Account'}
            </span>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
