import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: 'home' },
  { label: 'Add Transaction', to: '/add-transaction', icon: 'plus' },
  { label: "Today's Spending", to: '/today', icon: 'clock' },
  { label: 'Monthly Spending', to: '/monthly', icon: 'calendar' },
  { label: 'Income', to: '/income', icon: 'arrow-down' },
  { label: 'My Accounts', to: '/accounts', icon: 'wallet' },
  { label: 'Banks', to: '/banks', icon: 'bank' },
  { label: 'Savings', to: '/savings', icon: 'shield' },
  { label: 'Loans & Debts', to: '/loans', icon: 'scale' },
  { label: 'Reports', to: '/reports', icon: 'file' },
  { label: 'Settings', to: '/settings', icon: 'sliders' },
];

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/add-transaction': 'Add Transaction',
  '/today': "Today's Spending",
  '/monthly': 'Monthly Spending',
  '/income': 'Income',
  '/accounts': 'My Accounts',
  '/banks': 'Banks',
  '/savings': 'Savings',
  '/loans': 'Loans & Debts',
  '/reports': 'Reports',
  '/settings': 'Settings',
  '/transactions': 'All Transactions',
};

function NavIcon({ name }) {
  const props = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (name) {
    case 'home':
      return (
        <svg {...props}>
          <path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case 'arrow-down':
      return (
        <svg {...props}>
          <path d="M12 4v16M5 13l7 7 7-7" />
        </svg>
      );
    case 'wallet':
      return (
        <svg {...props}>
          <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M16 12h5" />
        </svg>
      );
    case 'bank':
      return (
        <svg {...props}>
          <path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 18h20M12 3 2 8v2h20V8z" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...props}>
          <path d="M12 3 4 7v5c0 5 3.5 8.5 8 9 4.5-.5 8-4 8-9V7z" />
        </svg>
      );
    case 'scale':
      return (
        <svg {...props}>
          <path d="M12 3v18M5 7h14M6 7l-3 6h6l-3-6zM18 7l-3 6h6l-3-6z" />
        </svg>
      );
    case 'file':
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...props}>
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...props}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
        </svg>
      );
    default:
      return null;
  }
}

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'MyFinance';

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-top">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              MF
            </div>
            <div>
              <div className="brand-name">MyFinance</div>
              <div className="brand-subtitle">Personal Money (ETB)</div>
            </div>
          </div>

          <nav className="sidebar-nav">
            <ul className="nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `nav-item nav-link ${isActive ? 'active' : ''}`
                    }
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="nav-item-label">
                      <NavIcon name={item.icon} />
                      <span>{item.label}</span>
                    </span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-user-compact">
              <div className="sidebar-user-name">{user.name}</div>
              <div className="sidebar-user-email">{user.email}</div>
            </div>
          )}
          <button
            type="button"
            className="nav-item nav-logout"
            onClick={logout}
          >
            <span className="nav-item-label">
              <NavIcon name="logout" />
              <span>Logout</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label="Toggle navigation menu"
          >
            Menu
          </button>
          <span className="mobile-topbar-title">{pageTitle}</span>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  );
}
