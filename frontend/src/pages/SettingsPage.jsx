import { PageBanner } from '../components/layout/PageBanner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { PAGE_IMAGES } from '../utils/pageImages.js';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.settings}
        eyebrow="Preferences"
        title="Settings"
        subtitle="Manage your profile, appearance, and session."
        headingId="settings-heading"
      />

      <section className="card">
        <h2 className="card-title">Profile</h2>
        <p className="card-description">
          Manage your profile preferences and appearance.
        </p>

        <div className="meta-list">
          <div className="meta-item">
            <div className="meta-label">Name</div>
            <div className="meta-value">{user?.name || '—'}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Email</div>
            <div className="meta-value">{user?.email || '—'}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Currency</div>
            <div className="meta-value">{user?.currency || 'ETB'}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Timezone</div>
            <div className="meta-value">{user?.timezone || 'Africa/Addis_Ababa'}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Appearance</h2>
            <p className="card-description">
              Switch between light and dark mode.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={toggleTheme}
          >
            {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Session</h2>
            <p className="card-description">
              Sign out of your MyFinance account on this browser.
            </p>
          </div>
          <button
            type="button"
            className="btn-danger"
            onClick={logout}
          >
            Logout
          </button>
        </div>
      </section>
    </>
  );
}
