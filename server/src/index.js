import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import reportRoutes from './routes/reportRoutes.js';
import {
  syncMountedFolder,
  startFolderWatcher,
  startScheduledSync,
} from './services/reportSyncService.js';
import { ensureDefaultTargetsSeeded } from './config/engineCodeTargets.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../.env');

dotenv.config({ path: ROOT_ENV_PATH });

function getRequiredEnv(name) {
  const val = process.env[name];
  if (!val) {
    throw new Error(`Missing required environment variable "${name}" in ${ROOT_ENV_PATH}`);
  }
  return val;
}

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(getRequiredEnv('PORT'));
const MONGO_URI =
  process.env.MONGO_URI ||
  `mongodb://${getRequiredEnv('MONGO_HOST')}:${getRequiredEnv('MONGO_PORT')}/${getRequiredEnv('MONGO_DB')}`;

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/reports', reportRoutes);
app.get('/api/health', (req, res) => {
  res.redirect('/api/reports/health');
});

// Serve built React frontend in production when client/dist exists
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

async function bootstrap() {
  app.listen(PORT, HOST, () => {
    console.log(`[Server] TNGA Test Bench MERN API running on http://${HOST}:${PORT}`);
  });

  await connectDB(MONGO_URI);
  await ensureDefaultTargetsSeeded();
  await syncMountedFolder();
  startScheduledSync();
  startFolderWatcher();
}

bootstrap().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
