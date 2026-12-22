import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const NAV_ITEMS = [
  { label: 'Overview', to: '/', badge: 'Home', enabled: true },
  { label: 'Accounts', to: '/accounts', badge: 'Phase 4', enabled: true },
  { label: 'Transactions', to: '/transactions', badge: 'Phase 4', enabled: true },
  { label: 'Savings', to: '/savings', badge: 'Phase 5', enabled: true },
  { label: 'Analytics', to: '/analytics', badge: 'Phase 6', enabled: true },
];

const ROUTE_TITLES = {
  '/': {
    title: 'Overview',
    subtitle: 'Workspace health, defaults, and roadmap',
  },
  '/accounts': {
    title: 'Accounts',
    subtitle: 'Manage wallets, bank accounts, and consistent ETB balances',
  },
  '/transactions': {
    title: 'Transactions',
    subtitle: 'Record manual income, expenses, and internal transfers',
  },
  '/savings': {
    title: 'Savings & Goals',
    subtitle: 'Track goals and move funds without counting savings as expenses',
  },
  '/analytics': {
    title: 'Analytics & Insights',
    subtitle: 'Chart.js reports, month-over-month deltas, and data-driven insights',
  },
};

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const headerMeta = ROUTE_TITLES[location.pathname] ?? ROUTE_TITLES['/'];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div>
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              MF
            </div>
            <div>
              <div className="brand-name">MyFinance</div>
              <div className="brand-subtitle">Personal Ledger (ETB)</div>
            </div>
          </div>

          <div className="nav-section-label">Workspace</div>
          <nav>
            <ul className="nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.label}>
                  {item.enabled ? (
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `nav-item nav-link ${isActive ? 'active' : ''}`
                      }
                      onClick={() => setSidebarOpen(false)}
                    >
                      <span>{item.label}</span>
                      <span className="nav-badge">{item.badge}</span>
                    </NavLink>
                  ) : (
                    <button
                      type="button"
                      className="nav-item"
                      disabled
                    >
                      <span>{item.label}</span>
                      <span className="nav-badge">{item.badge}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-user">
              <div className="sidebar-user-name">{user.name}</div>
              <div className="sidebar-user-email">{user.email}</div>
              <button
                type="button"
                className="signout-btn"
                onClick={logout}
              >
                Sign out
              </button>
            </div>
          )}
          <div className="sidebar-meta">Currency: ETB</div>
          <div className="sidebar-meta">Timezone: Africa/Addis_Ababa</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label="Toggle navigation menu"
            >
              Menu
            </button>
            <div>
              <h1 className="topbar-title">{headerMeta.title}</h1>
              <p className="topbar-subtitle">{headerMeta.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            <span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span>
            <span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
          </button>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  );
}
