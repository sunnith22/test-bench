import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from '../config/db.js';
import { syncMountedFolder } from '../services/reportSyncService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_ENV_PATH = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: ROOT_ENV_PATH });

const MONGO_URI =
  process.env.MONGO_URI ||
  `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;

if (!process.env.MONGO_URI && (!process.env.MONGO_HOST || !process.env.MONGO_PORT || !process.env.MONGO_DB)) {
  throw new Error(`Missing MONGO_URI (or MONGO_HOST/MONGO_PORT/MONGO_DB) in ${ROOT_ENV_PATH}`);
}

await connectDB(MONGO_URI);
const status = await syncMountedFolder();
console.log('Sync complete:', JSON.stringify(status, null, 2));
process.exit(0);
