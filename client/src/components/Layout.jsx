import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  X,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getInitials } from '../utils/format.js';

export function Layout() {
  const { user, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
    { to: '/services', label: 'Services', icon: Server },
  ];

  return (
    <div className="app-shell">
      {navOpen ? <div className="sidebar-overlay" onClick={() => setNavOpen(false)} /> : null}

      <aside className={`sidebar ${navOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <Activity size={16} strokeWidth={2.4} />
          </span>
          <span>PulseBoard</span>
        </div>

        <nav className="nav-list" aria-label="Primary navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setNavOpen(false)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}

          <NavLink
            to="/status"
            className="nav-link"
            style={{ marginTop: 8 }}
            onClick={() => setNavOpen(false)}
          >
            <ExternalLink size={17} />
            <span>Public Status</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar">{getInitials(user?.name)}</span>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-email">{user?.email}</div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-topbar">
          <div className="brand" style={{ padding: 0 }}>
            <span className="brand-mark">
              <Activity size={16} strokeWidth={2.4} />
            </span>
            <span>PulseBoard</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setNavOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            {navOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
