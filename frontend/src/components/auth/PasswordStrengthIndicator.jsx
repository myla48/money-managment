import { evaluatePasswordStrength } from '../../utils/passwordStrength.js';

export function PasswordStrengthIndicator({ password }) {
  const result = evaluatePasswordStrength(password);
  const hasInput = result.value.length > 0;

  return (
    <div className="pw-strength" aria-live="polite">
      <div className="pw-strength-header">
        <span className="pw-strength-title">Password strength</span>
        <span className={`pw-strength-label ${hasInput ? result.level : 'empty'}`}>
          {hasInput ? result.label : 'Enter password'}
        </span>
      </div>

      <div className="pw-strength-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.percent}>
        <div
          className={`pw-strength-fill ${hasInput ? result.level : 'empty'}`}
          style={{ width: `${result.percent}%` }}
        />
      </div>

      <ul className="pw-requirements">
        {result.requirements.map((req) => (
          <li
            key={req.key}
            className={`pw-requirement ${req.met ? 'met' : 'missing'}`}
          >
            <span className="pw-req-icon" aria-hidden="true">
              {req.met ? '✓' : '○'}
            </span>
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
