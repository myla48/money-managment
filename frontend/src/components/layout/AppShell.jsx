import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

const NAV_ITEMS = [
  { label: 'Workspace Overview', badge: 'Phase 3', active: true },
  { label: 'Dashboard', badge: 'Soon', active: false },
  { label: 'Transactions', badge: 'Soon', active: false },
  { label: 'Accounts', badge: 'Soon', active: false },
  { label: 'Savings', badge: 'Soon', active: false },
  { label: 'Analytics', badge: 'Soon', active: false },
  { label: 'Comparisons', badge: 'Soon', active: false },
  { label: 'Insights', badge: 'Soon', active: false },
];

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
                  <button
                    type="button"
                    className={`nav-item ${item.active ? 'active' : ''}`}
                    aria-current={item.active ? 'page' : undefined}
                    disabled={!item.active}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span>{item.label}</span>
                    <span className="nav-badge">{item.badge}</span>
                  </button>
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
              <h1 className="topbar-title">Phase 3 — Protected Workspace</h1>
              <p className="topbar-subtitle">Authenticated session, design system, and API health</p>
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
