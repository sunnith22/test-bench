import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import reportRoutes from './routes/reportRoutes.js';
import { syncMountedFolder, startFolderWatcher } from './services/reportSyncService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tnga_test_bench';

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
  await connectDB(MONGO_URI);
  await syncMountedFolder();
  startFolderWatcher();

  app.listen(PORT, () => {
    console.log(`[Server] TNGA Test Bench MERN API running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
