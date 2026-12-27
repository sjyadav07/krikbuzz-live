import { X, AlertTriangle, CheckCircle2, Info, Zap } from 'lucide-react';

function getAccent(type) {
  if (type === 'wicket' || type === 'error') return { color: 'var(--kb-out)', icon: type === 'wicket' ? Zap : AlertTriangle };
  if (type === 'success') return { color: 'var(--kb-brand-ink)', icon: CheckCircle2 };
  return { color: 'var(--kb-gold)', icon: Info };
}

export function ToastBanner({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 lg:bottom-5 lg:left-6"
    >
      {toasts.map((toast) => {
        const { color, icon: Icon } = getAccent(toast.type);
        return (
          <div
            key={toast.id}
            className="animate-reveal pointer-events-auto flex items-start gap-2.5 rounded-md border border-l-4 px-3.5 py-2.5"
            style={{
              backgroundColor: 'var(--kb-paper)',
              borderColor: 'var(--kb-rule-strong)',
              borderLeftColor: color,
              boxShadow: 'var(--kb-pop-shadow)',
              color: 'var(--kb-ink)'
            }}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color }} />
            <div className="min-w-0 flex-1 text-xs leading-relaxed">
              {toast.title && <p className="font-bold">{toast.title}</p>}
              <p style={{ color: 'var(--kb-ink-2)' }}>{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss"
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              style={{ color: 'var(--kb-ink-3)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
