import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Safe test defaults so `npm test` runs cleanly without a local .env file
process.env.NODE_ENV ??= 'test';
process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/krikbuzz_test';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-32-chars-long';
process.env.GROQ_API_KEY = '';

const {
  formatOvers,
  calcRunRate,
  formatBallToken,
  computeScoreboard,
  computeInningsStats
} = await import('../src/services/scoreboardEngine.js');

const {
  runsToBucket,
  scorePredictionBucket
} = await import('../src/services/predictionService.js');

const {
  checkChatRateLimit,
  resetChatRateLimits,
  canDeleteChatMessage
} = await import('../src/services/chatService.js');

const {
  runRuleBasedModeration,
  moderateChatMessage,
  registerAiModerator
} = await import('../src/services/moderationService.js');

const {
  safeParseJsonObject,
  isGroqConfigured,
  callGroqChat
} = await import('../src/services/groqService.js');

const {
  buildMatchContext,
  answerFromContextFallback,
  buildFallbackCommentary,
  buildFallbackInningsHighlights
} = await import('../src/services/aiService.js');

const { parseOfficialOutcome } = await import('../src/services/matchHistoryService.js');
const { MatchHistory } = await import('../src/models/index.js');

const sampleTeams = {
  home: { name: 'India', shortName: 'IND', players: ['Rohit', 'Virat', 'SKY', 'Hardik'] },
  away: { name: 'Australia', shortName: 'AUS', players: ['Head', 'Marsh', 'Starc', 'Cummins'] }
};

describe('Scoreboard Engine', () => {
  it('formats legal overs accurately without invalid .7 notation', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(1), '0.1');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(27), '4.3');
    assert.equal(calcRunRate(0, 0), 0);
    assert.equal(calcRunRate(36, 24), 9);
  });

  it('computes runs, extras, legal balls, wickets, and economy accurately', () => {
    const match = {
      matchId: 'demo',
      title: 'India vs Australia',
      shortTitle: 'IND vs AUS',
      status: 'live',
      cycle: 1,
      oversPerInnings: 5,
      currentInnings: 1,
      teams: sampleTeams
    };

    const balls = [
      // Stale cycle ball should be ignored
      { matchId: 'demo', seq: 1, cycle: 0, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: true, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 6, runsExtras: 0, totalRuns: 6, isSix: true },
      // Cycle 1 balls
      { matchId: 'demo', seq: 2, cycle: 1, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: true, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 4, runsExtras: 0, totalRuns: 4, isFour: true },
      { matchId: 'demo', seq: 3, cycle: 1, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: false, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 0, runsExtras: 1, totalRuns: 1, extraType: 'wide' },
      { matchId: 'demo', seq: 4, cycle: 1, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: false, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 1, runsExtras: 1, totalRuns: 2, extraType: 'noball' },
      { matchId: 'demo', seq: 5, cycle: 1, innings: 1, over: 1, ballInOver: 2, overDisplay: '0.2', isLegal: true, striker: 'Virat', nonStriker: 'Rohit', bowler: 'Starc', runsBat: 0, runsExtras: 1, totalRuns: 1, extraType: 'legbye' },
      { matchId: 'demo', seq: 6, cycle: 1, innings: 1, over: 1, ballInOver: 3, overDisplay: '0.3', isLegal: true, striker: 'Virat', nonStriker: 'Rohit', bowler: 'Starc', runsBat: 0, runsExtras: 0, totalRuns: 0, isWicket: true, wicketType: 'runout', dismissedPlayer: 'Virat' }
    ];

    const sb = computeScoreboard(match, balls);
    assert.equal(sb.runs, 8);
    assert.equal(sb.wickets, 1);
    assert.equal(sb.legalBalls, 3);
    assert.equal(sb.overs, '0.3');
    assert.equal(sb.runRate, 16);
    assert.equal(sb.extras.total, 3);
    assert.equal(sb.extras.wides, 1);
    assert.equal(sb.extras.noBalls, 1);
    assert.equal(sb.extras.legByes, 1);

    const starc = sb.innings[0].bowlers.find((b) => b.name === 'Starc');
    assert.equal(starc.overs, '0.3');
    assert.equal(starc.runs, 7); // leg-bye not charged to bowler
    assert.equal(starc.wickets, 0); // runout not credited to bowler
    assert.equal(sb.innings[0].fallOfWickets.length, 1);
    assert.equal(formatBallToken(balls[2]), 'Wd');
    assert.equal(formatBallToken(balls[3]), '2Nb');
  });

  it('computes 2nd innings target, chase equation, and final winner', () => {
    const match = {
      matchId: 'demo',
      title: 'India vs Australia',
      shortTitle: 'IND vs AUS',
      status: 'completed',
      cycle: 1,
      oversPerInnings: 1,
      currentInnings: 2,
      teams: sampleTeams
    };

    const balls = [
      { seq: 1, cycle: 1, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: true, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 4, runsExtras: 0, totalRuns: 4, isFour: true },
      { seq: 2, cycle: 1, innings: 1, over: 1, ballInOver: 2, overDisplay: '0.2', isLegal: true, striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 6, runsExtras: 0, totalRuns: 6, isSix: true },
      { seq: 3, cycle: 1, innings: 2, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: true, striker: 'Head', nonStriker: 'Marsh', bowler: 'Cummins', runsBat: 6, runsExtras: 0, totalRuns: 6, isSix: true },
      { seq: 4, cycle: 1, innings: 2, over: 1, ballInOver: 2, overDisplay: '0.2', isLegal: true, striker: 'Head', nonStriker: 'Marsh', bowler: 'Cummins', runsBat: 6, runsExtras: 0, totalRuns: 6, isSix: true }
    ];

    const sb = computeScoreboard(match, balls);
    assert.equal(sb.target, 11);
    assert.equal(sb.runsNeeded, 0);
    assert.equal(sb.result, 'Australia won by 10 wickets');
  });
});

describe('Prediction Scoring (10 / 3 / 0)', () => {
  it('maps runs into exact buckets', () => {
    assert.equal(runsToBucket(0), '0-5');
    assert.equal(runsToBucket(5), '0-5');
    assert.equal(runsToBucket(6), '6-10');
    assert.equal(runsToBucket(10), '6-10');
    assert.equal(runsToBucket(11), '11+');
    assert.equal(runsToBucket(24), '11+');
  });

  it('scores full 3x3 bucket matrix correctly', () => {
    assert.equal(scorePredictionBucket('0-5', '0-5'), 10);
    assert.equal(scorePredictionBucket('6-10', '6-10'), 10);
    assert.equal(scorePredictionBucket('11+', '11+'), 10);

    assert.equal(scorePredictionBucket('0-5', '6-10'), 3);
    assert.equal(scorePredictionBucket('6-10', '0-5'), 3);
    assert.equal(scorePredictionBucket('6-10', '11+'), 3);
    assert.equal(scorePredictionBucket('11+', '6-10'), 3);

    assert.equal(scorePredictionBucket('0-5', '11+'), 0);
    assert.equal(scorePredictionBucket('11+', '0-5'), 0);
  });
});

describe('Chat Rate Limiter & Moderation', () => {
  beforeEach(() => {
    resetChatRateLimits();
  });

  it('enforces 5 messages per 10 seconds per user', () => {
    const start = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      assert.equal(checkChatRateLimit('user-a', start + i * 500).allowed, true);
    }

    const sixth = checkChatRateLimit('user-a', start + 4_000);
    assert.equal(sixth.allowed, false);
    assert.ok(sixth.retryAfterSeconds >= 1);

    // Different user has separate window
    assert.equal(checkChatRateLimit('user-b', start + 4_000).allowed, true);

    // Window expiry allows sending again
    assert.equal(checkChatRateLimit('user-a', start + 10_001).allowed, true);
  });

  it('blocks abuse/spam and allows passionate cricket chat', async () => {
    assert.equal(runRuleBasedModeration('What a massive six by Rohit!').allowed, true);
    assert.equal(runRuleBasedModeration('Terrible shot, should have defended').allowed, true);

    assert.equal(runRuleBasedModeration('You are a total asshole').allowed, false);
    assert.equal(runRuleBasedModeration('Check out https://phish.example.com').allowed, false);
    assert.equal(runRuleBasedModeration('goooooooooal').allowed, false);

    // AI moderator hook integration & fault tolerance
    registerAiModerator(async (text) => {
      if (text.includes('boom_error')) throw new Error('Simulated timeout');
      if (text.includes('subtle_hate')) return { allowed: false, reason: 'Toxic tone' };
      return { allowed: true };
    });

    assert.equal((await moderateChatMessage('subtle_hate message')).allowed, false);
    assert.equal((await moderateChatMessage('boom_error safe cheer')).allowed, true);
  });

  it('allows message deletion only for admin or message owner', () => {
    const msg = { userId: '507f1f77bcf86cd799439011' };
    assert.equal(canDeleteChatMessage(msg, { id: '507f1f77bcf86cd799439011', role: 'fan' }), true);
    assert.equal(canDeleteChatMessage(msg, { id: '507f1f77bcf86cd799439099', role: 'admin' }), true);
    assert.equal(canDeleteChatMessage(msg, { id: '507f1f77bcf86cd799439099', role: 'fan' }), false);
    assert.equal(canDeleteChatMessage(msg, null), false);
  });
});

describe('AI Fallback & Grounded Match Context', () => {
  it('fails safely without GROQ_API_KEY and parses fenced JSON', async () => {
    assert.equal(isGroqConfigured(), false);
    const res = await callGroqChat({ messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'GROQ_NOT_CONFIGURED');
    assert.deepEqual(safeParseJsonObject('```json\n{"highlights":["a","b","c"]}\n```'), {
      highlights: ['a', 'b', 'c']
    });
  });

  it('builds grounded context, answers exact stats, refuses out-of-scope queries', () => {
    const match = {
      matchId: 'demo',
      title: 'India vs Australia',
      shortTitle: 'IND vs AUS',
      status: 'live',
      cycle: 1,
      oversPerInnings: 5,
      currentInnings: 1,
      lastSeq: 3,
      teams: sampleTeams
    };

    const balls = [
      { matchId: 'demo', seq: 1, cycle: 1, innings: 1, over: 1, ballInOver: 1, overDisplay: '0.1', isLegal: true, battingTeam: 'India', bowlingTeam: 'Australia', striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 6, runsExtras: 0, totalRuns: 6, isSix: true, isFour: false, isWicket: false },
      { matchId: 'demo', seq: 2, cycle: 1, innings: 1, over: 1, ballInOver: 2, overDisplay: '0.2', isLegal: true, battingTeam: 'India', bowlingTeam: 'Australia', striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 4, runsExtras: 0, totalRuns: 4, isSix: false, isFour: true, isWicket: false },
      { matchId: 'demo', seq: 3, cycle: 1, innings: 1, over: 1, ballInOver: 3, overDisplay: '0.3', isLegal: true, battingTeam: 'India', bowlingTeam: 'Australia', striker: 'Rohit', nonStriker: 'Virat', bowler: 'Starc', runsBat: 0, runsExtras: 0, totalRuns: 0, isSix: false, isFour: false, isWicket: true, wicketType: 'bowled', dismissedPlayer: 'Rohit' }
    ];

    const ctx = buildMatchContext(match, balls);
    assert.equal(ctx.score, '10/1');
    assert.equal(ctx.overs, '0.3');
    assert.equal(ctx.topScorer.name, 'Rohit');
    assert.equal(ctx.topScorer.runs, 10);
    assert.equal(ctx.bestBowler.name, 'Starc');
    assert.equal(ctx.bestBowler.wickets, 1);

    assert.ok(answerFromContextFallback('Who is the top scorer?', ctx).includes('Rohit'));
    assert.ok(answerFromContextFallback('Who is the best bowler?', ctx).includes('Starc'));
    assert.ok(answerFromContextFallback('What is the run rate?', ctx).includes('20'));
    assert.ok(
      answerFromContextFallback('What is the weather tomorrow?', ctx).includes("can't answer")
    );

    const commentary = buildFallbackCommentary(balls[0]);
    assert.ok(commentary.includes('SIX') && commentary.includes('Rohit'));

    const innStats = computeInningsStats(balls, 1, 5, sampleTeams.home, sampleTeams.away);
    const highlights = buildFallbackInningsHighlights(innStats);
    assert.equal(highlights.length, 3);
  });
});

describe('Match History Persistence & Outcome Parsing', () => {
  it('enforces unique { matchId, cycle } compound index on MatchHistory', () => {
    const indexes = MatchHistory.schema.indexes();
    const hasUnique = indexes.some(
      ([fields, opts]) => fields.matchId === 1 && fields.cycle === 1 && opts?.unique === true
    );
    assert.equal(hasUnique, true);
  });

  it('parses official match results strictly without inventing winners', () => {
    assert.deepEqual(parseOfficialOutcome('India won by 10 runs'), {
      outcomeType: 'victory',
      winner: 'India',
      margin: 'Won by 10 runs',
      result: 'India won by 10 runs'
    });
    assert.equal(parseOfficialOutcome('Australia won by 4 wickets').winner, 'Australia');
    assert.equal(parseOfficialOutcome('Match tied!').outcomeType, 'tie');
    assert.equal(parseOfficialOutcome('Match tied!').winner, null);
    assert.equal(parseOfficialOutcome('Match drawn').outcomeType, 'draw');
    assert.equal(parseOfficialOutcome('').outcomeType, 'no_result');
  });
});
