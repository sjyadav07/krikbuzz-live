import { useRef, useState } from 'react';
import { Mic, MicOff, ArrowRight, Loader2, MessageSquareQuote } from 'lucide-react';
import { api } from '../lib/api.js';

const PROMPTS = [
  'Who is the top scorer right now?',
  'Who has the best bowling figures?',
  'What is the current run rate?',
  'Summarize the last 6 deliveries',
  'List the fall of wickets'
];

export function AnalystDesk({ matchId, user, token, onRequireAuth }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const recRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const toggleVoice = () => {
    if (!SpeechRecognitionAPI) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    setError('');
    const rec = new SpeechRecognitionAPI();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) setQuestion(transcript);
    };
    rec.onerror = () => {
      setListening(false);
      setError('Could not capture voice. Try again or type your question.');
    };
    rec.onend = () => setListening(false);

    recRef.current = rec;
    rec.start();
  };

  const ask = async (rawQ) => {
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
      setError(err.message || 'Could not retrieve answer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Editorial Prompt Header */}
      <div>
        <p
          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: 'var(--kb-brand-ink)' }}
        >
          <MessageSquareQuote className="h-3.5 w-3.5" strokeWidth={1.65} />
          Match Analyst · Verified Stats Only
        </p>
        <h2
          className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl"
          style={{ color: 'var(--kb-ink)' }}
        >
          Ask the Match Analyst
        </h2>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--kb-ink-3)' }}>
          Every answer is grounded solely in persisted ball-by-ball statistics from MongoDB. Out-of-scope questions are declined.
        </p>

        {/* Clean broadsheet input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="mt-6 flex items-center gap-2 border-b-2 pb-2"
          style={{ borderColor: 'var(--kb-ink)' }}
        >
          <input
            type="text"
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              user
                ? listening
                  ? 'Listening… speak your question'
                  : 'Ask about scores, batters, bowlers, run rate, wickets…'
                : 'Sign in to ask the analyst…'
            }
            className="min-w-0 flex-1 bg-transparent py-1.5 text-base focus:outline-none"
            style={{ color: 'var(--kb-ink)' }}
          />

          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            title={SpeechRecognitionAPI ? 'Speak your question' : 'Voice not supported'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors"
            style={
              listening
                ? {
                    backgroundColor: 'var(--kb-out-soft)',
                    borderColor: 'var(--kb-out-line)',
                    color: 'var(--kb-out)'
                  }
                : {
                    borderColor: 'var(--kb-rule-strong)',
                    color: 'var(--kb-ink-2)'
                  }
            }
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <button
            type="submit"
            disabled={loading || (user && question.trim().length < 2)}
            aria-label="Submit question"
            className="inline-flex h-9 items-center gap-1.5 rounded-sm px-4 text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-45"
            style={{ backgroundColor: 'var(--kb-brand)' }}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>Ask</span><ArrowRight className="h-3.5 w-3.5" /></>}
          </button>
        </form>

        {/* Suggested prompts */}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          {PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => ask(q)}
              className="border-b border-dashed pb-0.5 text-xs font-medium transition-colors hover:opacity-80 disabled:opacity-40"
              style={{
                borderColor: 'var(--kb-rule-strong)',
                color: 'var(--kb-ink-2)'
              }}
            >
              {q}
            </button>
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 border-l-4 py-1.5 pl-3 text-xs font-medium"
            style={{ borderColor: 'var(--kb-out-solid)', color: 'var(--kb-out)' }}
          >
            {error}
          </p>
        )}
      </div>

      {/* Analyst Briefings */}
      <div className="space-y-6">
        {loading && (
          <div className="border-l-4 py-2 pl-4 text-xs" style={{ borderColor: 'var(--kb-brand)', color: 'var(--kb-ink-3)' }}>
            Reading persisted match records…
          </div>
        )}

        {history.length === 0 && !loading ? (
          <p className="border-t pt-8 text-center text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
            Select a question above or tap the microphone to query live match data.
          </p>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="animate-reveal border-l-4 py-1 pl-5"
              style={{ borderColor: 'var(--kb-brand)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                  {item.question}
                </h3>
                <span
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: 'var(--kb-brand-ink)' }}
                >
                  {item.source === 'ai' ? 'Groq AI' : 'Verified Stats'}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
                {item.answer}
              </p>
              {item.meta && (
                <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
                  Cited snapshot: {item.meta.battingTeam} {item.meta.score} ({item.meta.overs} ov) · ball #{item.meta.lastSeq}
                </p>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
