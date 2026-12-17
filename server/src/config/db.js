import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FALLBACK_DB_PATH = path.resolve(__dirname, '../../data/reports_store.json');

let dbMode = 'mongodb';
let memoryStore = [];

function loadFallbackStore() {
  try {
    if (fs.existsSync(FALLBACK_DB_PATH)) {
      const raw = fs.readFileSync(FALLBACK_DB_PATH, 'utf8');
      memoryStore = JSON.parse(raw);
    }
  } catch {
    memoryStore = [];
  }
}

function saveFallbackStore() {
  const dir = path.dirname(FALLBACK_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(FALLBACK_DB_PATH, JSON.stringify(memoryStore, null, 2));
}

export async function connectDB(mongoUri) {
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
    dbMode = 'mongodb';
    console.log(`[DB] Connected to MongoDB: ${mongoUri}`);
    return dbMode;
  } catch (err) {
    dbMode = 'json-fallback';
    loadFallbackStore();
    console.warn(`[DB] MongoDB unavailable (${err.message}). Using local JSON store fallback at ${FALLBACK_DB_PATH}`);
    return dbMode;
  }
}

export function getDbMode() {
  return dbMode;
}

export const fallbackStore = {
  getAll() {
    return memoryStore;
  },
  upsertByFilePath(doc) {
    const idx = memoryStore.findIndex((item) => item.filePath === doc.filePath);
    const now = new Date().toISOString();
    if (idx >= 0) {
      memoryStore[idx] = { ...memoryStore[idx], ...doc, _id: memoryStore[idx]._id, updatedAt: now };
    } else {
      const id = `${doc.machineId}_w${doc.weekNumber}_${Buffer.from(doc.fileName).toString('hex').slice(0, 8)}`;
      memoryStore.push({ ...doc, _id: id, createdAt: now, updatedAt: now });
    }
    saveFallbackStore();
  },
  pruneMissingPaths(validPathsSet) {
    const before = memoryStore.length;
    memoryStore = memoryStore.filter((item) => validPathsSet.has(item.filePath));
    if (memoryStore.length !== before) {
      saveFallbackStore();
    }
    return before - memoryStore.length;
  },
};
