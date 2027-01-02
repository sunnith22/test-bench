import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { EngineCodeTarget } from '../models/EngineCodeTarget.js';
import { getDbMode } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TARGETS_FILE = path.resolve(__dirname, '../../data/engine_code_targets.json');

const TARGET_SPEC_VERSION = 2;

function buildTarget(
  engineModel,
  engineCode,
  engineSpec,
  partNumber,
  powerBandMinRpm,
  powerBandMaxRpm,
  powerLowerBand,
  powerUpperBand,
  torqueBandMinRpm,
  torqueBandMaxRpm,
  torqueLowerBand,
  torqueUpperBand
) {
  return {
    engineCode,
    engineModel,
    engineSpec,
    partNumber,
    label: `${engineModel} ${engineSpec} (${partNumber})`,
    specVersion: TARGET_SPEC_VERSION,
    powerLowerBand,
    powerUpperBand: powerUpperBand ?? null,
    declaredMaxPower: null,
    powerBandMinRpm,
    powerBandMaxRpm,
    torqueLowerBand,
    torqueUpperBand: torqueUpperBand ?? null,
    declaredMaxTorque: null,
    torqueBandMinRpm,
    torqueBandMaxRpm,
  };
}

export const DEFAULT_ENGINE_CODE_TARGETS = {
  '319': buildTarget('GD', '319', '1GD-MT', '12000-0EE70', 3230, 3570, 127.5, null, 1330, 3570, 357, null),
  '328': buildTarget('GD', '328', '1GD-AT', '16000-0EA80', 2850, 3570, 127.5, null, 1520, 2940, 425, null),
  '330': buildTarget('GD', '330', '1GD-MH', '16000-0EB80', 2850, 3570, 127.5, null, 1520, 2940, 425, null),
  '425': buildTarget('GD', '425', '2GD-MT', '12000-0EF20', 3230, 3570, 93.5, null, 1330, 2940, 291.6, null),
  '332': buildTarget('GD', '332', '1GD-6AT', '16000-0EL60', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '336': buildTarget('GD', '336', '1GD-6AT', '16000-08190', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '338': buildTarget('GD', '338', '1GD-6AT', '16000-08170', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '321': buildTarget('GD', '321', '1GD-6MT', '12000-08040', 3400, 3400, 127.5, null, 1400, 3400, 357, null),
  '323': buildTarget('GD', '323', '1GD-6MT', '12000-08130', 3400, 3400, 127.5, null, 1400, 3400, 357, null),
  '340': buildTarget('GD', '340', '1GD-6AT', '16000-08180', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '342': buildTarget('GD', '342', '1GD-8AT', '16000-08200', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '344': buildTarget('GD', '344', '1GD-8AT', '16000-08210', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '103': buildTarget('TNGA', '103', '1.5L-HV', '16000-F3080', 5225, 5700, 59.7, 66.5, 5225, 5700, 110, 122),
  '201': buildTarget('TNGA', '201', '2.0L-HV', '16000-F2060', 5700, 6200, 96.9, null, 4400, 5200, 162.5, null),
  '202': buildTarget('TNGA', '202', '2.0L-CONV', '17000-F2210', 6500, 6700, 107.1, null, 4400, 4600, 173.4, null),
  '203': buildTarget('TNGA', '203', '2.0L-HV', '16000-F2050', 5700, 6200, 96.9, null, 4400, 5200, 162.5, null),
  '204': buildTarget('TNGA', '204', '2.0L-CONV', '17000-F2200', 6500, 6700, 107.1, null, 4400, 4600, 173.4, null),
  '209': buildTarget('TNGA', '209', '2.0L-HV-FFV', '16000-F2200', 5700, 6200, 97.75, null, 4400, 5200, 159.8, null),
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

function toOptionalNum(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function ensureDefaultTargetsSeeded() {
  if (getDbMode() !== 'mongodb') return;
  for (const [code, spec] of Object.entries(DEFAULT_ENGINE_CODE_TARGETS)) {
    const existing = await EngineCodeTarget.findOne({ engineCode: code }).lean();
    if (!existing) {
      await EngineCodeTarget.create(spec);
    } else if ((existing.specVersion || 1) < TARGET_SPEC_VERSION) {
      // Replace v1 legacy defaults in MongoDB with the updated Excel Engine Testing Standard
      await EngineCodeTarget.updateOne({ engineCode: code }, { $set: spec });
    }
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
  const raw = String(code || '202').trim();
  const suffix = raw.match(/(\d{3})$/)?.[1];
  return all[raw] || (suffix && all[suffix]) || all['202'];
}

export async function upsertEngineCodeTarget(payload) {
  const code = String(payload.engineCode || '').trim();
  if (!code) throw new Error('Engine Code is required');
  const existingMap = await getAllEngineCodeTargets();
  const existing = existingMap[code] || DEFAULT_ENGINE_CODE_TARGETS['202'];
  const updated = {
    engineCode: code,
    engineModel: payload.engineModel ?? existing.engineModel ?? '',
    engineSpec: payload.engineSpec ?? existing.engineSpec ?? '',
    partNumber: payload.partNumber ?? existing.partNumber ?? '',
    label: payload.label ?? existing.label ?? `Engine Variant ${code}`,
    specVersion: TARGET_SPEC_VERSION,
    powerLowerBand: Number(payload.powerLowerBand),
    powerUpperBand: toOptionalNum(payload.powerUpperBand),
    declaredMaxPower: toOptionalNum(payload.declaredMaxPower),
    powerBandMinRpm: Number(payload.powerBandMinRpm),
    powerBandMaxRpm: Number(payload.powerBandMaxRpm),
    torqueLowerBand: Number(payload.torqueLowerBand),
    torqueUpperBand: toOptionalNum(payload.torqueUpperBand),
    declaredMaxTorque: toOptionalNum(payload.declaredMaxTorque),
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
