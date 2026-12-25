import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';
import { PasswordInput } from '../components/auth/PasswordInput.jsx';
import { PasswordStrengthIndicator } from '../components/auth/PasswordStrengthIndicator.jsx';
import { evaluatePasswordStrength } from '../utils/passwordStrength.js';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter a valid email address.');
      return;
    }
    const strength = evaluatePasswordStrength(password);
    if (!strength.isValid) {
      setError('Please choose a stronger password that meets all requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      activeTab="register"
      headingId="register-heading"
      title="Create your account"
      description="Start tracking your ETB income, spending, and savings."
      footerText="Already have an account?"
      footerLinkText="Sign in"
      footerLinkTo="/login"
    >
      {error && (
        <div className="error-box auth-error-box" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="register-name" className="form-label auth-label">
            Full Name
          </label>
          <input
            id="register-name"
            type="text"
            className="form-input auth-input"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-field">
          <label htmlFor="register-email" className="form-label auth-label">
            Email
          </label>
          <input
            id="register-email"
            type="email"
            className="form-input auth-input"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <PasswordInput
          id="register-password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <PasswordStrengthIndicator password={password} />

        <PasswordInput
          id="register-confirm"
          label="Confirm Password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        {confirmPassword.length > 0 && (
          <p
            className={`pw-match-message ${
              password === confirmPassword ? 'match' : 'mismatch'
            }`}
            role="status"
          >
            {password === confirmPassword
              ? '✓ Passwords match'
              : '✕ Passwords do not match'}
          </p>
        )}

        <button
          type="submit"
          className="btn auth-submit auth-primary-btn"
          disabled={submitting}
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
