import { useEffect, useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../lib/api.js';

export function AuthModal({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    setError('');
    setFieldErrors({});
    setShowPassword(false);
  }, [mode, isOpen]);

  if (!isOpen) return null;

  const validateInline = () => {
    const errs = {};
    if (mode === 'signup' && name.trim().length < 2) {
      errs.name = 'Enter your name (at least 2 characters).';
    }
    const emailTrimmed = email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      errs.email = 'Enter a valid email address.';
    }
    if (mode === 'signup' && password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    } else if (mode === 'login' && !password) {
      errs.password = 'Enter your password.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateInline()) return;

    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await api.signup({ name: name.trim(), email: email.trim(), password })
          : await api.login({ email: email.trim(), password });

      onSuccess(res);
      setName('');
      setEmail('');
      setPassword('');
      setShowPassword(false);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (hasError) => ({
    backgroundColor: 'var(--kb-surface-elevated)',
    borderColor: hasError ? 'var(--kb-wicket)' : 'var(--kb-border-strong)',
    color: 'var(--kb-ink)'
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div
        className="animate-modal-dialog w-full max-w-md rounded-2xl border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--kb-surface)',
          borderColor: 'var(--kb-border-strong)',
          boxShadow: 'var(--kb-shadow-pop)'
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-extrabold tracking-tight"
              style={{ color: 'var(--kb-ink)' }}
            >
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--kb-ink-muted)' }}>
              {mode === 'login'
                ? 'Sign in to predict overs, join live chat, and ask the match analyst.'
                : 'Join Krikbuzz Live to compete on the over-prediction leaderboard.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 transition-colors"
            style={{ color: 'var(--kb-ink-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented tab switcher with sliding pill */}
        <div
          className="relative mt-5 grid grid-cols-2 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--kb-surface-muted)',
            borderColor: 'var(--kb-border)'
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 w-[calc(50%-4px)] rounded-lg transition-transform duration-200 ease-out"
            style={{
              backgroundColor: 'var(--kb-surface)',
              boxShadow: 'var(--kb-shadow-card)',
              transform: mode === 'login' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))'
            }}
          />
          <button
            type="button"
            onClick={() => setMode('login')}
            className="relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors"
            style={{ color: mode === 'login' ? 'var(--kb-ink)' : 'var(--kb-ink-muted)' }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className="relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors"
            style={{ color: mode === 'signup' ? 'var(--kb-ink)' : 'var(--kb-ink-muted)' }}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
          {mode === 'signup' && (
            <div className="animate-tab-panel">
              <label
                className="mb-1.5 block text-xs font-semibold"
                style={{ color: 'var(--kb-ink-secondary)' }}
                htmlFor="auth-name"
              >
                Full name
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                  style={{ color: 'var(--kb-ink-muted)' }}
                />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="Rohan Sharma"
                  className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm transition-colors focus:outline-none"
                  style={inputStyle(Boolean(fieldErrors.name))}
                />
              </div>
              {fieldErrors.name && (
                <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-wicket)' }}>
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--kb-ink-secondary)' }}
              htmlFor="auth-email"
            >
              Email address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                style={{ color: 'var(--kb-ink-muted)' }}
              />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="you@example.com"
                className="w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm transition-colors focus:outline-none"
                style={inputStyle(Boolean(fieldErrors.email))}
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-wicket)' }}>
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-semibold"
              style={{ color: 'var(--kb-ink-secondary)' }}
              htmlFor="auth-password"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                style={{ color: 'var(--kb-ink-muted)' }}
              />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                }}
                placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                className="w-full rounded-xl border py-2.5 pl-9 pr-10 text-sm transition-colors focus:outline-none"
                style={inputStyle(Boolean(fieldErrors.password))}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
                style={{ color: 'var(--kb-ink-muted)' }}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-wicket)' }}>
                {fieldErrors.password}
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--kb-wicket-soft)',
                borderColor: 'var(--kb-wicket-border)',
                color: 'var(--kb-wicket)'
              }}
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: 'var(--kb-brand)' }}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
