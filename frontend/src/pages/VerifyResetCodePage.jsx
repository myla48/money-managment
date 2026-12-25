import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  requestPasswordResetCode,
  resetAccountPassword,
  verifyPasswordResetCode,
} from '../api/client.js';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';
import { PasswordInput } from '../components/auth/PasswordInput.jsx';
import { PasswordStrengthIndicator } from '../components/auth/PasswordStrengthIndicator.jsx';
import { evaluatePasswordStrength } from '../utils/passwordStrength.js';

export function VerifyResetCodePage() {
  const location = useLocation();
  const navigate = useNavigate();

  const initialEmail = location.state?.email || '';
  const initialInfo = location.state?.infoMessage || '';
  const initialCooldown = Number(location.state?.resendCooldownSeconds ?? 0);

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [step, setStep] = useState('verify'); // 'verify' | 'reset'

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [cooldown, setCooldown] = useState(initialCooldown);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(initialInfo);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(event) {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();
    const cleanedCode = code.replace(/\D/g, '').slice(0, 6);

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanedCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyPasswordResetCode({
        email: trimmedEmail,
        code: cleanedCode,
      });
      setResetToken(result.resetToken);
      setStep('reset');
      setSuccessMessage('Code verified. Please create a strong new password.');
    } catch (err) {
      setError(err.message || 'Unable to verify code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address first.');
      return;
    }

    setResending(true);
    try {
      const result = await requestPasswordResetCode({ email: trimmedEmail });
      setCode('');
      setCooldown(result.resendCooldownSeconds || 60);
      setSuccessMessage(
        result.message ||
          'If an account exists for that email address, we have sent a new 6-digit verification code.',
      );
    } catch (err) {
      setError(err.message || 'Unable to resend verification code.');
    } finally {
      setResending(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.isValid) {
      setError('Please choose a stronger password that meets all requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await resetAccountPassword({
        email: email.trim(),
        resetToken,
        password: newPassword,
        confirmPassword,
      });
      navigate('/login', {
        replace: true,
        state: {
          resetSuccessMessage:
            result.message ||
            'Password updated successfully. Please sign in with your new password.',
        },
      });
    } catch (err) {
      setError(err.message || 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  }

  if (step === 'reset') {
    return (
      <AuthLayout
        showTabs={false}
        headingId="reset-password-heading"
        title="Set a new password"
        description="Choose a strong password to secure your MyFinance account."
        footerText="Need to start over?"
        footerLinkText="Back to login"
        footerLinkTo="/login"
      >
        {successMessage && !error && (
          <div className="success-box auth-success-box" role="status">
            {successMessage}
          </div>
        )}

        {error && (
          <div className="error-box auth-error-box" role="alert">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleResetPassword} noValidate>
          <PasswordInput
            id="reset-new-password"
            label="New password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <PasswordStrengthIndicator password={newPassword} />

          <PasswordInput
            id="reset-confirm-password"
            label="Confirm new password"
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {confirmPassword.length > 0 && (
            <p
              className={`pw-match-message ${
                newPassword === confirmPassword ? 'match' : 'mismatch'
              }`}
              role="status"
            >
              {newPassword === confirmPassword
                ? '✓ Passwords match'
                : '✕ Passwords do not match'}
            </p>
          )}

          <button
            type="submit"
            className="btn auth-submit auth-primary-btn"
            disabled={submitting}
          >
            {submitting ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      showTabs={false}
      headingId="verify-code-heading"
      title="Verify your email"
      description="Enter the 6-digit verification code sent to your email address. The code expires in 10 minutes."
      footerText="Wrong email address?"
      footerLinkText="Back to forgot password"
      footerLinkTo="/forgot-password"
    >
      {successMessage && !error && (
        <div className="success-box auth-success-box" role="status">
          {successMessage}
        </div>
      )}

      {error && (
        <div className="error-box auth-error-box" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={handleVerify} noValidate>
        <div className="form-field">
          <label htmlFor="verify-email" className="form-label auth-label">
            Email address
          </label>
          <input
            id="verify-email"
            type="email"
            className="form-input auth-input"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-field">
          <label htmlFor="verify-code" className="form-label auth-label">
            6-digit verification code
          </label>
          <input
            id="verify-code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            className="form-input auth-input auth-code-input"
            autoComplete="one-time-code"
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
          />
        </div>

        <button
          type="submit"
          className="btn auth-submit auth-primary-btn"
          disabled={submitting}
        >
          {submitting ? 'Verifying…' : 'Verify code'}
        </button>

        <div className="auth-resend-row">
          <span className="auth-resend-text">Didn&apos;t receive a code?</span>
          <button
            type="button"
            className="auth-resend-btn"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
          >
            {resending
              ? 'Sending…'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend code'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
