import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  LogIn,
  LogOut,
  ShieldCheck,
  Sun,
  Moon,
  ChevronDown,
  User
} from 'lucide-react';

const STATUS_META = {
  live: {
    label: 'Live',
    dotStyle: { backgroundColor: 'var(--kb-brand)' },
    pulse: true,
    pillStyle: {
      color: 'var(--kb-brand-ink)',
      backgroundColor: 'var(--kb-brand-soft)',
      borderColor: 'var(--kb-brand-border)'
    }
  },
  catching_up: {
    label: 'Catching up…',
    dotStyle: { backgroundColor: 'var(--kb-six)' },
    pulse: true,
    pillStyle: {
      color: 'var(--kb-six)',
      backgroundColor: 'var(--kb-six-soft)',
      borderColor: 'var(--kb-six-border)'
    }
  },
  connecting: {
    label: 'Connecting…',
    dotStyle: { backgroundColor: 'var(--kb-info)' },
    pulse: true,
    pillStyle: {
      color: 'var(--kb-info)',
      backgroundColor: 'var(--kb-info-soft)',
      borderColor: 'var(--kb-info-border)'
    }
  },
  reconnecting: {
    label: 'Reconnecting…',
    dotStyle: { backgroundColor: 'var(--kb-six)' },
    pulse: true,
    pillStyle: {
      color: 'var(--kb-six)',
      backgroundColor: 'var(--kb-six-soft)',
      borderColor: 'var(--kb-six-border)'
    }
  },
  offline: {
    label: 'Offline',
    dotStyle: { backgroundColor: 'var(--kb-wicket)' },
    pulse: false,
    pillStyle: {
      color: 'var(--kb-wicket)',
      backgroundColor: 'var(--kb-wicket-soft)',
      borderColor: 'var(--kb-wicket-border)'
    }
  }
};

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Header({
  wsStatus,
  reconnectAttempt,
  user,
  onOpenAuth,
  onLogout,
  alertsEnabled,
  onToggleAlerts,
  notificationsSupported,
  theme,
  onToggleTheme
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const meta = STATUS_META[wsStatus] || STATUS_META.connecting;
  const label =
    wsStatus === 'reconnecting' && reconnectAttempt > 1
      ? `Retry ${reconnectAttempt}…`
      : meta.label;

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200"
      style={{
        backgroundColor: 'var(--kb-header)',
        borderColor: 'var(--kb-border)'
      }}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-5">
        {/* Broadcast brand mark */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--kb-brand)' }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M7.5 6.5c2.2 3.2 2.2 7.8 0 11" strokeDasharray="2.2 2.2" />
              <path d="M16.5 6.5c-2.2 3.2-2.2 7.8 0 11" strokeDasharray="2.2 2.2" />
            </svg>
          </div>
          <div className="min-w-0 leading-none">
            <h1 className="truncate text-[15px] font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Krikbuzz <span style={{ color: 'var(--kb-brand)' }}>Live</span>
            </h1>
            <p
              className="mt-0.5 hidden text-[10px] font-medium uppercase tracking-[0.14em] sm:block"
              style={{ color: 'var(--kb-ink-muted)' }}
            >
              Match Centre
            </p>
          </div>
        </div>

        {/* Right utility controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Live connection status pill */}
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
            style={meta.pillStyle}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${meta.pulse ? 'animate-pulse' : ''}`}
              style={meta.dotStyle}
            />
            <span className="hidden xs:inline sm:inline">{label}</span>
          </span>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
            style={{
              backgroundColor: 'var(--kb-surface)',
              borderColor: 'var(--kb-border)',
              color: 'var(--kb-ink-secondary)'
            }}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Wicket notification toggle */}
          {notificationsSupported && (
            <button
              type="button"
              onClick={onToggleAlerts}
              aria-label={alertsEnabled ? 'Disable wicket notifications' : 'Enable wicket notifications'}
              title={alertsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
              style={
                alertsEnabled
                  ? {
                      backgroundColor: 'var(--kb-brand-soft)',
                      borderColor: 'var(--kb-brand-border)',
                      color: 'var(--kb-brand-ink)'
                    }
                  : {
                      backgroundColor: 'var(--kb-surface)',
                      borderColor: 'var(--kb-border)',
                      color: 'var(--kb-ink-muted)'
                    }
              }
            >
              {alertsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            </button>
          )}

          {/* Account menu or Sign In */}
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border pl-1 pr-2 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--kb-surface)',
                  borderColor: menuOpen ? 'var(--kb-border-strong)' : 'var(--kb-border)',
                  color: 'var(--kb-ink)'
                }}
              >
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{
                    backgroundColor: user.role === 'admin' ? 'var(--kb-six)' : 'var(--kb-brand)'
                  }}
                >
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-[96px] truncate sm:inline">{user.name}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                  style={{ color: 'var(--kb-ink-muted)' }}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-modal-dialog absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border p-1.5"
                  style={{
                    backgroundColor: 'var(--kb-surface)',
                    borderColor: 'var(--kb-border-strong)',
                    boxShadow: 'var(--kb-shadow-pop)'
                  }}
                >
                  <div
                    className="mb-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2"
                    style={{ backgroundColor: 'var(--kb-surface-elevated)' }}
                  >
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{
                        backgroundColor: user.role === 'admin' ? 'var(--kb-six)' : 'var(--kb-brand)'
                      }}
                    >
                      {getInitials(user.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold" style={{ color: 'var(--kb-ink)' }}>
                        {user.name}
                      </p>
                      <p className="truncate text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                        {user.email}
                      </p>
                      <span
                        className="mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                        style={
                          user.role === 'admin'
                            ? {
                                backgroundColor: 'var(--kb-six-soft)',
                                color: 'var(--kb-six)'
                              }
                            : {
                                backgroundColor: 'var(--kb-brand-soft)',
                                color: 'var(--kb-brand-ink)'
                              }
                        }
                      >
                        {user.role === 'admin' ? (
                          <ShieldCheck className="h-2.5 w-2.5" />
                        ) : (
                          <User className="h-2.5 w-2.5" />
                        )}
                        {user.role}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:opacity-90"
                    style={{ color: 'var(--kb-wicket)' }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors"
              style={{ backgroundColor: 'var(--kb-brand)' }}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
