import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    players: { type: [String], default: [] }
  },
  { _id: false }
);

const inningsSummarySchema = new mongoose.Schema(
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

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, required: true, trim: true },
    format: { type: String, enum: ['T20', 'ODI', 'TEST', 'DEMO'], default: 'T20' },
    venue: { type: String, default: 'Wankhede Stadium, Mumbai', trim: true },
    toss: { type: String, default: '' },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'innings_break', 'completed', 'paused'],
      default: 'live'
    },
    oversPerInnings: { type: Number, default: 5, min: 1, max: 50 },
    teams: {
      home: { type: teamSchema, required: true },
      away: { type: teamSchema, required: true }
    },
    battingTeamIndex: { type: Number, enum: [0, 1], default: 0 },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    lastSeq: { type: Number, default: 0, min: 0 },
    cycle: { type: Number, default: 1, min: 1 },
    isSimulatorRunning: { type: Boolean, default: true },
    simulationIntervalMs: { type: Number, default: 2500, min: 500, max: 30_000 },
    inningsSummaries: { type: [inningsSummarySchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
);

matchSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.matchId,
    title: this.title,
    shortTitle: this.shortTitle,
    format: this.format,
    venue: this.venue,
    toss: this.toss,
    status: this.status,
    oversPerInnings: this.oversPerInnings,
    teams: this.teams,
    battingTeamIndex: this.battingTeamIndex,
    currentInnings: this.currentInnings,
    lastSeq: this.lastSeq,
    cycle: this.cycle,
    isSimulatorRunning: this.isSimulatorRunning,
    simulationIntervalMs: this.simulationIntervalMs,
    inningsSummaries: this.inningsSummaries,
    startedAt: this.startedAt,
    endedAt: this.endedAt
  };
};

export const Match = mongoose.model('Match', matchSchema);
