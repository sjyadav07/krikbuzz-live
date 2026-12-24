import mongoose from 'mongoose';

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    userName: {
      type: String,
      required: true,
      trim: true
    },
    innings: {
      type: Number,
      required: true,
      enum: [1, 2]
    },
    over: {
      type: Number,
      required: true,
      min: 1
    },
    bucket: {
      type: String,
      required: true,
      enum: PREDICTION_BUCKETS
    },
    status: {
      type: String,
      enum: ['pending', 'scored'],
      default: 'pending'
    },
    actualRuns: {
      type: Number,
      default: null
    },
    actualBucket: {
      type: String,
      enum: [null, ...PREDICTION_BUCKETS],
      default: null
    },
    points: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

// Required unique compound index: one prediction per fan per (matchId, innings, over)
predictionSchema.index(
  { matchId: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, status: 1, points: -1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
