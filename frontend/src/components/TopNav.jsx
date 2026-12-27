import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  ChevronDown,
  LogIn,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User,
  Wifi,
  WifiOff,
  RefreshCw
} from 'lucide-react';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'KB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TopNav({
  wsStatus,
  reconnectAttempt,
  user,
  onOpenAuth,
  onLogout,
  onOpenAdmin,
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
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

  const statusText =
    wsStatus === 'live'
      ? 'Live Feed'
      : wsStatus === 'catching_up'
        ? 'Syncing'
        : wsStatus === 'reconnecting'
          ? reconnectAttempt > 1
            ? `Reconnecting (${reconnectAttempt})`
            : 'Reconnecting'
          : wsStatus === 'offline'
            ? 'Offline'
            : 'Connecting';

  const StatusIcon =
    wsStatus === 'offline'
      ? WifiOff
      : wsStatus === 'reconnecting' || wsStatus === 'catching_up'
        ? RefreshCw
        : Wifi;

  const statusColor =
    wsStatus === 'live'
      ? '#6ee7b7'
      : wsStatus === 'offline'
        ? '#fca5a5'
        : '#f6c770';

  return (
    <header
      className="sticky top-0 z-40 h-12 border-b"
      style={{
        backgroundColor: 'var(--kb-stadium-deep)',
        borderColor: 'var(--kb-stadium-line)',
        color: 'var(--kb-stadium-ink)'
      }}
    >
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Editorial Wordmark */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-[11px] font-extrabold"
            style={{ backgroundColor: 'var(--kb-stadium-gold)', color: '#0b1914' }}
            aria-hidden="true"
          >
            K
          </span>
          <span className="font-display truncate text-sm font-extrabold uppercase tracking-[0.06em] text-white">
            Krikbuzz <span style={{ color: 'var(--kb-stadium-gold)' }}>Live</span>
          </span>
          <span
            className="hidden h-3.5 w-px sm:inline-block"
            style={{ backgroundColor: 'var(--kb-stadium-line)' }}
          />
          <span
            role="status"
            aria-live="polite"
            className="hidden items-center gap-1.5 text-[11px] font-medium sm:inline-flex"
            style={{ color: statusColor }}
          >
            {wsStatus === 'live' ? (
              <span
                className="kb-live-dot h-2 w-2 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
            ) : (
              <StatusIcon className="h-3 w-3" strokeWidth={1.75} />
            )}
            <span>{statusText}</span>
          </span>
        </div>

        {/* Right: Utilities */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Compact mobile connection icon */}
          <span
            role="status"
            aria-label={statusText}
            className="inline-flex items-center sm:hidden"
            style={{ color: statusColor }}
          >
            <StatusIcon className="h-3.5 w-3.5" strokeWidth={2} />
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="inline-flex h-7 w-7 items-center justify-center rounded border transition-colors duration-150 hover:bg-white/10"
            style={{
              borderColor: 'var(--kb-stadium-line)',
              color: 'var(--kb-stadium-ink)'
            }}
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Open Admin Controls"
              title="Open Admin Simulator Controls"
              className="inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-bold uppercase tracking-wider transition-colors duration-150 hover:bg-white/10"
              style={{
                borderColor: 'rgba(224, 166, 66, 0.5)',
                backgroundColor: 'rgba(224, 166, 66, 0.14)',
                color: '#f6d28b'
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="inline-flex h-7 items-center gap-1.5 rounded border pl-1 pr-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-white/10"
                style={{ borderColor: 'var(--kb-stadium-line)' }}
              >
                <span
                  className="inline-flex h-5 w-5 items-center justify-center rounded-sm text-[9px] font-bold"
                  style={{
                    backgroundColor: user.role === 'admin' ? 'var(--kb-stadium-gold)' : '#2ea879',
                    color: '#091a14'
                  }}
                >
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-[96px] truncate sm:inline">{user.name}</span>
                <ChevronDown className={`h-3 w-3 opacity-75 transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`} />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-fade absolute right-0 mt-2 w-64 overflow-hidden rounded-lg border p-1.5"
                  style={{
                    backgroundColor: 'var(--kb-paper)',
                    borderColor: 'var(--kb-rule-strong)',
                    boxShadow: 'var(--kb-pop-shadow)',
                    color: 'var(--kb-ink)'
                  }}
                >
                  <div
                    className="mb-1 flex items-center gap-2.5 rounded-md px-3 py-2.5"
                    style={{ backgroundColor: 'var(--kb-tint-soft)' }}
                  >
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[11px] font-bold text-white"
                      style={{
                        backgroundColor: user.role === 'admin' ? 'var(--kb-gold-solid)' : 'var(--kb-brand)'
                      }}
                    >
                      {getInitials(user.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{user.name}</p>
                      <p className="truncate text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                        {user.email}
                      </p>
                      <span
                        className="mt-1 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                        style={
                          user.role === 'admin'
                            ? { backgroundColor: 'var(--kb-gold-soft)', color: 'var(--kb-gold)' }
                            : { backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand-ink)' }
                        }
                      >
                        {user.role === 'admin' ? <ShieldCheck className="h-2.5 w-2.5" /> : <User className="h-2.5 w-2.5" />}
                        {user.role}
                      </span>
                    </div>
                  </div>

                  {user.role === 'admin' && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAdmin?.();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors"
                      style={{ color: 'var(--kb-ink-2)' }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--kb-gold)' }} />
                      <span>Broadcast Admin Console</span>
                    </button>
                  )}

                  {notificationsSupported && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleAlerts();
                      }}
                      className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-medium transition-colors"
                      style={{ color: 'var(--kb-ink-2)' }}
                    >
                      <span className="inline-flex items-center gap-2">
                        {alertsEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                        <span>Wicket Alerts</span>
                      </span>
                      <span
                        className="text-[10px] font-bold uppercase"
                        style={{ color: alertsEnabled ? 'var(--kb-brand-ink)' : 'var(--kb-ink-3)' }}
                      >
                        {alertsEnabled ? 'On' : 'Off'}
                      </span>
                    </button>
                  )}

                  <div className="my-1 border-t" style={{ borderColor: 'var(--kb-rule)' }} />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold"
                    style={{ color: 'var(--kb-out)' }}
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
              className="inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-bold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--kb-stadium-gold)',
                color: '#091a14'
              }}
            >
              <LogIn className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
