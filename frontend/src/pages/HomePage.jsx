import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL, fetchHealth } from '../api/client.js';
import { APP_CURRENCY, APP_TIMEZONE, formatLocalDate } from '../utils/format.js';

const BRAND_SWATCHES = [
  { name: 'Forest Green', hex: '#153D32' },
  { name: 'Warm Ivory', hex: '#F7F8F4' },
  { name: 'Soft Mint', hex: '#BCE8D2' },
  { name: 'Charcoal', hex: '#252D29' },
  { name: 'Terracotta', hex: '#D97757' },
  { name: 'Sage Surface', hex: '#D9E5DC' },
];

const UPCOMING_PHASES = [
  { title: 'Phase 2: Database & Prisma Schema', detail: 'PostgreSQL setup, User, Account, Category, Transaction, SavingsGoal models', badge: 'Next' },
  { title: 'Phase 3: Authentication & Security', detail: 'Registration, login, password hashing, protected routes & sessions', badge: 'Planned' },
  { title: 'Phase 4: Accounts & Transactions', detail: 'Manual entries, transfers without double-counting, atomic balance calculation', badge: 'Planned' },
  { title: 'Phase 5: Savings & Goals', detail: 'Deposits, withdrawals, goal tracking without counting savings as expenses', badge: 'Planned' },
  { title: 'Phase 6: Analytics, MoM Comparison & Insights', detail: 'Chart.js reports, automatic month-over-month deltas, data-driven insights', badge: 'Planned' },
];

export function HomePage() {
  const [status, setStatus] = useState('loading');
  const [health, setHealth] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const checkBackend = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');

    try {
      const data = await fetchHealth();
      setHealth(data);
      setStatus('ok');
    } catch (err) {
      setHealth(null);
      setErrorMessage(err.message || 'Could not reach the backend API.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  return (
    <>
      <section className="hero-card" aria-labelledby="welcome-heading">
        <div>
          <span className="hero-eyebrow">MyFinance · Phase 1 Ready</span>
          <h2 id="welcome-heading" className="hero-title">
            Your personal finance workspace is initialized
          </h2>
          <p className="hero-text">
            Both the React + Vite frontend and the Express REST API are set up with clean
            separation, light/dark theme tokens, and <code>{APP_TIMEZONE}</code> date
            handling. No sample financial data has been added—your real ledger starts
            clean in the next phases.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={checkBackend}>
          Test API Connection
        </button>
      </section>

      <section className="card" aria-labelledby="api-status-heading">
        <div className="card-header">
          <div>
            <h3 id="api-status-heading" className="card-title">
              Backend API Health Check
            </h3>
            <p className="card-description">
              Live request to <code>{API_BASE_URL}/health</code>
            </p>
          </div>
          <span className={`status-pill ${status}`}>
            {status === 'loading' && 'Checking…'}
            {status === 'ok' && 'Connected'}
            {status === 'error' && 'Disconnected'}
          </span>
        </div>

        {status === 'loading' && (
          <p className="card-description">Contacting the Express server…</p>
        )}

        {status === 'error' && (
          <div className="error-box" role="alert">
            <strong>Could not connect:</strong> {errorMessage}. Make sure the backend is
            running with <code>npm run dev</code> inside <code>backend/</code>.
          </div>
        )}

        {status === 'ok' && health && (
          <div className="meta-list">
            <div className="meta-item">
              <div className="meta-label">Service</div>
              <div className="meta-value">{health.service}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Environment</div>
              <div className="meta-value">{health.environment}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Timezone</div>
              <div className="meta-value">{health.timezone}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Local Date (API)</div>
              <div className="meta-value">{health.localDate}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Currency</div>
              <div className="meta-value">{health.currency}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Uptime</div>
              <div className="meta-value">{health.uptimeSeconds}s</div>
            </div>
          </div>
        )}
      </section>

      <div className="card-grid">
        <section className="card" aria-labelledby="locale-heading">
          <h3 id="locale-heading" className="card-title">
            Regional Defaults
          </h3>
          <p className="card-description">
            Financial dates, daily reports, and month-over-month comparisons will use
            these settings across both frontend and backend.
          </p>
          <div className="meta-list">
            <div className="meta-item">
              <div className="meta-label">Default Currency</div>
              <div className="meta-value">{APP_CURRENCY}</div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Today (Browser)</div>
              <div className="meta-value">{formatLocalDate()}</div>
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="palette-heading">
          <h3 id="palette-heading" className="card-title">
            Brand Color Tokens
          </h3>
          <p className="card-description">
            Light mode is the default. Toggle dark mode in the header to verify both themes.
          </p>
          <div className="swatch-grid">
            {BRAND_SWATCHES.map((swatch) => (
              <div className="swatch" key={swatch.hex}>
                <div
                  className="swatch-color"
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
                <div className="swatch-info">
                  <span className="swatch-name">{swatch.name}</span>
                  <span className="swatch-hex">{swatch.hex}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card" aria-labelledby="roadmap-heading">
        <div>
          <h3 id="roadmap-heading" className="card-title">
            Incremental Build Roadmap
          </h3>
          <p className="card-description">
            Each stage is built, explained, and verified before moving on.
          </p>
        </div>
        <ul className="phase-list">
          {UPCOMING_PHASES.map((phase) => (
            <li className="phase-item" key={phase.title}>
              <div>
                <strong>{phase.title}</strong>
                <div>
                  <span>{phase.detail}</span>
                </div>
              </div>
              <span className="nav-badge">{phase.badge}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
