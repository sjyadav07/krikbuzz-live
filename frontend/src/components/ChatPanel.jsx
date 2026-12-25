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
  user,
  token,
  onRequireAuth,
  onMessageDeleted,
  onToast
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null); // { type: 'moderation'|'ratelimit'|'error', message }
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
        title: 'Message Removed',
        message: 'Message deleted by admin.'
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
    <section className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0e1726]">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-white">Live Fan Chat</h2>
        </div>
        <span className="text-[11px] text-slate-400">AI Moderated • 5 msgs / 10s</span>
      </div>

      {/* Messages area */}
      <div className="custom-scroll flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-300">No messages yet</p>
            <p className="mt-1 text-xs text-slate-500">Cheer your team and start the chat!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = user && String(user.id) === String(msg.userId);
            return (
              <div
                key={msg.id}
                className={`group flex items-start gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    isMine
                      ? 'bg-emerald-600/25 border border-emerald-500/30 text-emerald-50'
                      : 'bg-slate-800/80 border border-slate-700/60 text-slate-100'
                  }`}
                >
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px]">
                    <span className="font-bold text-slate-200">{msg.userName}</span>
                    {msg.userRole === 'admin' && (
                      <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        Admin
                      </span>
                    )}
                    <span className="text-slate-500">{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="break-words">{msg.text}</p>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    disabled={deletingId === msg.id}
                    onClick={() => handleDelete(msg.id)}
                    aria-label="Delete message"
                    title="Delete message (Admin)"
                    className="mt-1 rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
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
          className={`mx-3 mb-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
            errorBanner.type === 'moderation'
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              : errorBanner.type === 'ratelimit'
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                : 'border-slate-700 bg-slate-800 text-slate-200'
          }`}
        >
          {errorBanner.type === 'ratelimit' ? (
            <Clock className="h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{errorBanner.message}</span>
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSend} className="border-t border-slate-800 bg-slate-900/50 p-3">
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
                  : 'Drop your match reaction…'
                : 'Sign in to join fan chat…'
            }
            disabled={sending || cooldown > 0}
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-60 sm:text-sm"
          />
          <button
            type="submit"
            disabled={sending || cooldown > 0 || (user && !text.trim())}
            aria-label="Send chat message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </section>
  );
}
