import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'seq must be an integer'
      }
    },
    cycle: {
      type: Number,
      default: 1,
      min: 1
    },
    innings: {
      type: Number,
      required: true,
      enum: [1, 2]
    },
    // 1-indexed over number (matches predictions: Over 1, Over 2, ...)
    over: {
      type: Number,
      required: true,
      min: 1
    },
    // Legal ball count within the current over (1..6)
    ballInOver: {
      type: Number,
      required: true,
      min: 0,
      max: 6
    },
    overDisplay: {
      type: String,
      required: true
    },
    isLegal: {
      type: Boolean,
      required: true,
      default: true
    },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    striker: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runsBat: { type: Number, required: true, default: 0, min: 0 },
    runsExtras: { type: Number, required: true, default: 0, min: 0 },
    totalRuns: { type: Number, required: true, default: 0, min: 0 },
    extraType: {
      type: String,
      enum: [null, 'wide', 'noball', 'bye', 'legbye'],
      default: null
    },
    isWicket: { type: Boolean, default: false },
    wicketType: {
      type: String,
      enum: [null, 'bowled', 'caught', 'lbw', 'runout', 'stumped'],
      default: null
    },
    dismissedPlayer: { type: String, default: null },
    isFour: { type: Boolean, default: false },
    isSix: { type: Boolean, default: false },
    commentary: { type: String, default: '' },
    commentaryStatus: {
      type: String,
      enum: ['pending', 'ai', 'fallback'],
      default: 'pending'
    },
    timestamp: { type: Date, default: Date.now }
  },
  {
    timestamps: false
  }
);

// Required unique compound index for strict ordering & duplicate prevention
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });
ballSchema.index({ matchId: 1, cycle: 1, seq: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
