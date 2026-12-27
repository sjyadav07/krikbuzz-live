import mongoose from 'mongoose';

const historyInningsSchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true, min: 1, max: 2 },
    battingTeam: { type: String, required: true },
    battingTeamShort: { type: String, default: '' },
    bowlingTeam: { type: String, required: true },
    bowlingTeamShort: { type: String, default: '' },
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, required: true },
    runRate: { type: Number, default: 0 },
    extras: {
      total: { type: Number, default: 0 },
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 }
    },
    batters: { type: [mongoose.Schema.Types.Mixed], default: [] },
    bowlers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    runsPerOver: { type: [mongoose.Schema.Types.Mixed], default: [] },
    fallOfWickets: { type: [mongoose.Schema.Types.Mixed], default: [] }
  },
  { _id: false }
);

const historySummarySchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true, min: 1, max: 2 },
    battingTeam: { type: String, required: true },
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0 },
    overs: { type: String, required: true },
    highlights: { type: [String], default: [] },
    source: { type: String, enum: ['ai', 'fallback'], default: 'fallback' },
    generatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const matchHistorySchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    cycle: {
      type: Number,
      required: true,
      min: 1
    },
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, required: true, trim: true },
    oversPerInnings: { type: Number, required: true, min: 1 },
    teams: {
      home: {
        name: { type: String, required: true },
        shortName: { type: String, required: true }
      },
      away: {
        name: { type: String, required: true },
        shortName: { type: String, required: true }
      }
    },
    outcomeType: {
      type: String,
      enum: ['victory', 'tie', 'draw', 'no_result'],
      default: 'no_result'
    },
    winner: { type: String, default: null },
    margin: { type: String, default: null },
    result: { type: String, required: true },
    innings: { type: [historyInningsSchema], default: [] },
    inningsSummaries: { type: [historySummarySchema], default: [] },
    ballCount: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true
  }
);

// Guarantees each completed match cycle is archived ONLY ONCE
matchHistorySchema.index({ matchId: 1, cycle: 1 }, { unique: true });
matchHistorySchema.index({ matchId: 1, endedAt: -1 });

export const MatchHistory = mongoose.model('MatchHistory', matchHistorySchema);
