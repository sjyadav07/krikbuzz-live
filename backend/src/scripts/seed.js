import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, Match } from '../models/index.js';

export const DEMO_MATCH_SEED = {
  matchId: 'demo',
  title: 'India vs Australia — Live Demo',
  shortTitle: 'IND vs AUS',
  format: 'T20',
  venue: 'Wankhede Stadium, Mumbai',
  toss: 'India won the toss and opted to bat',
  status: 'live',
  oversPerInnings: 5,
  teams: {
    home: {
      name: 'India',
      shortName: 'IND',
      players: [
        'Rohit Sharma',
        'Yashasvi Jaiswal',
        'Virat Kohli',
        'Suryakumar Yadav',
        'Hardik Pandya',
        'Rishabh Pant',
        'Ravindra Jadeja',
        'Axar Patel',
        'Jasprit Bumrah',
        'Mohammed Siraj',
        'Arshdeep Singh'
      ]
    },
    away: {
      name: 'Australia',
      shortName: 'AUS',
      players: [
        'Travis Head',
        'Mitchell Marsh',
        'Steve Smith',
        'Glenn Maxwell',
        'Marcus Stoinis',
        'Tim David',
        'Josh Inglis',
        'Pat Cummins',
        'Mitchell Starc',
        'Adam Zampa',
        'Josh Hazlewood'
      ]
    }
  },
  battingTeamIndex: 0,
  currentInnings: 1,
  lastSeq: 0,
  cycle: 1,
  isSimulatorRunning: true,
  simulationIntervalMs: 2500
};

export async function ensureDemoMatch() {
  const existing = await Match.findOne({ matchId: DEMO_MATCH_SEED.matchId });
  if (existing) {
    return existing;
  }

  return Match.create(DEMO_MATCH_SEED);
}

async function upsertSeedUser({ email, password, name, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: {
        name: name.trim(),
        passwordHash,
        role
      }
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true
    }
  );

  return user;
}

async function runSeed() {
  await connectDB(env.MONGO_URI);

  const match = await ensureDemoMatch();
  console.log(`[seed] Demo match ready: "${match.matchId}" (${match.title})`);

  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const admin = await upsertSeedUser({
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      name: env.ADMIN_NAME || 'Match Admin',
      role: 'admin'
    });
    console.log(`[seed] Admin account ready: ${admin.email} (role: ${admin.role})`);
  } else {
    console.warn('[seed] Skipped admin user: set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  }

  if (env.SEED_FAN_EMAIL && env.SEED_FAN_PASSWORD) {
    const fan = await upsertSeedUser({
      email: env.SEED_FAN_EMAIL,
      password: env.SEED_FAN_PASSWORD,
      name: env.SEED_FAN_NAME || 'Demo Fan',
      role: 'fan'
    });
    console.log(`[seed] Fan account ready: ${fan.email} (role: ${fan.role})`);
  }

  await disconnectDB();
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runSeed()
    .then(() => {
      console.log('[seed] Completed successfully');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[seed] Failed:', err.message);
      process.exit(1);
    });
}
