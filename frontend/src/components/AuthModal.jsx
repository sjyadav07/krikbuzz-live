import { useEffect, useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../lib/api.js';

export function AuthModal({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState('login');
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

  const validate = () => {
    const errs = {};
    if (mode === 'signup' && name.trim().length < 2) {
      errs.name = 'Enter your name (at least 2 characters).';
    }
    const e = email.trim();
    if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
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
    if (!validate()) return;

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
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fieldStyle = (bad) => ({
    borderColor: bad ? 'var(--kb-out)' : 'var(--kb-rule-strong)',
    color: 'var(--kb-ink)'
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-dialog-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-lg border"
        style={{
          backgroundColor: 'var(--kb-paper)',
          borderColor: 'var(--kb-rule-strong)',
          boxShadow: 'var(--kb-pop-shadow)'
        }}
      >
        {/* Dark stadium header strip */}
        <div
          className="flex items-start justify-between px-6 py-4 text-white"
          style={{ backgroundColor: 'var(--kb-stadium)' }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--kb-stadium-gold)' }}>
              Krikbuzz Live
            </p>
            <h2 id="auth-dialog-heading" className="font-display mt-0.5 text-xl font-extrabold">
              {mode === 'login' ? 'Sign in' : 'Join the crowd'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 text-white/70 transition-colors hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Underline mode tabs */}
          <div className="flex border-b" style={{ borderColor: 'var(--kb-rule)' }}>
            {['login', 'signup'].map((tab) => {
              const active = mode === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMode(tab)}
                  className="-mb-px flex-1 border-b-2 pb-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
                  style={{
                    borderColor: active ? 'var(--kb-brand)' : 'transparent',
                    color: active ? 'var(--kb-ink)' : 'var(--kb-ink-3)'
                  }}
                >
                  {tab === 'login' ? 'Sign In' : 'Sign Up'}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }} htmlFor="auth-name">
                  Full Name
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-0 top-2.5 h-4 w-4" style={{ color: 'var(--kb-ink-3)' }} />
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
                    className="w-full border-b bg-transparent py-2 pl-6 text-sm focus:border-[var(--kb-brand)] focus:outline-none"
                    style={fieldStyle(Boolean(fieldErrors.name))}
                  />
                </div>
                {fieldErrors.name && (
                  <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-out)' }}>{fieldErrors.name}</p>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }} htmlFor="auth-email">
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-0 top-2.5 h-4 w-4" style={{ color: 'var(--kb-ink-3)' }} />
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
                  className="w-full border-b bg-transparent py-2 pl-6 text-sm focus:border-[var(--kb-brand)] focus:outline-none"
                  style={fieldStyle(Boolean(fieldErrors.email))}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-out)' }}>{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }} htmlFor="auth-password">
                Password
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-0 top-2.5 h-4 w-4" style={{ color: 'var(--kb-ink-3)' }} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                  className="w-full border-b bg-transparent py-2 pl-6 pr-9 text-sm focus:border-[var(--kb-brand)] focus:outline-none"
                  style={fieldStyle(Boolean(fieldErrors.password))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-1 inline-flex h-7 w-7 items-center justify-center rounded transition-colors"
                  style={{ color: 'var(--kb-ink-3)' }}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--kb-out)' }}>{fieldErrors.password}</p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 border-l-4 py-1.5 pl-3 text-xs font-medium"
                style={{ borderColor: 'var(--kb-out-solid)', color: 'var(--kb-out)' }}
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-sm py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: 'var(--kb-brand)' }}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
