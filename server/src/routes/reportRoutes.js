import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { reportRepository } from '../services/reportRepository.js';
import {
  getMountedDirPath,
  getSyncStatus,
  syncMountedFolder,
} from '../services/reportSyncService.js';
import { getDbMode } from '../config/db.js';
import {
  getAllEngineCodeTargets,
  upsertEngineCodeTarget,
} from '../config/engineCodeTargets.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGO_DIR = path.resolve(__dirname, '../../data');

const router = express.Router();

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      if (!fs.existsSync(LOGO_DIR)) fs.mkdirSync(LOGO_DIR, { recursive: true });
      cb(null, LOGO_DIR);
    },
    filename: (req, file, cb) => {
      // Remove any old logo files first
      if (fs.existsSync(LOGO_DIR)) {
        fs.readdirSync(LOGO_DIR)
          .filter((f) => f.startsWith('company_logo.'))
          .forEach((f) => fs.unlinkSync(path.join(LOGO_DIR, f)));
      }
      const ext = path.extname(file.originalname).toLowerCase() || '.png';
      cb(null, `company_logo${ext}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.svg', '.webp'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, SVG, or WebP logo images are supported'));
    }
  },
});

function findCompanyLogoPath() {
  if (!fs.existsSync(LOGO_DIR)) return null;
  const match = fs.readdirSync(LOGO_DIR).find((f) => f.startsWith('company_logo.'));
  return match ? path.join(LOGO_DIR, match) : null;
}

// Configure upload directly into mounted 4.testing report/<machineId>/ folder
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const machineId = String(req.body.machineId || '101').replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = path.join(getMountedDirPath(), machineId);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    cb(null, targetDir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xls', '.csv'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx, .xls, and .csv files are supported'));
    }
  },
});

// Parameter catalog in exact test-sheet order & naming (Power -> Atmospheric Press)
export const PARAMETER_CATALOG = [
  {
    key: 'power',
    label: 'Power',
    shortLabel: 'Power',
    unit: 'kW',
    category: 'Power & Torque',
    color: '#0072CE',
    formula: 'Power = (Dyno Torque × RPM) / 9548.8',
    explanation:
      'Raw mechanical shaft power measured directly at the dynamometer under actual test-cell conditions.',
    healthyBehavior:
      'Rises smoothly with RPM up to peak rated output (~109 kW raw near 6500–6600 RPM). Smooth progression means steady airflow and combustion.',
  },
  {
    key: 'correctedPower',
    label: 'Corrected power',
    shortLabel: 'Corrected power',
    unit: 'kW',
    category: 'Power & Torque',
    color: '#2563eb',
    formula: 'Corrected power = Power × k',
    explanation:
      'ISO-normalized shaft power adjusted for barometric pressure, air temperature, and humidity so weeks compare fairly.',
    healthyBehavior:
      'Target ~126 kW @ 6600 RPM (Factory pass band: 107.1–132.4 kW across 6500–6700 RPM).',
  },
  {
    key: 'torque',
    label: 'Dyno Torque',
    shortLabel: 'Dyno Torque',
    unit: 'N·m',
    category: 'Power & Torque',
    color: '#7c3aed',
    formula: 'Measured directly by dyno load cell',
    explanation:
      'Uncorrected twisting force at the crankshaft before atmospheric correction factor k.',
    healthyBehavior:
      'Builds quickly from 1200 RPM to a steady mid-range plateau around 4400–5100 RPM.',
  },
  {
    key: 'correctedTorque',
    label: 'Corrected Torque',
    shortLabel: 'Corrected Torque',
    unit: 'N·m',
    category: 'Power & Torque',
    color: '#6d28d9',
    formula: 'Corrected Torque = Dyno Torque × k',
    explanation:
      'ISO-normalized crankshaft torque reflecting true engine breathing and volumetric efficiency.',
    healthyBehavior:
      'Target ~204 N·m across 4400–4600 RPM (Factory pass band: 173.4–219.0 N·m).',
  },
  {
    key: 'bsfc',
    label: 'Fuel consumption ratio',
    shortLabel: 'Fuel consumption ratio',
    unit: 'g/kW·h',
    category: 'Fuel & Air',
    color: '#ef4444',
    formula: 'Fuel consumption ratio = (Fuel consumption × 3600) / Power',
    explanation:
      'Grams of fuel burned per kilowatt-hour of mechanical power produced (BSFC). Lower values mean better fuel efficiency.',
    healthyBehavior:
      'Forms a U-shape: lowest (best efficiency) around 2400–3000 RPM, rising at high RPM due to protective fuel enrichment.',
  },
  {
    key: 'fuelRate',
    label: 'Fuel consumption',
    shortLabel: 'Fuel consumption',
    unit: 'g/s',
    category: 'Fuel & Air',
    color: '#f58220',
    formula: 'Direct AVL fuel mass flow measurement',
    explanation:
      'Mass flow rate of petrol injected into the engine per second at Wide Open Throttle.',
    healthyBehavior:
      'Increases smoothly from ~1.2 g/s at 1200 RPM to ~9.5 g/s at 6700 RPM with no high-RPM starvation.',
  },
  {
    key: 'waterTempIn',
    label: 'Water Temp IN',
    shortLabel: 'Water Temp IN',
    unit: '°C',
    category: 'Temperatures',
    color: '#0ea5e9',
    formula: 'Test cell coolant inlet conditioning (Spec: 82 ± 2 °C)',
    explanation:
      'Temperature of coolant entering the engine block from the test cell heat exchanger.',
    healthyBehavior:
      'Stays nearly flat inside 80–84 °C across all RPMs.',
  },
  {
    key: 'waterTempOut',
    label: 'Water Temp out',
    shortLabel: 'Water Temp out',
    unit: '°C',
    category: 'Temperatures',
    color: '#0284c7',
    formula: 'Cylinder head coolant exit temperature',
    explanation:
      'Temperature of coolant leaving the engine, indicating heat rejected from combustion.',
    healthyBehavior:
      'Gradually climbs from ~84 °C to ~90–92 °C as RPM and power increase.',
  },
  {
    key: 'oilTemp',
    label: 'Oil Temp',
    shortLabel: 'Oil Temp',
    unit: '°C',
    category: 'Temperatures',
    color: '#d97706',
    formula: 'Main oil gallery sensor (Spec: 80–110 °C)',
    explanation:
      'Engine lubricant temperature in the main gallery, critical for 0W-16 oil viscosity and bearing life.',
    healthyBehavior:
      'Rises smoothly from ~80 °C at low RPM to ~105–110 °C near redline.',
  },
  {
    key: 'oilPress',
    label: 'Oil Press',
    shortLabel: 'Oil Press',
    unit: 'kPa',
    category: 'Pressures',
    color: '#059669',
    formula: 'Main oil gallery pressure transducer',
    explanation:
      'Lubrication oil pressure feeding crankshaft and camshaft bearings.',
    healthyBehavior:
      'Ramps from ~145 kPa to ~345 kPa by 3600 RPM, then stabilizes around 265–310 kPa via pump regulation.',
  },
  {
    key: 'afr',
    label: 'Air fuel ratio',
    shortLabel: 'Air fuel ratio',
    unit: '#',
    category: 'Fuel & Air',
    color: '#ec4899',
    formula: 'Air Mass / Fuel Mass (Stoichiometric ≈ 14.5)',
    explanation:
      'Balance of air to fuel entering combustion. Lower numbers mean richer mixture for high-RPM cooling.',
    healthyBehavior:
      'Near ~14.5 at 1200–2400 RPM, enriching smoothly to ~12.0–12.4 above 4000 RPM.',
  },
  {
    key: 'inAirPress',
    label: 'In Air Press',
    shortLabel: 'In Air Press',
    unit: 'kPa',
    category: 'Pressures',
    color: '#0d9488',
    formula: 'Intake manifold gauge pressure relative to atmosphere',
    explanation:
      'Pressure drop across the intake ducting at Wide Open Throttle as engine airflow increases.',
    healthyBehavior:
      'Near 0 kPa at 1200 RPM, tapering smoothly to about -3.5 kPa at 6700 RPM.',
  },
  {
    key: 'inAirTemp',
    label: 'In Air Temp',
    shortLabel: 'In Air Temp',
    unit: '°C',
    category: 'Temperatures',
    color: '#14b8a6',
    formula: 'Test cell intake air conditioning (Spec: 25 ± 5 °C)',
    explanation:
      'Temperature of combustion air entering the intake manifold.',
    healthyBehavior:
      'Holds steady between 24 °C and 28 °C throughout the RPM sweep.',
  },
  {
    key: 'exGasTemp',
    label: 'Ex-gas Temp',
    shortLabel: 'Ex-gas Temp',
    unit: '°C',
    category: 'Temperatures',
    color: '#dc2626',
    formula: 'Thermocouple downstream of exhaust manifold',
    explanation:
      'Exhaust gas temperature leaving the manifold — key indicator of thermal load and ignition/AFR balance.',
    healthyBehavior:
      'Climbs steadily from ~500 °C toward ~800–860 °C near redline; keep safely below 890 °C.',
  },
  {
    key: 'backPress',
    label: 'Back pressure',
    shortLabel: 'Back pressure',
    unit: 'kPa',
    category: 'Pressures',
    color: '#64748b',
    formula: '150 mm downstream of exhaust manifold (Spec: 57.2 ± 1 kPa @ 6600 RPM)',
    explanation:
      'Exhaust flow restriction pressure downstream of the manifold.',
    healthyBehavior:
      'Rises smoothly with exhaust gas volume from ~1.3 kPa to ~57–58 kPa at 6600–6700 RPM.',
  },
  {
    key: 'tdTemp',
    label: 'TD Temp',
    shortLabel: 'TD Temp',
    unit: '°C',
    category: 'Environment',
    color: '#f59e0b',
    formula: 'Test cell dry-bulb ambient thermometer',
    explanation:
      'Dry-bulb ambient temperature inside the test bench cell used in atmospheric correction.',
    healthyBehavior:
      'Stays steady around 24–27 °C across the run.',
  },
  {
    key: 'twTemp',
    label: 'TW Temp',
    shortLabel: 'TW Temp',
    unit: '°C',
    category: 'Environment',
    color: '#06b6d4',
    formula: 'Test cell wet-bulb thermometer',
    explanation:
      'Wet-bulb air temperature measured alongside TD Temp to determine test cell humidity.',
    healthyBehavior:
      'Remains stable around 21–25 °C across the run.',
  },
  {
    key: 'fuelPress',
    label: 'Fuel Pressure',
    shortLabel: 'Fuel Pressure',
    unit: 'kPa',
    category: 'Pressures',
    color: '#8b5cf6',
    formula: 'Fuel rail supply pressure sensor',
    explanation:
      'Fuel supply pressure delivered to the high-pressure injection pump.',
    healthyBehavior:
      'Holds steady near 400–406 kPa across all RPMs without sudden drops.',
  },
  {
    key: 'crankPress',
    label: 'Crank pressure',
    shortLabel: 'Crank pressure',
    unit: 'kPa',
    category: 'Pressures',
    color: '#6366f1',
    formula: 'Crankcase ventilation pressure sensor',
    explanation:
      'Pressure inside the crankcase resulting from piston blow-by minus PCV vacuum.',
    healthyBehavior:
      'Remains slightly negative (-0.1 to -2.5 kPa) across WOT; positive spikes warn of blow-by.',
  },
  {
    key: 'atmPress',
    label: 'Atmospheric Press',
    shortLabel: 'Atmospheric Press',
    unit: 'kPa',
    category: 'Environment',
    color: '#475569',
    formula: 'Test cell barometric pressure',
    explanation:
      'Ambient barometric air pressure in the test cell used to calculate correction factor k.',
    healthyBehavior:
      'Stays nearly constant (~90.8–91.1 kPa) across the full-load sweep.',
  },
];

router.get('/health', (req, res) => {
  res.json({
    ok: true,
    dbMode: getDbMode(),
    sync: getSyncStatus(),
    timestamp: new Date().toISOString(),
  });
});

router.get('/errors', (req, res) => {
  const sync = getSyncStatus();
  res.json({
    mountedDir: sync.mountedDir,
    totalFiles: sync.totalFiles,
    parsedCount: sync.parsedCount,
    dbTotalReports: sync.dbTotalReports,
    failedCount: (sync.errors || []).length,
    errors: sync.errors || [],
  });
});

router.get('/parameters', (req, res) => {
  res.json(PARAMETER_CATALOG);
});

router.get('/targets', async (req, res) => {
  try {
    res.json(await getAllEngineCodeTargets());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/targets', async (req, res) => {
  try {
    const saved = await upsertEngineCodeTarget(req.body);
    res.json({ ok: true, target: saved, targets: await getAllEngineCodeTargets() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/logo', (req, res) => {
  const logoPath = findCompanyLogoPath();
  if (!logoPath) {
    return res.status(404).json({ hasLogo: false });
  }
  res.sendFile(logoPath);
});

router.get('/logo/meta', (req, res) => {
  const logoPath = findCompanyLogoPath();
  res.json({ hasLogo: Boolean(logoPath) });
});

router.post('/logo', logoUpload.single('logo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No logo image uploaded' });
  }
  res.json({ ok: true, hasLogo: true });
});

router.delete('/logo', (req, res) => {
  const logoPath = findCompanyLogoPath();
  if (logoPath && fs.existsSync(logoPath)) {
    fs.unlinkSync(logoPath);
  }
  res.json({ ok: true, hasLogo: false });
});

router.get('/machines', async (req, res) => {
  try {
    const reports = await reportRepository.findAll();
    const machineMap = new Map();

    for (const r of reports) {
      if (!machineMap.has(r.machineId)) {
        machineMap.set(r.machineId, {
          machineId: r.machineId,
          testBench: r.metadata?.testBench || `Machine ${r.machineId}`,
          engineVariant: r.metadata?.engineVariant || '2.0L-CV-(124E)',
          reportCount: 0,
          weeks: [],
          latestWeek: null,
          latestJudgment: null,
          avgPeakCorrectedPower: 0,
          avgPeakCorrectedTorque: 0,
          passCount: 0,
          _powers: [],
          _torques: [],
        });
      }
      const m = machineMap.get(r.machineId);
      m.reportCount += 1;
      m.weeks.push({
        id: r._id,
        weekNumber: r.weekNumber,
        weekLabel: r.weekLabel,
        year: r.year,
        fileName: r.fileName,
        engineNumber: r.metadata?.engineNumber,
        testingDate: r.metadata?.testingDate,
        specStatus: r.summary?.specStatus || 'PASS',
        peakCorrectedPower: r.summary?.peakCorrectedPower,
        peakCorrectedTorque: r.summary?.peakCorrectedTorque,
        minBsfc: r.summary?.minBsfc,
        maxThermalEfficiency: r.summary?.maxThermalEfficiency,
      });
      if (r.summary?.peakCorrectedPower) m._powers.push(r.summary.peakCorrectedPower);
      if (r.summary?.peakCorrectedTorque) m._torques.push(r.summary.peakCorrectedTorque);
      if ((r.summary?.specStatus || 'PASS') === 'PASS') m.passCount += 1;
      m.latestWeek = r.weekLabel;
      m.latestJudgment = r.metadata?.overallJudgment || 'OK';
    }

    const machines = Array.from(machineMap.values())
      .map((m) => {
        const avgP = m._powers.length
          ? Math.round((m._powers.reduce((a, b) => a + b, 0) / m._powers.length) * 100) / 100
          : 0;
        const avgT = m._torques.length
          ? Math.round((m._torques.reduce((a, b) => a + b, 0) / m._torques.length) * 100) / 100
          : 0;
        const { _powers, _torques, ...clean } = m;
        return {
          ...clean,
          avgPeakCorrectedPower: avgP,
          avgPeakCorrectedTorque: avgT,
        };
      })
      .sort((a, b) => a.machineId.localeCompare(b.machineId));

    res.json({
      mountedDir: getMountedDirPath(),
      sync: getSyncStatus(),
      machines,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const { machineId, weekNumber, year } = req.query;
    const reports = await reportRepository.findAll({ machineId, weekNumber, year });
    res.json({ count: reports.length, reports });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/sync', async (req, res) => {
  try {
    const force = req.query.force === 'true' || req.body?.force === true;
    const status = await syncMountedFolder({ force });
    res.json({ ok: true, sync: status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No Excel/CSV file provided' });
    }
    const status = await syncMountedFolder();
    res.json({
      ok: true,
      uploadedTo: req.file.path,
      sync: status,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const report = await reportRepository.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
