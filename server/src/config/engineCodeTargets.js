import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EngineCodeTarget } from '../models/EngineCodeTarget.js';
import { getDbMode } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TARGETS_FILE = path.resolve(__dirname, '../../data/engine_code_targets.json');

export const DEFAULT_ENGINE_CODE_TARGETS = {
  '202': {
    engineCode: '202',
    label: 'TNGA 2.0L-CV (124E)',
    powerLowerBand: 107.1,
    powerUpperBand: 132.4,
    declaredMaxPower: 126,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: 219,
    declaredMaxTorque: 204,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  },
  '204': {
    engineCode: '204',
    label: 'TNGA 2.0L-CV Shipment Spec',
    powerLowerBand: 107.1,
    powerUpperBand: 132.4,
    declaredMaxPower: 126,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: 219,
    declaredMaxTorque: 204,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  },
  '203': {
    engineCode: '203',
    label: 'TNGA 2.0L Variant 203',
    powerLowerBand: 107.1,
    powerUpperBand: 132.4,
    declaredMaxPower: 126,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: 219,
    declaredMaxTorque: 204,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  },
  '319': {
    engineCode: '319',
    label: 'TNGA Variant 319',
    powerLowerBand: 107.1,
    powerUpperBand: 132.4,
    declaredMaxPower: 126,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: 219,
    declaredMaxTorque: 204,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  },
  '328': {
    engineCode: '328',
    label: 'TNGA Variant 328',
    powerLowerBand: 107.1,
    powerUpperBand: 132.4,
    declaredMaxPower: 126,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: 219,
    declaredMaxTorque: 204,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  },
};

function readCustomTargets() {
  try {
    if (fs.existsSync(TARGETS_FILE)) {
      return JSON.parse(fs.readFileSync(TARGETS_FILE, 'utf8'));
    }
  } catch {
    // ignore malformed cache
  }
  return {};
}

function writeCustomTargets(data) {
  const dir = path.dirname(TARGETS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(TARGETS_FILE, JSON.stringify(data, null, 2));
}

export async function ensureDefaultTargetsSeeded() {
  if (getDbMode() !== 'mongodb') return;
  for (const [code, spec] of Object.entries(DEFAULT_ENGINE_CODE_TARGETS)) {
    await EngineCodeTarget.updateOne(
      { engineCode: code },
      { $setOnInsert: spec },
      { upsert: true }
    );
  }
}

export async function getAllEngineCodeTargets() {
  if (getDbMode() === 'mongodb') {
    await ensureDefaultTargetsSeeded();
    const docs = await EngineCodeTarget.find({}).lean();
    const map = {};
    docs.forEach((d) => {
      map[d.engineCode] = d;
    });
    return map;
  }
  const custom = readCustomTargets();
  return { ...DEFAULT_ENGINE_CODE_TARGETS, ...custom };
}

export function getTargetForEngineCode(code) {
  const custom = readCustomTargets();
  const all = { ...DEFAULT_ENGINE_CODE_TARGETS, ...custom };
  const key = String(code || '202').trim();
  return all[key] || all['202'];
}

export async function upsertEngineCodeTarget(payload) {
  const code = String(payload.engineCode || '').trim();
  if (!code) throw new Error('Engine Code is required');
  const existingMap = await getAllEngineCodeTargets();
  const existing = existingMap[code] || DEFAULT_ENGINE_CODE_TARGETS['202'];
  const updated = {
    engineCode: code,
    label: payload.label ?? existing.label ?? `Engine Code ${code}`,
    powerLowerBand: Number(payload.powerLowerBand),
    powerUpperBand: Number(payload.powerUpperBand || Number(payload.powerLowerBand) * 1.24),
    declaredMaxPower: Number(payload.declaredMaxPower || existing.declaredMaxPower),
    powerBandMinRpm: Number(payload.powerBandMinRpm),
    powerBandMaxRpm: Number(payload.powerBandMaxRpm),
    torqueLowerBand: Number(payload.torqueLowerBand),
    torqueUpperBand: Number(payload.torqueUpperBand || Number(payload.torqueLowerBand) * 1.26),
    declaredMaxTorque: Number(payload.declaredMaxTorque || existing.declaredMaxTorque),
    torqueBandMinRpm: Number(payload.torqueBandMinRpm),
    torqueBandMaxRpm: Number(payload.torqueBandMaxRpm),
  };

  if (getDbMode() === 'mongodb') {
    const doc = await EngineCodeTarget.findOneAndUpdate(
      { engineCode: code },
      updated,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return doc;
  }

  const custom = readCustomTargets();
  custom[code] = updated;
  writeCustomTargets(custom);
  return updated;
}
