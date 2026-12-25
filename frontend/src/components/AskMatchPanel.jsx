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
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0e1726] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Ask the Match</h2>
            <p className="text-[11px] text-slate-400">
              Strictly grounded in live MongoDB match stats — zero hallucinated numbers
            </p>
          </div>
        </div>
      </div>

      {/* Suggested quick prompts */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => askQuestion(q)}
            className="rounded-full border border-slate-700/80 bg-slate-900/70 px-3 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-200 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input row with Voice button */}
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
              : 'Sign in to ask the AI match analyst…'
          }
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
        />

        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
          title={SpeechRecognitionAPI ? 'Voice Ask the Match' : 'Voice not supported'}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
            listening
              ? 'border-rose-400 bg-rose-500/20 text-rose-300 animate-pulse'
              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <button
          type="submit"
          disabled={loading || (user && question.trim().length < 2)}
          aria-label="Submit question"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Answers list */}
      <div className="space-y-3">
        {loading && (
          <div className="animate-pulse rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="h-3 w-1/3 rounded bg-slate-800" />
            <div className="mt-2 h-3 w-5/6 rounded bg-slate-800" />
            <div className="mt-1.5 h-3 w-2/3 rounded bg-slate-800" />
          </div>
        )}

        {history.length === 0 && !loading ? (
          <div className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
            Tap a suggested question or use the mic to ask anything about this match.
          </div>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="animate-ball-in rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-300">Q: {item.question}</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                  <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
                  {item.source === 'ai' ? 'Groq AI' : 'Verified Stats'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-100 sm:text-[13px]">
                {item.answer}
              </p>
              {item.meta && (
                <p className="mt-2 text-[10px] text-slate-500 tabular-nums">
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
