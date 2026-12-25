import { Link } from 'react-router-dom';
import bgImage from '../../assets/bg-image.png';

export function AuthLayout({ activeTab, headingId, title, description, footerText, footerLinkText, footerLinkTo, children }) {
  return (
    <div className="auth-split-page">
      <aside className="auth-visual-panel" aria-label="MyFinance overview">
        <div
          className="auth-visual-backdrop"
          style={{ backgroundImage: `url(${bgImage})` }}
          aria-hidden="true"
        />
        <div className="auth-visual-frame">
          <img
            src={bgImage}
            alt="MyFinance — Take Control of Your Money. Plan, Track, Save, Grow."
            className="auth-visual-image"
          />
        </div>
      </aside>

      <main className="auth-form-panel" aria-labelledby={headingId}>
        <div className="auth-form-container">
          <div className="auth-brand-header">
            <div className="brand-mark auth-brand-mark" aria-hidden="true">
              MF
            </div>
            <div>
              <div className="auth-brand-name">MyFinance</div>
              <p className="auth-tagline">A clearer way to manage your money.</p>
            </div>
          </div>

          <nav className="auth-mode-tabs" aria-label="Authentication mode">
            <Link
              to="/login"
              className={`auth-mode-tab${activeTab === 'login' ? ' active' : ''}`}
              aria-current={activeTab === 'login' ? 'page' : undefined}
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className={`auth-mode-tab${activeTab === 'register' ? ' active' : ''}`}
              aria-current={activeTab === 'register' ? 'page' : undefined}
            >
              Create account
            </Link>
          </nav>

          <div className="auth-header">
            <h1 id={headingId} className="auth-title">
              {title}
            </h1>
            <p className="auth-description">{description}</p>
          </div>

          {children}

          <p className="auth-footer-text">
            {footerText} <Link to={footerLinkTo}>{footerLinkText}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
