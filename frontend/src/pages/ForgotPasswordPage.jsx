import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestPasswordResetCode } from '../api/client.js';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestPasswordResetCode({ email: trimmedEmail });
      navigate('/verify-reset-code', {
        state: {
          email: trimmedEmail,
          infoMessage:
            result.message ||
            'If an account exists for that email address, we have sent a 6-digit verification code.',
          resendCooldownSeconds: result.resendCooldownSeconds || 60,
        },
      });
    } catch (err) {
      setError(err.message || 'Unable to send verification code.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      showTabs={false}
      headingId="forgot-password-heading"
      title="Forgot your password?"
      description="Enter the email address associated with your account and we will send you a 6-digit verification code."
      footerText="Remembered your password?"
      footerLinkText="Back to login"
      footerLinkTo="/login"
    >
      {error && (
        <div className="error-box auth-error-box" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="forgot-email" className="form-label auth-label">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            className="form-input auth-input"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="btn auth-submit auth-primary-btn"
          disabled={submitting}
        >
          {submitting ? 'Sending code…' : 'Send verification code'}
        </button>
      </form>
    </AuthLayout>
  );
}
