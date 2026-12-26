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

export function ChatPanel({
  matchId,
  messages,
  exitingIds,
  user,
  token,
  onRequireAuth,
  onMessageDeleted,
  onToast
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [deletingId, setDeletingId] = useState(null);
  const listEndRef = useRef(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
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
          message: err.message || 'Your message was blocked by moderation.'
        });
      } else if (err.status === 429) {
        const wait = err.retryAfterSeconds || 5;
        setCooldown(wait);
        setErrorBanner({
          type: 'ratelimit',
          message: `Slow down! Max 5 messages per 10 seconds. Wait ${wait}s.`
        });
      } else {
        setErrorBanner({
          type: 'error',
          message: err.message || 'Failed to send message.'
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
        title: 'Message Deleted',
        message: 'Removed for everyone in the chat.'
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
    <section className="kb-card flex h-[540px] flex-col overflow-hidden rounded-2xl">
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{
          backgroundColor: 'var(--kb-surface-elevated)',
          borderColor: 'var(--kb-border)'
        }}
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" style={{ color: 'var(--kb-brand)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
            Live Fan Chat
          </h2>
        </div>
        <span className="text-[11px] font-medium" style={{ color: 'var(--kb-ink-muted)' }}>
          AI Moderated • 5 / 10s
        </span>
      </div>

      {/* Messages */}
      <div className="custom-scroll flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold" style={{ color: 'var(--kb-ink-secondary)' }}>
              No messages yet
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              Cheer your team and start the conversation.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = Boolean(user && String(user.id) === String(msg.userId));
            const canDelete = Boolean(user && (isAdmin || isMine));
            const isExiting = exitingIds?.has(msg.id);

            return (
              <div
                key={msg.id}
                className={`group flex items-start gap-1.5 ${
                  isMine ? 'justify-end' : 'justify-start'
                } ${isExiting ? 'animate-msg-out' : 'animate-msg-in'}`}
              >
                {canDelete && isMine && (
                  <button
                    type="button"
                    disabled={deletingId === msg.id}
                    onClick={() => handleDelete(msg.id)}
                    aria-label="Delete your message"
                    title="Delete message"
                    className="mt-1.5 rounded-lg p-1.5 opacity-60 transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                    style={{ color: 'var(--kb-wicket)' }}
                  >
                    {deletingId === msg.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}

                <div
                  className="max-w-[82%] rounded-2xl border px-3.5 py-2 text-xs leading-relaxed"
                  style={
                    isMine
                      ? {
                          backgroundColor: 'var(--kb-brand-soft)',
                          borderColor: 'var(--kb-brand-border)',
                          color: 'var(--kb-ink)'
                        }
                      : {
                          backgroundColor: 'var(--kb-surface-elevated)',
                          borderColor: 'var(--kb-border)',
                          color: 'var(--kb-ink)'
                        }
                  }
                >
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px]">
                    <span className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                      {isMine ? 'You' : msg.userName}
                    </span>
                    {msg.userRole === 'admin' && (
                      <span
                        className="rounded px-1 py-0.5 text-[9px] font-bold uppercase"
                        style={{
                          backgroundColor: 'var(--kb-six-soft)',
                          color: 'var(--kb-six)'
                        }}
                      >
                        Admin
                      </span>
                    )}
                    <span style={{ color: 'var(--kb-ink-muted)' }}>{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="break-words" style={{ color: 'var(--kb-ink-secondary)' }}>
                    {msg.text}
                  </p>
                </div>

                {canDelete && !isMine && (
                  <button
                    type="button"
                    disabled={deletingId === msg.id}
                    onClick={() => handleDelete(msg.id)}
                    aria-label="Delete message"
                    title="Delete message (Admin)"
                    className="mt-1.5 rounded-lg p-1.5 opacity-60 transition-opacity hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                    style={{ color: 'var(--kb-wicket)' }}
                  >
                    {deletingId === msg.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Error / moderation / rate-limit banner */}
      {errorBanner && (
        <div
          role="alert"
          className="animate-feed-in mx-3 mb-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
          style={
            errorBanner.type === 'ratelimit'
              ? {
                  backgroundColor: 'var(--kb-six-soft)',
                  borderColor: 'var(--kb-six-border)',
                  color: 'var(--kb-six)'
                }
              : {
                  backgroundColor: 'var(--kb-wicket-soft)',
                  borderColor: 'var(--kb-wicket-border)',
                  color: 'var(--kb-wicket)'
                }
          }
        >
          {errorBanner.type === 'ratelimit' ? (
            <Clock className="h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{errorBanner.message}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t p-3"
        style={{
          backgroundColor: 'var(--kb-surface-elevated)',
          borderColor: 'var(--kb-border)'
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
                  ? `Wait ${cooldown}s before sending again…`
                  : 'Write your match reaction…'
                : 'Sign in to join fan chat…'
            }
            disabled={sending || cooldown > 0}
            className="min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-xs transition-colors focus:outline-none disabled:opacity-60 sm:text-sm"
            style={{
              backgroundColor: 'var(--kb-surface)',
              borderColor: 'var(--kb-border-strong)',
              color: 'var(--kb-ink)'
            }}
          />
          <button
            type="submit"
            disabled={sending || cooldown > 0 || (user && !text.trim())}
            aria-label="Send chat message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-opacity hover:opacity-95 disabled:opacity-50"
            style={{ backgroundColor: 'var(--kb-brand)' }}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </section>
  );
}
