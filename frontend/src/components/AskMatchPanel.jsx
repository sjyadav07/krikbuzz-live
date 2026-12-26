import { useRef, useState } from 'react';
import { Sparkles, Mic, MicOff, Send, Loader2, Bot } from 'lucide-react';
import { api } from '../lib/api.js';

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who is the best bowler?',
  'What is the current run rate?',
  'Show the last 6 balls',
  'What is the fall of wickets?'
];

export function AskMatchPanel({ matchId, user, token, onRequireAuth }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const toggleVoice = () => {
    if (!SpeechRecognitionAPI) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setError('');
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        setQuestion(transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setError('Could not capture voice. Please try speaking again or type your question.');
    };
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const askQuestion = async (rawQ) => {
    if (!user || !token) {
      onRequireAuth?.();
      return;
    }

    const q = String(rawQ ?? question).trim();
    if (q.length < 2 || loading) return;

    setError('');
    setLoading(true);

    try {
      const res = await api.askMatch(matchId, q, token);
      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          question: q,
          answer: res.answer,
          source: res.source || 'fallback',
          meta: res.meta || null
        },
        ...prev
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Failed to get match answer');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    askQuestion(question);
  };

  return (
    <section className="kb-card space-y-4 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand)' }}
        >
          <Bot className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
            Ask the Match
          </h2>
          <p className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
            Grounded strictly in verified MongoDB match stats — zero hallucinated numbers
          </p>
        </div>
      </div>

      {/* Quick suggestions */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => askQuestion(q)}
            className="rounded-full border px-3 py-1 text-[11px] font-medium transition-colors disabled:opacity-50"
            style={{
              backgroundColor: 'var(--kb-surface-elevated)',
              borderColor: 'var(--kb-border)',
              color: 'var(--kb-ink-secondary)'
            }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input row with Voice mic */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            user
              ? listening
                ? 'Listening… speak your question'
                : 'Ask about score, top scorer, wickets, extras…'
              : 'Sign in to ask the match analyst…'
          }
          className="min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-xs transition-colors focus:outline-none sm:text-sm"
          style={{
            backgroundColor: 'var(--kb-surface-elevated)',
            borderColor: 'var(--kb-border-strong)',
            color: 'var(--kb-ink)'
          }}
        />

        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
          title={SpeechRecognitionAPI ? 'Voice Ask the Match' : 'Voice not supported'}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            listening ? 'animate-pulse' : ''
          }`}
          style={
            listening
              ? {
                  backgroundColor: 'var(--kb-wicket-soft)',
                  borderColor: 'var(--kb-wicket-border)',
                  color: 'var(--kb-wicket)'
                }
              : {
                  backgroundColor: 'var(--kb-surface-elevated)',
                  borderColor: 'var(--kb-border-strong)',
                  color: 'var(--kb-ink-secondary)'
                }
          }
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <button
          type="submit"
          disabled={loading || (user && question.trim().length < 2)}
          aria-label="Submit question"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          style={{ backgroundColor: 'var(--kb-brand)' }}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>

      {error && (
        <div
          className="rounded-xl border px-3 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--kb-wicket-soft)',
            borderColor: 'var(--kb-wicket-border)',
            color: 'var(--kb-wicket)'
          }}
        >
          {error}
        </div>
      )}

      {/* Answers */}
      <div className="space-y-3">
        {loading && (
          <div
            className="animate-pulse rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--kb-surface-elevated)',
              borderColor: 'var(--kb-border)'
            }}
          >
            <div className="h-3 w-1/3 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
            <div className="mt-2 h-3 w-5/6 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
            <div className="mt-1.5 h-3 w-2/3 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
          </div>
        )}

        {history.length === 0 && !loading ? (
          <div
            className="rounded-xl border border-dashed py-8 text-center text-xs"
            style={{
              borderColor: 'var(--kb-border-strong)',
              color: 'var(--kb-ink-muted)'
            }}
          >
            Tap a quick prompt or use the microphone to ask anything about this match.
          </div>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="animate-feed-in rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--kb-surface-elevated)',
                borderColor: 'var(--kb-border)'
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold" style={{ color: 'var(--kb-brand-ink)' }}>
                  Q: {item.question}
                </p>
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                  style={{
                    backgroundColor: 'var(--kb-surface)',
                    borderColor: 'var(--kb-border)',
                    color: 'var(--kb-ink-secondary)'
                  }}
                >
                  <Sparkles className="h-2.5 w-2.5" style={{ color: 'var(--kb-brand)' }} />
                  {item.source === 'ai' ? 'Groq AI' : 'Verified Stats'}
                </span>
              </div>
              <p
                className="mt-2 text-xs leading-relaxed sm:text-[13px]"
                style={{ color: 'var(--kb-ink)' }}
              >
                {item.answer}
              </p>
              {item.meta && (
                <p
                  className="mt-2 text-[10px] tabular-nums"
                  style={{ color: 'var(--kb-ink-muted)' }}
                >
                  Snapshot: {item.meta.battingTeam} {item.meta.score} ({item.meta.overs} ov) • seq #{item.meta.lastSeq}
                </p>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
}
