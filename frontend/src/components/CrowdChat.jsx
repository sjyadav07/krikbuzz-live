import { useEffect, useRef, useState } from 'react';
import { Send, Trash2, ShieldAlert, Clock, Loader2, MessageSquare } from 'lucide-react';
import { api } from '../lib/api.js';

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function CrowdChat({
  matchId,
  messages,
  user,
  token,
  standalone = false,
  onRequireAuth,
  onMessageDeleted,
  onToast
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      onRequireAuth?.();
      return;
    }

    const trimmed = text.trim();
    if (!trimmed || sending || cooldown > 0) return;

    setErrorBanner(null);
    setSending(true);
    try {
      await api.postChat(matchId, trimmed, token);
      setText('');
    } catch (err) {
      if (err.status === 422) {
        setErrorBanner({
          type: 'moderation',
          message: err.message || 'Blocked by moderation.'
        });
      } else if (err.status === 429) {
        const wait = err.retryAfterSeconds || 5;
        setCooldown(wait);
        setErrorBanner({
          type: 'ratelimit',
          message: `Slow down — max 5 msgs / 10s. Wait ${wait}s.`
        });
      } else {
        setErrorBanner({
          type: 'error',
          message: err.message || 'Could not send message.'
        });
      }
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId) => {
    setDeletingId(messageId);
    try {
      await api.deleteChat(matchId, messageId, token);
      onMessageDeleted?.(messageId);
      onToast?.({
        type: 'info',
        title: 'Message Removed',
        message: 'Deleted from chat in real time.'
      });
    } catch (err) {
      onToast?.({
        type: 'error',
        title: 'Delete Failed',
        message: err.message
      });
    } finally {
      setDeletingId(null);
    }
  };

  const isAdmin = user?.role === 'admin';

  return (
    <section
      className={
        standalone
          ? 'mx-auto flex h-[calc(100vh-280px)] min-h-[420px] max-w-2xl flex-col border-x'
          : 'flex h-full min-h-0 flex-col'
      }
      style={standalone ? { borderColor: 'var(--kb-rule)', backgroundColor: 'var(--kb-paper)' } : undefined}
    >
      {/* Header strip */}
      <div
        className="flex shrink-0 items-center justify-between border-b px-4 py-2.5"
        style={{ borderColor: 'var(--kb-rule)' }}
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.65} style={{ color: 'var(--kb-brand-ink)' }} />
          <h3
            className="text-[11px] font-bold uppercase tracking-[0.14em]"
            style={{ color: 'var(--kb-ink)' }}
          >
            Live Crowd
          </h3>
        </div>
        <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }}>
          {messages.length} msgs · 5 / 10s
        </span>
      </div>

      {/* Flat open community stream (NO cramped bubble boxes) */}
      <div className="custom-scroll flex-1 divide-y overflow-y-auto" style={{ borderColor: 'var(--kb-rule)' }}>
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <MessageSquare className="h-5 w-5 opacity-35" strokeWidth={1.65} style={{ color: 'var(--kb-ink-3)' }} />
            <p className="font-display mt-2.5 text-sm font-bold" style={{ color: 'var(--kb-ink-2)' }}>
              No chatter yet
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
              Share your prediction or cheer for your team.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = Boolean(user && String(user.id) === String(msg.userId));
            const canDelete = Boolean(user && (isAdmin || isMine));

            return (
              <div
                key={msg.id}
                className="animate-reveal group flex items-start justify-between gap-2 px-4 py-2.5 text-[13px] transition-colors"
                style={{
                  borderColor: 'var(--kb-rule)',
                  borderLeft: isMine ? '3px solid var(--kb-brand)' : '3px solid transparent',
                  backgroundColor: isMine ? 'var(--kb-brand-soft)' : 'transparent'
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                      {isMine ? 'You' : msg.userName}
                    </span>
                    {msg.userRole === 'admin' && (
                      <span
                        className="rounded-sm px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                        style={{ backgroundColor: 'var(--kb-gold-soft)', color: 'var(--kb-gold)' }}
                      >
                        Admin
                      </span>
                    )}
                    <span className="tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words leading-snug" style={{ color: 'var(--kb-ink-2)' }}>
                    {msg.text}
                  </p>
                </div>

                {canDelete && (
                  <button
                    type="button"
                    disabled={deletingId === msg.id}
                    onClick={() => handleDelete(msg.id)}
                    aria-label="Delete message"
                    title={isMine ? 'Delete your message' : 'Delete message (Admin)'}
                    className="mt-0.5 shrink-0 rounded p-1 opacity-60 transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                    style={{ color: 'var(--kb-out)' }}
                  >
                    {deletingId === msg.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Moderation / Rate limit alert */}
      {errorBanner && (
        <div
          role="alert"
          className="animate-fade flex items-center gap-2 border-t px-4 py-2 text-xs font-medium"
          style={
            errorBanner.type === 'ratelimit'
              ? {
                  backgroundColor: 'var(--kb-gold-soft)',
                  borderColor: 'var(--kb-gold-line)',
                  color: 'var(--kb-gold)'
                }
              : {
                  backgroundColor: 'var(--kb-out-soft)',
                  borderColor: 'var(--kb-out-line)',
                  color: 'var(--kb-out)'
                }
          }
        >
          {errorBanner.type === 'ratelimit' ? (
            <Clock className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{errorBanner.message}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="shrink-0 border-t p-3"
        style={{
          borderColor: 'var(--kb-rule)',
          backgroundColor: 'var(--kb-tint-soft)'
        }}
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              user
                ? cooldown > 0
                  ? `Wait ${cooldown}s…`
                  : 'Write to the crowd…'
                : 'Sign in to post…'
            }
            disabled={sending || cooldown > 0}
            className="min-w-0 flex-1 border-b bg-transparent px-1 py-1.5 text-sm focus:border-[var(--kb-brand)] focus:outline-none disabled:opacity-60"
            style={{
              borderColor: 'var(--kb-rule-strong)',
              color: 'var(--kb-ink)'
            }}
          />
          <button
            type="submit"
            disabled={sending || cooldown > 0 || (user && !text.trim())}
            aria-label="Send message"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: 'var(--kb-brand)' }}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" strokeWidth={1.65} />}
          </button>
        </div>
      </form>
    </section>
  );
}
