import { X, AlertTriangle, CheckCircle2, Info, Zap } from 'lucide-react';

const STYLE_MAP = {
  wicket: {
    container: 'border-rose-500/50 bg-rose-950/90 text-rose-100',
    icon: Zap,
    iconColor: 'text-rose-400'
  },
  error: {
    container: 'border-rose-500/40 bg-slate-900/95 text-rose-200',
    icon: AlertTriangle,
    iconColor: 'text-rose-400'
  },
  success: {
    container: 'border-emerald-500/40 bg-slate-900/95 text-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400'
  },
  info: {
    container: 'border-sky-500/40 bg-slate-900/95 text-sky-100',
    icon: Info,
    iconColor: 'text-sky-400'
  }
};

export function ToastBanner({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-16 z-50 flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 sm:right-5"
    >
      {toasts.map((toast) => {
        const style = STYLE_MAP[toast.type] || STYLE_MAP.info;
        const Icon = style.icon;
        return (
          <div
            key={toast.id}
            className={`animate-ball-in pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md ${style.container}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
            <div className="min-w-0 flex-1 text-xs leading-relaxed">
              {toast.title && <p className="font-bold">{toast.title}</p>}
              <p className="opacity-90">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
