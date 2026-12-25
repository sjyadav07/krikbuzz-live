import { Bell, BellOff, LogIn, LogOut, ShieldCheck, Radio, WifiOff, RefreshCw } from 'lucide-react';

const STATUS_META = {
  live: {
    label: 'Live',
    dotClass: 'bg-emerald-400 animate-pulse',
    pillClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    icon: Radio
  },
  catching_up: {
    label: 'Catching up…',
    dotClass: 'bg-amber-400 animate-pulse',
    pillClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    icon: RefreshCw
  },
  connecting: {
    label: 'Connecting…',
    dotClass: 'bg-sky-400 animate-pulse',
    pillClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    icon: RefreshCw
  },
  reconnecting: {
    label: 'Reconnecting…',
    dotClass: 'bg-amber-400 animate-ping',
    pillClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    icon: RefreshCw
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-rose-400',
    pillClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    icon: WifiOff
  }
};

export function Header({
  wsStatus,
  reconnectAttempt,
  user,
  onOpenAuth,
  onLogout,
  alertsEnabled,
  onToggleAlerts,
  notificationsSupported
}) {
  const meta = STATUS_META[wsStatus] || STATUS_META.connecting;
  const label =
    wsStatus === 'reconnecting' && reconnectAttempt > 1
      ? `Reconnecting (${reconnectAttempt})…`
      : meta.label;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070d17]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 shadow-lg shadow-rose-950/50">
            <span className="h-3 w-3 rounded-full border-2 border-dashed border-rose-100" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
              Krikbuzz <span className="text-emerald-400">Live</span>
            </h1>
            <p className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-400 sm:block">
              Real-time AI Match Centre
            </p>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex shrink-0 items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${meta.pillClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
            <span>{label}</span>
          </span>

          {notificationsSupported && (
            <button
              type="button"
              onClick={onToggleAlerts}
              aria-label={alertsEnabled ? 'Disable wicket notifications' : 'Enable wicket notifications'}
              title={alertsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                alertsEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700/80 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {alertsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-1.5">
              <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-xs sm:flex">
                {user.role === 'admin' && (
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                )}
                <span className="max-w-[110px] truncate font-medium text-slate-200">
                  {user.name}
                </span>
                {user.role === 'admin' && (
                  <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                    Admin
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
