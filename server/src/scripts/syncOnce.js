import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import { syncMountedFolder } from '../services/reportSyncService.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tnga_test_bench';

await connectDB(MONGO_URI);
const status = await syncMountedFolder();
console.log('Sync complete:', JSON.stringify(status, null, 2));
process.exit(0);
