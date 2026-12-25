import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Trophy,
  MessageSquare,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { DEFAULT_MATCH_ID } from './lib/config.js';
import { api, loadCachedScoreboard, saveCachedScoreboard } from './lib/api.js';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import { Header } from './components/Header.jsx';
import { ScoreHero } from './components/ScoreHero.jsx';
import { CommentaryFeed } from './components/CommentaryFeed.jsx';
import { PredictionsPanel } from './components/PredictionsPanel.jsx';
import { ChatPanel } from './components/ChatPanel.jsx';
import { AskMatchPanel } from './components/AskMatchPanel.jsx';
import { AdminPanel } from './components/AdminPanel.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { ToastBanner } from './components/ToastBanner.jsx';

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';
const MAX_BALLS_IN_MEMORY = 300;
const MAX_CHAT_IN_MEMORY = 120;

export default function App() {
  const matchId = DEFAULT_MATCH_ID;

  const [activeTab, setActiveTab] = useState('live');
  const [authOpen, setAuthOpen] = useState(false);

  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [scoreboard, setScoreboard] = useState(() => loadCachedScoreboard(matchId)?.scoreboard || null);
  const [cachedOffline, setCachedOffline] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const [balls, setBalls] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [mySummary, setMySummary] = useState({ totalPoints: 0, correctCount: 0, pendingCount: 0 });
  const [chatMessages, setChatMessages] = useState([]);
  const [toasts, setToasts] = useState([]);

  const notificationsSupported =
    typeof window !== 'undefined' && 'Notification' in window;
  const [alertsEnabled, setAlertsEnabled] = useState(
    () =>
      notificationsSupported &&
      Notification.permission === 'granted' &&
      localStorage.getItem('krikbuzz_wicket_alerts') === 'true'
  );

  // Ref tracks highest seq received so WebSocket reconnect always sends ?since=<lastSeq>
  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ id, ...toast }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5_000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mergeBall = useCallback((ball) => {
    if (!ball || !Number.isInteger(ball.seq)) return;

    if (ball.seq > lastSeqRef.current) {
      lastSeqRef.current = ball.seq;
    }

    if (seenSeqsRef.current.has(ball.seq)) {
      // Update commentary if a newer version arrived
      setBalls((prev) =>
        prev.map((existing) =>
          existing.seq === ball.seq ? { ...existing, ...ball } : existing
        )
      );
      return;
    }

    seenSeqsRef.current.add(ball.seq);
    setBalls((prev) => {
      const next = [...prev, ball].sort((a, b) => a.seq - b.seq);
      return next.length > MAX_BALLS_IN_MEMORY ? next.slice(-MAX_BALLS_IN_MEMORY) : next;
    });
  }, []);

  const refreshMyPredictions = useCallback(async (activeToken) => {
    if (!activeToken) {
      setMyPredictions([]);
      setMySummary({ totalPoints: 0, correctCount: 0, pendingCount: 0 });
      return;
    }
    try {
      const res = await api.getMyPredictions(matchId, activeToken);
      setMyPredictions(res.predictions || []);
      setMySummary(res.summary || { totalPoints: 0, correctCount: 0, pendingCount: 0 });
    } catch {
      // Ignore silent refresh errors
    }
  }, [matchId]);

  const handleWsEvent = useCallback(
    (event) => {
      switch (event.type) {
        case 'ball':
          mergeBall(event);
          break;

        case 'commentary_update':
          setBalls((prev) =>
            prev.map((b) =>
              b.seq === event.seq
                ? {
                    ...b,
                    commentary: event.commentary,
                    commentaryStatus: event.source || 'ai'
                  }
                : b
            )
          );
          break;

        case 'scoreboard':
          if (event.scoreboard) {
            setScoreboard(event.scoreboard);
            setCachedOffline(false);
            saveCachedScoreboard(matchId, event.scoreboard);
            if ((event.scoreboard.lastSeq || 0) > lastSeqRef.current) {
              lastSeqRef.current = event.scoreboard.lastSeq;
            }
            // Clear summaries list when a fresh cycle starts with no summaries
            if (!event.scoreboard.inningsSummaries?.length && event.scoreboard.runs === 0) {
              setSummaries([]);
            }
          }
          break;

        case 'wicket_alert': {
          const title = `WICKET! ${event.player}`;
          const message = `${event.wicketType || 'out'} b ${event.bowler} • ${event.battingTeam} ${event.score} (${event.overDisplay})`;
          pushToast({ type: 'wicket', title, message });

          if (
            alertsEnabled &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(title, {
                body: message,
                icon: '/icon.svg',
                tag: `wicket-${event.seq}`
              });
            } catch {
              // Ignore browser notification errors
            }
          }
          break;
        }

        case 'chat':
          if (event.message) {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === event.message.id)) return prev;
              const next = [...prev, event.message];
              return next.length > MAX_CHAT_IN_MEMORY
                ? next.slice(-MAX_CHAT_IN_MEMORY)
                : next;
            });
          }
          break;

        case 'chat_deleted':
          if (event.messageId) {
            setChatMessages((prev) => prev.filter((m) => m.id !== event.messageId));
          }
          break;

        case 'prediction_result':
          if (Array.isArray(event.leaderboard)) {
            setLeaderboard(event.leaderboard);
          }
          if (token) {
            refreshMyPredictions(token);
          }
          pushToast({
            type: 'info',
            title: `Over ${event.over} Scored (${event.actualRuns} runs)`,
            message: `Winning bucket: ${event.actualBucket}`
          });
          break;

        case 'innings_summary':
          if (event.summary) {
            setSummaries((prev) => {
              const filtered = prev.filter((s) => s.innings !== event.summary.innings);
              return [...filtered, event.summary].sort((a, b) => a.innings - b.innings);
            });
          }
          break;

        default:
          break;
      }
    },
    [alertsEnabled, matchId, mergeBall, pushToast, refreshMyPredictions, token]
  );

  // Initial REST hydration (works alongside PWA offline cache)
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const [sbRes, lbRes, chatRes, sumRes] = await Promise.all([
          api.getScoreboard(matchId),
          api.getLeaderboard(matchId),
          api.getChat(matchId, 60),
          api.getSummaries(matchId)
        ]);

        if (!active) return;
        if (sbRes.scoreboard) {
          setScoreboard(sbRes.scoreboard);
          saveCachedScoreboard(matchId, sbRes.scoreboard);
          setCachedOffline(false);
        }
        setLeaderboard(lbRes.leaderboard || []);
        setChatMessages(chatRes.messages || []);
        setSummaries(sumRes.summaries || []);
      } catch {
        if (!active) return;
        const cached = loadCachedScoreboard(matchId);
        if (cached?.scoreboard) {
          setScoreboard(cached.scoreboard);
          setCachedOffline(true);
        }
      } finally {
        if (active) setInitialLoading(false);
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [matchId]);

  // Verify stored JWT silently on boot & fetch user predictions
  useEffect(() => {
    if (!token) {
      setMyPredictions([]);
      return;
    }

    api
      .me(token)
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        }
        refreshMyPredictions(token);
      })
      .catch((err) => {
        if (err.status === 401) {
          setToken('');
          setUser(null);
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
        }
      });
  }, [token, refreshMyPredictions]);

  // Live WebSocket connection with zero-gap replay
  const { status: wsStatus, reconnectAttempt } = useMatchSocket({
    matchId,
    lastSeqRef,
    onEvent: handleWsEvent
  });

  const handleAuthSuccess = ({ token: newToken, user: newUser }) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    pushToast({
      type: 'success',
      title: `Welcome, ${newUser.name}!`,
      message: newUser.role === 'admin' ? 'Admin controls unlocked.' : 'Ready to predict & chat.'
    });
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    setMyPredictions([]);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    if (activeTab === 'admin') setActiveTab('live');
    pushToast({ type: 'info', message: 'Signed out.' });
  };

  const handleToggleAlerts = async () => {
    if (!notificationsSupported) return;

    if (alertsEnabled) {
      setAlertsEnabled(false);
      localStorage.setItem('krikbuzz_wicket_alerts', 'false');
      pushToast({ type: 'info', message: 'Wicket notifications disabled.' });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setAlertsEnabled(true);
      localStorage.setItem('krikbuzz_wicket_alerts', 'true');
      pushToast({
        type: 'success',
        title: 'Wicket Alerts ON',
        message: 'You will get a browser notification whenever a wicket falls.'
      });
    } else {
      pushToast({
        type: 'error',
        title: 'Permission Blocked',
        message: 'Allow notifications in your browser settings to enable wicket alerts.'
      });
    }
  };

  const handleAdminAction = (res) => {
    if (res?.action === 'reset' && res?.hardReset) {
      lastSeqRef.current = 0;
      seenSeqsRef.current.clear();
      setBalls([]);
      setSummaries([]);
      setMyPredictions([]);
      setLeaderboard([]);
    }
    if (res?.scoreboard) {
      setScoreboard(res.scoreboard);
      saveCachedScoreboard(matchId, res.scoreboard);
    }
  };

  const isAdmin = user?.role === 'admin';
  const tabs = [
    { id: 'live', label: 'Live', icon: Activity },
    { id: 'predict', label: 'Predict', icon: Trophy },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'ask', label: 'Ask AI', icon: Sparkles },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck }] : [])
  ];

  return (
    <div className="min-h-screen bg-[#070d17] text-slate-100">
      <Header
        wsStatus={wsStatus}
        reconnectAttempt={reconnectAttempt}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        alertsEnabled={alertsEnabled}
        onToggleAlerts={handleToggleAlerts}
        notificationsSupported={notificationsSupported}
      />

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />

      <main className="mx-auto max-w-5xl space-y-4 px-3 pb-24 pt-4 sm:px-5 sm:pb-10">
        <ScoreHero
          scoreboard={scoreboard}
          cachedOffline={cachedOffline || wsStatus === 'offline'}
          isLoading={initialLoading}
        />

        {/* Desktop / Tablet tab bar */}
        <nav
          aria-label="Match sections"
          className="hidden items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-[#0e1726] p-1.5 sm:flex"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active section content */}
        {activeTab === 'live' && (
          <CommentaryFeed
            balls={balls}
            scoreboard={scoreboard}
            summaries={summaries}
          />
        )}

        {activeTab === 'predict' && (
          <PredictionsPanel
            matchId={matchId}
            scoreboard={scoreboard}
            user={user}
            token={token}
            myPredictions={myPredictions}
            mySummary={mySummary}
            leaderboard={leaderboard}
            onPredictionSubmitted={(pred) => {
              setMyPredictions((prev) => [pred, ...prev]);
              setMySummary((prev) => ({
                ...prev,
                pendingCount: (prev.pendingCount || 0) + 1
              }));
              api.getLeaderboard(matchId).then((res) => setLeaderboard(res.leaderboard || [])).catch(() => {});
            }}
            onRequireAuth={() => setAuthOpen(true)}
            onToast={pushToast}
          />
        )}

        {activeTab === 'chat' && (
          <ChatPanel
            matchId={matchId}
            messages={chatMessages}
            user={user}
            token={token}
            onRequireAuth={() => setAuthOpen(true)}
            onMessageDeleted={(id) =>
              setChatMessages((prev) => prev.filter((m) => m.id !== id))
            }
            onToast={pushToast}
          />
        )}

        {activeTab === 'ask' && (
          <AskMatchPanel
            matchId={matchId}
            user={user}
            token={token}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminPanel
            matchId={matchId}
            token={token}
            scoreboard={scoreboard}
            onActionComplete={handleAdminAction}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-[#070d17]/95 backdrop-blur-xl sm:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-1 pt-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-semibold transition ${
                  active ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
