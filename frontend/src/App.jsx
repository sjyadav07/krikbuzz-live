import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Radio,
  ListOrdered,
  BarChart3,
  History,
  Trophy,
  MessageSquare,
  MessageSquareQuote,
  ShieldCheck
} from 'lucide-react';
import { DEFAULT_MATCH_ID } from './lib/config.js';
import { api, loadCachedScoreboard, saveCachedScoreboard } from './lib/api.js';
import { useMatchSocket } from './hooks/useMatchSocket.js';
import { TopNav } from './components/TopNav.jsx';
import { MatchBroadcastBand } from './components/MatchBroadcastBand.jsx';
import { EditorialCommentary } from './components/EditorialCommentary.jsx';
import { ScorecardView } from './components/ScorecardView.jsx';
import { OversView } from './components/OversView.jsx';
import { MatchHistoryView } from './components/MatchHistoryView.jsx';
import { CrowdChat } from './components/CrowdChat.jsx';
import { PredictArena } from './components/PredictArena.jsx';
import { AnalystDesk } from './components/AnalystDesk.jsx';
import { AdminConsole } from './components/AdminConsole.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { ToastBanner } from './components/ToastBanner.jsx';
import { VictoryModal, MatchResultStrip } from './components/VictoryScreen.jsx';

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';
const THEME_KEY = 'krikbuzz_theme';
const MAX_BALLS_IN_MEMORY = 300;
const MAX_CHAT_IN_MEMORY = 120;

export default function App() {
  const matchId = DEFAULT_MATCH_ID;

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeTab, setActiveTab] = useState('matchday');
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
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);
  // Persist dismissed cycle IDs so the popup never repeats for the same completed match (even on reload)
  const [victoryOpen, setVictoryOpen] = useState(false);
  const [victorySnapshot, setVictorySnapshot] = useState(null);
  const dismissedVictoryCycleRef = useRef((() => {
    try {
      const saved = localStorage.getItem(`krikbuzz_seen_victory_cycle_${matchId}`);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  })());

  const notificationsSupported =
    typeof window !== 'undefined' && 'Notification' in window;
  const [alertsEnabled, setAlertsEnabled] = useState(
    () =>
      notificationsSupported &&
      Notification.permission === 'granted' &&
      localStorage.getItem('krikbuzz_wicket_alerts') === 'true'
  );

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#091511' : '#0d241c');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const durationMs = toast.type === 'wicket' ? 8_000 : 6_000;
    setToasts((prev) => [{ id, ...toast }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const removeChatMessage = useCallback((messageId) => {
    if (!messageId) return;
    setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  const mergeBall = useCallback((ball) => {
    if (!ball || !Number.isInteger(ball.seq)) return;

    if (ball.seq > lastSeqRef.current) {
      lastSeqRef.current = ball.seq;
    }

    if (seenSeqsRef.current.has(ball.seq)) {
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
      // ignore silent refresh errors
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
            if (!event.scoreboard.inningsSummaries?.length && event.scoreboard.runs === 0) {
              setSummaries([]);
            }
          }
          break;

        case 'wicket_alert': {
          const title = `WICKET! ${event.player}`;
          const message = `${event.wicketType || 'out'} b ${event.bowler} · ${event.battingTeam} ${event.score} (${event.overDisplay})`;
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
              // ignore notification errors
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
            removeChatMessage(event.messageId);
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
    [alertsEnabled, matchId, mergeBall, pushToast, refreshMyPredictions, removeChatMessage, token]
  );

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

  const { status: wsStatus, reconnectAttempt } = useMatchSocket({
    matchId,
    lastSeqRef,
    onEvent: handleWsEvent
  });

  // Automatically open victory experience once per completed match cycle.
  // Snapshots the completed scoreboard so the popup stays visible for the full 18s even if
  // an admin manually starts the next cycle before the user closes it.
  useEffect(() => {
    const cycle = scoreboard?.cycle ?? 1;
    if (scoreboard?.status === 'completed') {
      setVictorySnapshot(scoreboard);
      const t = setTimeout(() => setHistoryRefreshSignal((n) => n + 1), 600);
      if (dismissedVictoryCycleRef.current !== cycle) {
        setVictoryOpen(true);
      }
      return () => clearTimeout(t);
    }
  }, [scoreboard]);

  const handleCloseVictory = useCallback(() => {
    const cycle = victorySnapshot?.cycle ?? scoreboard?.cycle ?? 1;
    dismissedVictoryCycleRef.current = cycle;
    try {
      localStorage.setItem(`krikbuzz_seen_victory_cycle_${matchId}`, String(cycle));
    } catch {
      // ignore storage errors
    }
    setVictoryOpen(false);
  }, [matchId, victorySnapshot?.cycle, scoreboard?.cycle]);

  const handleAuthSuccess = ({ token: newToken, user: newUser }) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    pushToast({
      type: 'success',
      title: `Welcome, ${newUser.name}`,
      message: newUser.role === 'admin' ? 'Admin console enabled.' : 'Signed in successfully.'
    });
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    setMyPredictions([]);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    if (activeTab === 'admin') setActiveTab('matchday');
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
        title: 'Wicket Alerts On',
        message: 'Browser alerts enabled for wickets.'
      });
    } else {
      pushToast({
        type: 'error',
        title: 'Permission Blocked',
        message: 'Allow notifications in browser settings to enable wicket alerts.'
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

  const navItems = [
    { id: 'matchday', label: 'Matchday', icon: Radio },
    { id: 'scorecard', label: 'Scorecard', icon: ListOrdered },
    { id: 'overs', label: 'Overs', icon: BarChart3 },
    { id: 'history', label: 'History', icon: History },
    { id: 'predict', label: 'Predict', icon: Trophy },
    { id: 'ask', label: 'Ask AI', icon: MessageSquareQuote },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck }] : [])
  ];

  const mobileItems = [
    { id: 'matchday', label: 'Live', icon: Radio },
    { id: 'scorecard', label: 'Score', icon: ListOrdered },
    { id: 'predict', label: 'Predict', icon: Trophy },
    { id: 'chat', label: 'Crowd', icon: MessageSquare },
    { id: 'ask', label: 'Ask AI', icon: MessageSquareQuote }
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--kb-canvas)', color: 'var(--kb-ink)' }}>
      {/* 1. Slim Dark Stadium Utility Bar */}
      <TopNav
        wsStatus={wsStatus}
        reconnectAttempt={reconnectAttempt}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        onOpenAdmin={() => setActiveTab('admin')}
        alertsEnabled={alertsEnabled}
        onToggleAlerts={handleToggleAlerts}
        notificationsSupported={notificationsSupported}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* 2. FULL-BLEED Edge-to-Edge VS Stadium Scoreboard Band */}
      <MatchBroadcastBand
        scoreboard={scoreboard}
        cachedOffline={cachedOffline || wsStatus === 'offline'}
        isLoading={initialLoading}
      />

      {/* Persistent Official Result Strip once match ends (data stays accessible) */}
      <MatchResultStrip
        scoreboard={scoreboard}
        onReopenVictory={() => {
          setVictorySnapshot(scoreboard);
          setVictoryOpen(true);
        }}
      />

      {/* 3. Full-Width Editorial Sub-Navigation Strip (Desktop) */}
      <nav
        aria-label="Match sections"
        className="sticky top-12 z-30 hidden border-b md:block"
        style={{
          backgroundColor: 'var(--kb-paper)',
          borderColor: 'var(--kb-rule)'
        }}
      >
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="-mb-px inline-flex items-center gap-2 border-b-[3px] px-4 py-3.5 text-xs font-bold uppercase tracking-[0.08em] transition-colors"
                  style={{
                    borderColor: active ? 'var(--kb-brand)' : 'transparent',
                    color: active ? 'var(--kb-brand-ink)' : 'var(--kb-ink-3)'
                  }}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] transition-colors ${
              activeTab === 'matchday' ? 'lg:hidden' : ''
            }`}
            style={{ color: activeTab === 'chat' ? 'var(--kb-brand-ink)' : 'var(--kb-ink-3)' }}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Crowd ({chatMessages.length})</span>
          </button>
        </div>
      </nav>

      {/* Mobile quick pill switcher for Overs, History & Admin */}
      {(activeTab === 'matchday' || activeTab === 'scorecard' || activeTab === 'overs' || activeTab === 'history' || activeTab === 'admin') && (
        <div
          className="flex items-center gap-2 overflow-x-auto border-b px-4 py-2 md:hidden"
          style={{ backgroundColor: 'var(--kb-paper)', borderColor: 'var(--kb-rule)' }}
        >
          {[
            { id: 'matchday', label: 'Commentary' },
            { id: 'scorecard', label: 'Scorecard' },
            { id: 'overs', label: 'Overs' },
            { id: 'history', label: 'History' },
            ...(isAdmin ? [{ id: 'admin', label: 'Admin' }] : [])
          ].map((pill) => {
            const active = activeTab === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setActiveTab(pill.id)}
                className="rounded-sm px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors"
                style={
                  active
                    ? { backgroundColor: 'var(--kb-brand)', color: '#ffffff' }
                    : { backgroundColor: 'var(--kb-tint-soft)', color: 'var(--kb-ink-2)' }
                }
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. MAIN EDITORIAL CONTENT CANVAS */}
      <main className="mx-auto max-w-[1400px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8">
        {/* MATCHDAY: Unique 3-Zone Editorial Layout (Left Moments/Sparkline | Center Over Stream | Right Flat Crowd Rail) */}
        {activeTab === 'matchday' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
            <EditorialCommentary
              balls={balls}
              scoreboard={scoreboard}
              summaries={summaries}
              leaderboard={leaderboard}
              onJumpToPredict={() => setActiveTab('predict')}
            />

            <aside
              className="sticky top-[116px] hidden h-[calc(100vh-140px)] flex-col overflow-hidden border lg:flex"
              style={{
                backgroundColor: 'var(--kb-paper)',
                borderColor: 'var(--kb-rule)'
              }}
            >
              <CrowdChat
                matchId={matchId}
                messages={chatMessages}
                user={user}
                token={token}
                onRequireAuth={() => setAuthOpen(true)}
                onMessageDeleted={removeChatMessage}
                onToast={pushToast}
              />
            </aside>
          </div>
        )}

        {/* SCORECARD: Full-width split broadsheet tables */}
        {activeTab === 'scorecard' && (
          <ScorecardView scoreboard={scoreboard} summaries={summaries} />
        )}

        {/* OVERS: Full-width Manhattan SVG Chart + Over Ledger */}
        {activeTab === 'overs' && (
          <OversView scoreboard={scoreboard} />
        )}

        {/* HISTORY: Persistent Completed Matches & Details */}
        {activeTab === 'history' && (
          <MatchHistoryView
            matchId={matchId}
            refreshSignal={historyRefreshSignal}
          />
        )}

        {/* PREDICT: Full-width Match Predictor Arena + Leaderboard Table */}
        {activeTab === 'predict' && (
          <PredictArena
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
              api
                .getLeaderboard(matchId)
                .then((res) => setLeaderboard(res.leaderboard || []))
                .catch(() => {});
            }}
            onRequireAuth={() => setAuthOpen(true)}
            onToast={pushToast}
          />
        )}

        {/* CROWD CHAT: Standalone open community stream */}
        {activeTab === 'chat' && (
          <CrowdChat
            standalone
            matchId={matchId}
            messages={chatMessages}
            user={user}
            token={token}
            onRequireAuth={() => setAuthOpen(true)}
            onMessageDeleted={removeChatMessage}
            onToast={pushToast}
          />
        )}

        {/* ASK AI: Spacious Cricket Analyst Desk */}
        {activeTab === 'ask' && (
          <AnalystDesk
            matchId={matchId}
            user={user}
            token={token}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {/* ADMIN: Broadcast Simulator Console */}
        {activeTab === 'admin' && isAdmin && (
          <AdminConsole
            matchId={matchId}
            token={token}
            scoreboard={scoreboard}
            onActionComplete={handleAdminAction}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t md:hidden"
        style={{
          backgroundColor: 'var(--kb-paper)',
          borderColor: 'var(--kb-rule)'
        }}
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-1 pt-1.5">
          {mobileItems.map((tab) => {
            const Icon = tab.icon;
            const active =
              activeTab === tab.id || (tab.id === 'scorecard' && activeTab === 'overs');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="relative flex min-w-[54px] flex-col items-center gap-0.5 px-1.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors"
                style={{ color: active ? 'var(--kb-brand-ink)' : 'var(--kb-ink-3)' }}
              >
                {active && (
                  <span
                    className="absolute -top-1.5 h-0.5 w-8"
                    style={{ backgroundColor: 'var(--kb-brand)' }}
                  />
                )}
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.65} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <VictoryModal
        scoreboard={victorySnapshot || scoreboard}
        summaries={summaries}
        isOpen={victoryOpen}
        onClose={handleCloseVictory}
        onViewScorecard={() => setActiveTab('scorecard')}
        onViewCommentary={() => setActiveTab('matchday')}
      />
    </div>
  );
}
