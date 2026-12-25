export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls || 0));
  const completedOvers = Math.floor(safeBalls / 6);
  const remainingBalls = safeBalls % 6;
  return `${completedOvers}.${remainingBalls}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function formatBallToken(ball) {
  if (ball.isWicket) {
    return ball.totalRuns > 0 ? `W+${ball.totalRuns}` : 'W';
  }
  if (ball.extraType === 'wide') {
    return ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd';
  }
  if (ball.extraType === 'noball') {
    return ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb';
  }
  if (ball.extraType === 'bye') {
    return `${ball.totalRuns}B`;
  }
  if (ball.extraType === 'legbye') {
    return `${ball.totalRuns}Lb`;
  }
  return String(ball.totalRuns);
}

export function serializeBall(ballDoc) {
  const b = ballDoc?.toObject ? ballDoc.toObject() : ballDoc;
  return {
    type: 'ball',
    matchId: b.matchId,
    seq: b.seq,
    cycle: b.cycle ?? 1,
    innings: b.innings,
    over: b.over,
    ballInOver: b.ballInOver,
    overDisplay: b.overDisplay,
    isLegal: Boolean(b.isLegal),
    battingTeam: b.battingTeam,
    bowlingTeam: b.bowlingTeam,
    striker: b.striker,
    nonStriker: b.nonStriker,
    bowler: b.bowler,
    runsBat: b.runsBat ?? 0,
    runsExtras: b.runsExtras ?? 0,
    totalRuns: b.totalRuns ?? 0,
    extraType: b.extraType ?? null,
    isWicket: Boolean(b.isWicket),
    wicketType: b.wicketType ?? null,
    dismissedPlayer: b.dismissedPlayer ?? null,
    isFour: Boolean(b.isFour),
    isSix: Boolean(b.isSix),
    commentary: b.commentary ?? '',
    commentaryStatus: b.commentaryStatus ?? 'pending',
    timestamp: b.timestamp ? new Date(b.timestamp).toISOString() : new Date().toISOString()
  };
}

function getOrCreateBatter(map, name) {
  if (!map.has(name)) {
    map.set(name, {
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: 'not out'
    });
  }
  return map.get(name);
}

function getOrCreateBowler(map, name) {
  if (!map.has(name)) {
    map.set(name, {
      name,
      legalBalls: 0,
      runs: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0
    });
  }
  return map.get(name);
}

function formatDismissal(ball) {
  switch (ball.wicketType) {
    case 'bowled':
      return `b ${ball.bowler}`;
    case 'caught':
      return `c field b ${ball.bowler}`;
    case 'lbw':
      return `lbw b ${ball.bowler}`;
    case 'stumped':
      return `st wk b ${ball.bowler}`;
    case 'runout':
      return 'run out';
    default:
      return 'out';
  }
}

export function computeInningsStats(balls, inningsNumber, oversPerInnings, battingTeam, bowlingTeam) {
  const inningsBalls = balls
    .filter((b) => b.innings === inningsNumber)
    .sort((a, b) => a.seq - b.seq);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };

  const battersMap = new Map();
  const bowlersMap = new Map();
  const oversMap = new Map();
  const fallOfWickets = [];

  for (const ball of inningsBalls) {
    const totalRuns = ball.totalRuns ?? (ball.runsBat ?? 0) + (ball.runsExtras ?? 0);
    const runsBat = ball.runsBat ?? 0;
    const runsExtras = ball.runsExtras ?? 0;

    runs += totalRuns;
    if (ball.isLegal) {
      legalBalls += 1;
    }

    if (runsExtras > 0 || ball.extraType) {
      extras.total += runsExtras;
      if (ball.extraType === 'wide') extras.wides += runsExtras;
      else if (ball.extraType === 'noball') extras.noBalls += runsExtras;
      else if (ball.extraType === 'bye') extras.byes += runsExtras;
      else if (ball.extraType === 'legbye') extras.legByes += runsExtras;
    }

    // Batter stats
    const striker = getOrCreateBatter(battersMap, ball.striker);
    getOrCreateBatter(battersMap, ball.nonStriker);

    if (ball.extraType !== 'wide') {
      striker.balls += 1;
    }
    striker.runs += runsBat;
    if (ball.isFour || runsBat === 4) striker.fours += 1;
    if (ball.isSix || runsBat === 6) striker.sixes += 1;

    // Bowler stats
    const bowler = getOrCreateBowler(bowlersMap, ball.bowler);
    if (ball.isLegal) bowler.legalBalls += 1;
    if (ball.extraType === 'wide') {
      bowler.wides += 1;
      bowler.runs += totalRuns;
    } else if (ball.extraType === 'noball') {
      bowler.noBalls += 1;
      bowler.runs += totalRuns;
    } else if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
      // Byes and leg-byes are not charged to the bowler
    } else {
      bowler.runs += totalRuns;
    }

    // Over breakdown
    const overNum = ball.over || Math.floor((legalBalls - (ball.isLegal ? 1 : 0)) / 6) + 1;
    if (!oversMap.has(overNum)) {
      oversMap.set(overNum, {
        over: overNum,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        balls: []
      });
    }
    const overEntry = oversMap.get(overNum);
    overEntry.runs += totalRuns;
    if (ball.isLegal) overEntry.legalBalls += 1;
    overEntry.balls.push(formatBallToken(ball));

    // Wicket handling
    if (ball.isWicket) {
      wickets += 1;
      overEntry.wickets += 1;

      if (ball.wicketType !== 'runout') {
        bowler.wickets += 1;
      }

      const dismissedName = ball.dismissedPlayer || ball.striker;
      const dismissedBatter = getOrCreateBatter(battersMap, dismissedName);
      dismissedBatter.isOut = true;
      dismissedBatter.dismissal = formatDismissal(ball);

      fallOfWickets.push({
        wicket: wickets,
        score: `${runs}/${wickets}`,
        runs,
        overs: formatOvers(legalBalls),
        player: dismissedName,
        bowler: ball.bowler,
        wicketType: ball.wicketType,
        seq: ball.seq
      });
    }
  }

  const maxLegalBalls = (oversPerInnings || 5) * 6;
  const isComplete = legalBalls >= maxLegalBalls || wickets >= 10;

  const batters = Array.from(battersMap.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0
  }));

  const bowlers = Array.from(bowlersMap.values()).map((bw) => ({
    ...bw,
    overs: formatOvers(bw.legalBalls),
    economy: calcRunRate(bw.runs, bw.legalBalls)
  }));

  const runsPerOver = Array.from(oversMap.values())
    .sort((a, b) => a.over - b.over)
    .map((ov) => ({
      ...ov,
      isComplete: ov.legalBalls >= 6 || isComplete
    }));

  const lastBall = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1] : null;
  const currentOverObj = lastBall ? oversMap.get(lastBall.over) : null;

  // Next over starts once 6 legal balls are completed in the current over
  const currentOver =
    inningsBalls.length === 0
      ? 1
      : isComplete
        ? Math.floor(legalBalls / 6)
        : Math.floor(legalBalls / 6) + 1;

  const ballInOver = legalBalls % 6;

  return {
    innings: inningsNumber,
    battingTeam: battingTeam?.name ?? '',
    battingTeamShort: battingTeam?.shortName ?? '',
    bowlingTeam: bowlingTeam?.name ?? '',
    bowlingTeamShort: bowlingTeam?.shortName ?? '',
    runs,
    wickets,
    legalBalls,
    totalDeliveries: inningsBalls.length,
    overs: formatOvers(legalBalls),
    maxOvers: oversPerInnings,
    runRate: calcRunRate(runs, legalBalls),
    extras,
    currentOver,
    ballInOver,
    currentOverBalls: currentOverObj ? currentOverObj.balls : [],
    lastSixBalls: inningsBalls.slice(-6).map((b) => ({
      seq: b.seq,
      overDisplay: b.overDisplay,
      token: formatBallToken(b),
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      isFour: b.isFour,
      isSix: b.isSix,
      extraType: b.extraType
    })),
    runsPerOver,
    fallOfWickets,
    batters,
    bowlers,
    isComplete,
    lastBall: lastBall ? serializeBall(lastBall) : null
  };
}

export function computeScoreboard(match, rawBalls = []) {
  const matchObj = match?.toObject ? match.toObject() : match;
  const cycle = matchObj.cycle ?? 1;
  const oversPerInnings = matchObj.oversPerInnings ?? 5;

  const cycleBalls = rawBalls
    .filter((b) => (b.cycle ?? cycle) === cycle)
    .sort((a, b) => a.seq - b.seq);

  const home = matchObj.teams.home;
  const away = matchObj.teams.away;

  // Innings 1 is always home batting first, away bowling (or flip via battingTeamIndex if needed)
  const innings1 = computeInningsStats(cycleBalls, 1, oversPerInnings, home, away);
  const hasInnings2 =
    matchObj.currentInnings === 2 || cycleBalls.some((b) => b.innings === 2);

  const target =
    hasInnings2 || innings1.isComplete || matchObj.status === 'innings_break' || matchObj.status === 'completed'
      ? innings1.runs + 1
      : null;

  const innings2 = hasInnings2
    ? computeInningsStats(cycleBalls, 2, oversPerInnings, away, home)
    : null;

  const active =
    matchObj.currentInnings === 2 && innings2 ? innings2 : innings1;

  const maxLegalBalls = oversPerInnings * 6;
  const ballsRemaining =
    matchObj.currentInnings === 2 && target !== null
      ? Math.max(0, maxLegalBalls - active.legalBalls)
      : Math.max(0, maxLegalBalls - active.legalBalls);

  const runsNeeded =
    matchObj.currentInnings === 2 && target !== null
      ? Math.max(0, target - active.runs)
      : null;

  const requiredRunRate =
    matchObj.currentInnings === 2 && runsNeeded !== null && ballsRemaining > 0
      ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2))
      : null;

  let result = null;
  if (matchObj.status === 'completed' && innings2) {
    if (innings2.runs >= target) {
      const wicketsLeft = Math.max(0, 10 - innings2.wickets);
      result = `${away.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    } else if (innings2.runs === innings1.runs) {
      result = 'Match tied!';
    } else {
      const margin = innings1.runs - innings2.runs;
      result = `${home.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
    }
  }

  // Derive top scorer & best bowler for active innings / overall
  const topBatter = [...active.batters].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  )[0] ?? null;

  const bestBowler = [...active.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  )[0] ?? null;

  return {
    matchId: matchObj.matchId ?? matchObj.id,
    title: matchObj.title,
    shortTitle: matchObj.shortTitle,
    status: matchObj.status,
    cycle,
    oversPerInnings,
    currentInnings: matchObj.currentInnings,
    isSimulatorRunning: Boolean(matchObj.isSimulatorRunning),
    battingTeam: active.battingTeam,
    battingTeamShort: active.battingTeamShort,
    bowlingTeam: active.bowlingTeam,
    bowlingTeamShort: active.bowlingTeamShort,
    runs: active.runs,
    wickets: active.wickets,
    legalBalls: active.legalBalls,
    overs: active.overs,
    runRate: active.runRate,
    extras: active.extras,
    currentOver: active.currentOver,
    ballInOver: active.ballInOver,
    currentOverBalls: active.currentOverBalls,
    lastSixBalls: active.lastSixBalls,
    target,
    runsNeeded,
    ballsRemaining,
    requiredRunRate,
    result,
    topBatter,
    bestBowler,
    lastSeq: matchObj.lastSeq ?? (cycleBalls.length ? cycleBalls[cycleBalls.length - 1].seq : 0),
    innings: innings2 ? [innings1, innings2] : [innings1],
    inningsSummaries: matchObj.inningsSummaries ?? [],
    updatedAt: new Date().toISOString()
  };
}
