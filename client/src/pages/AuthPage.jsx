import { useState } from 'react';
import { Activity, ExternalLink } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fieldErrorMap } from '../utils/format.js';

export function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  if (user) {
    return <Navigate to="/" replace />;
  }

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setFieldErrors({});
  };

  const fillDemo = () => {
    setMode('login');
    setEmail('alex@pulseboard.dev');
    setPassword('Password123!');
    setError('');
    setFieldErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(fieldErrorMap(err.errors));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="brand" style={{ padding: '0 0 6px' }}>
          <span className="brand-mark">
            <Activity size={16} strokeWidth={2.4} />
          </span>
          <span>PulseBoard</span>
        </div>
        <p className="muted" style={{ margin: '2px 0 0', fontSize: 13.5 }}>
          Track service health, active incidents, and resolution notes in one place.
        </p>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        <form className="form-grid" onSubmit={handleSubmit}>
          {mode === 'register' ? (
            <div className="field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Patel"
              />
              {fieldErrors.name ? <span className="field-error">{fieldErrors.name}</span> : null}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="auth-email">Work email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
            {fieldErrors.email ? <span className="field-error">{fieldErrors.email}</span> : null}
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
            />
            {fieldErrors.password ? (
              <span className="field-error">{fieldErrors.password}</span>
            ) : null}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 4 }}
            disabled={submitting}
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="demo-hint">
          <div>
            <strong>Demo account:</strong>{' '}
            <span className="mono">alex@pulseboard.dev</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fillDemo}>
            Fill
          </button>
        </div>

        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <Link
            to="/status"
            className="muted"
            style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <span>View public status page</span>
            <ExternalLink size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}
