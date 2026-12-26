import { X, AlertTriangle, CheckCircle2, Info, Zap } from 'lucide-react';

function getToastStyles(type) {
  switch (type) {
    case 'wicket':
      return {
        icon: Zap,
        borderColor: 'var(--kb-wicket-border)',
        iconColor: 'var(--kb-wicket)',
        accentBg: 'var(--kb-wicket-soft)'
      };
    case 'error':
      return {
        icon: AlertTriangle,
        borderColor: 'var(--kb-wicket-border)',
        iconColor: 'var(--kb-wicket)',
        accentBg: 'var(--kb-wicket-soft)'
      };
    case 'success':
      return {
        icon: CheckCircle2,
        borderColor: 'var(--kb-brand-border)',
        iconColor: 'var(--kb-brand)',
        accentBg: 'var(--kb-brand-soft)'
      };
    default:
      return {
        icon: Info,
        borderColor: 'var(--kb-info-border)',
        iconColor: 'var(--kb-info)',
        accentBg: 'var(--kb-info-soft)'
      };
  }
}

export function ToastBanner({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-16 z-50 flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 sm:right-5"
    >
      {toasts.map((toast) => {
        const s = getToastStyles(toast.type);
        const Icon = s.icon;
        return (
          <div
            key={toast.id}
            className="animate-feed-in pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 backdrop-blur-md"
            style={{
              backgroundColor: 'var(--kb-surface)',
              borderColor: s.borderColor,
              boxShadow: 'var(--kb-shadow-pop)',
              color: 'var(--kb-ink)'
            }}
          >
            <span
              className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: s.accentBg, color: s.iconColor }}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1 text-xs leading-relaxed">
              {toast.title && <p className="font-bold">{toast.title}</p>}
              <p style={{ color: 'var(--kb-ink-secondary)' }}>{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
              style={{ color: 'var(--kb-ink-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
