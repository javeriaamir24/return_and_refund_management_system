import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ title, children }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const customerLinks = [
    { to: '/products', label: 'Products & Place Order' },
    { to: '/orders', label: 'My Orders' },
    { to: '/returns', label: 'My Return Requests' },
    { to: '/refunds', label: 'My Refunds' }
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dashboard & Reports' },
    { to: '/admin/returns', label: 'Return Requests' },
    { to: '/admin/refunds', label: 'Refunds Management' },
    { to: '/admin/orders', label: 'All Orders' },
    { to: '/admin/products', label: 'Products & Inventory' },
    { to: '/admin/customers', label: 'Customers Directory' },
    { to: '/admin/adbms-lab', label: 'ADBMS Concepts Lab' }
  ];

  const links = isAdmin ? adminLinks : customerLinks;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <h1>Return & Refund MS</h1>
          <span>ADBMS Semester Project</span>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">{isAdmin ? 'Administrator' : 'Customer Portal'}</div>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-name">{user?.name}</div>
          <div className="sidebar-user-role">
            {user?.role} &bull; {user?.email}
          </div>
          <button
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={logout}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              Menu
            </button>
            <h2 className="topbar-title">{title}</h2>
          </div>

          <div className="topbar-meta">
            <span className="badge badge-neutral">DB: return_refund_db</span>
            <span className="badge badge-dark">{isAdmin ? 'Admin Role' : 'Customer Role'}</span>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
