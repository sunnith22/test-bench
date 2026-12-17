import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MOUNTED_DIR = path.resolve(__dirname, '../../../4.testing report');

// Exact baseline FTP sweep from the user's uploaded sample (W43, NF92780)
const BASE_POINTS = [
  [11, 'FTP', 1200, 11, 1200, 1200.09, 100.2, 1.15619, 15.2, 17.57, 120.9, 139.797, 287.7, 1.21, 82.47, 84.39, 80.28, 147.62, 14.52, 0.17, 28.03, 500.07, 1.33, 25.852, 25.185, 403.29, 0.18, 91.034, 61.45],
  [12, 'FTP', 1600, 12, 1600, 1600.06, 100.2, 1.14426, 23.36, 26.726, 139.4, 159.497, 270.85, 1.76, 82.03, 84.76, 80.29, 186.65, 14.49, -0.08, 26.12, 586.22, 2.79, 25.121, 22.232, 405.61, 0.19, 91.033, 51.94],
  [13, 'FTP', 2000, 13, 2000, 1999.99, 100.2, 1.14527, 27.55, 31.557, 131.6, 150.672, 275.97, 2.11, 81.82, 84.81, 81.99, 218.2, 14.45, -0.26, 27.8, 624.9, 5.14, 24.616, 22.758, 404.93, -0.01, 91.042, 68.01],
  [14, 'FTP', 2400, 14, 2400, 2399.82, 100.2, 1.14661, 35.07, 40.208, 139.5, 159.985, 280.75, 2.73, 82.89, 86.41, 80.92, 270.76, 14.24, -0.58, 26.43, 695.64, 6.94, 26.032, 22.395, 404.5, -0.14, 90.999, 53.93],
  [15, 'FTP', 2800, 15, 2800, 2800.46, 100.2, 1.14505, 47.57, 54.474, 162.2, 185.78, 260.78, 3.45, 81.81, 85.18, 82.77, 298.69, 13.77, -1.06, 25.94, 689.54, 7.38, 25.497, 22.208, 404.38, -0.6, 91.01, 51.32],
  [16, 'FTP', 3200, 16, 3200, 3200.7, 100.2, 1.14446, 54.51, 62.381, 162.7, 186.153, 281.89, 4.27, 81.59, 85.15, 81.22, 347.86, 12.88, -1.43, 27.14, 683.95, 11.36, 25.288, 22.128, 404.4, -0.86, 91.012, 53.21],
  [17, 'FTP', 3600, 17, 3600, 3600.64, 100.2, 1.14472, 63.81, 73.044, 169.3, 193.756, 296.62, 5.26, 81.95, 85.83, 81.5, 348.45, 12.34, -1.98, 27.2, 689.73, 13.28, 25.182, 22.25, 404.12, -1.37, 91.013, 52.92],
  [18, 'FTP', 4000, 18, 4000, 4001.18, 100.1, 1.14501, 73.27, 83.894, 174.9, 200.281, 310.76, 6.32, 82.99, 87.32, 82.58, 345.65, 11.88, -2.67, 27.16, 683.42, 18.91, 25.162, 22.327, 403.71, -1.81, 91.01, 52.92],
  [19, 'FTP', 4400, 19, 4400, 4401.87, 100.1, 1.14501, 81.3, 93.091, 176.4, 202.036, 318.94, 7.2, 82.82, 87.66, 84.39, 338.67, 11.71, -3.55, 26.96, 691.4, 24.44, 25.158, 22.32, 403.43, -2.48, 91.008, 51.65],
  [20, 'FTP', 4500, 20, 4500, 4502.59, 100.1, 1.14815, 86.36, 99.156, 183.3, 210.414, 288.97, 6.93, 82.72, 87.7, 85.36, 333.26, 12.57, -1.66, 26.63, 737.64, 27.48, 26.341, 22.376, 403.65, -0.36, 90.922, 48.5],
  [21, 'FTP', 4600, 21, 4600, 4602.39, 100.1, 1.14712, 88.68, 101.724, 184.1, 211.173, 291.75, 7.19, 82.48, 87.73, 88.86, 318.82, 12.46, -1.77, 26.26, 740.93, 31, 25.973, 22.206, 404.36, -0.45, 90.918, 48.56],
  [22, 'FTP', 4700, 22, 4700, 4702.51, 100.1, 1.14602, 90.45, 103.655, 183.8, 210.603, 297.06, 7.46, 82.69, 88.08, 91.25, 308.26, 12.33, -1.9, 26.91, 745.37, 31.78, 25.66, 21.97, 404.3, -0.6, 90.909, 47.74],
  [23, 'FTP', 4800, 23, 4800, 4802.65, 100.1, 1.14568, 92.51, 105.986, 184, 210.852, 302.41, 7.77, 82.75, 88.22, 91.71, 305.16, 12.21, -2.03, 26.61, 748.38, 34.33, 25.605, 21.891, 403.98, -0.76, 90.909, 47.43],
  [24, 'FTP', 4900, 24, 4900, 4903.25, 100.1, 1.1452, 94.39, 108.094, 183.9, 210.659, 305.2, 8, 82.65, 88.34, 93.18, 297.94, 12.17, -2.14, 26.85, 755.77, 35.51, 25.445, 21.814, 403.63, -0.86, 90.908, 46.77],
  [25, 'FTP', 5000, 25, 5000, 5003.09, 100.1, 1.14501, 95.84, 109.743, 183, 209.594, 308.85, 8.22, 82.87, 88.63, 93.61, 295.22, 12.12, -2.25, 26.73, 761.91, 37.78, 25.389, 21.775, 403.45, -0.93, 90.907, 46.39],
  [26, 'FTP', null, null, 5100, 5103.62, 100.1, 1.14471, 98.29, 112.519, 184, 210.683, 309.59, 8.45, 82.76, 88.65, 94.22, 291.46, 12.12, -2.37, 26.79, 768.53, 40.15, 25.35, 21.698, 403.02, -1.08, 90.906, 45.86],
  [27, 'FTP', null, null, 5500, 5504.58, 100.1, 1.14374, 101.66, 116.27, 176.5, 201.873, 318.12, 8.98, 82.59, 88.96, 99.48, 274.31, 12.12, -2.74, 26.99, 795.98, 45.26, 25.153, 21.423, 401.76, -1.24, 90.892, 44.58],
  [28, 'FTP', null, null, 5900, 5905.94, 100.1, 1.14358, 104.11, 119.055, 168.5, 192.694, 319.94, 9.25, 82.65, 89.23, 100.69, 273.7, 12.24, -2.92, 27.04, 815.79, 50.22, 25.14, 21.373, 401.62, -1.41, 90.89, 43.69],
  [29, 'FTP', null, null, 6200, 6206.89, 100.1, 1.14322, 107.21, 122.569, 165.1, 188.78, 316.77, 9.43, 82.47, 89.38, 103.83, 270.09, 12.28, -3.13, 26.82, 815.65, 51.01, 25.085, 21.269, 401.01, -1.66, 90.886, 44.03],
  [30, 'FTP', null, null, 6300, 6305.37, 100.1, 1.14318, 108.13, 123.613, 163.9, 187.367, 314.12, 9.44, 82.59, 89.53, 104.55, 270.89, 12.33, -3.23, 26.91, 815.52, 51.95, 25.068, 21.259, 401.06, -1.68, 90.885, 43.75],
  [31, 'FTP', null, null, 6400, 6406.71, 100.1, 1.14305, 107.97, 123.411, 161.1, 184.138, 313.98, 9.42, 82.62, 89.71, 106.08, 270.51, 12.36, -3.34, 27.01, 815.66, 53.98, 25.043, 21.225, 400.94, -1.7, 90.884, 43.29],
  [32, 'FTP', null, null, 6500, 6507.21, 100.1, 1.14287, 109.91, 125.618, 161.5, 184.546, 310.84, 9.49, 82.43, 89.54, 106.77, 271.21, 12.37, -3.48, 26.92, 809.61, 54.43, 25.04, 21.171, 400.77, -1.74, 90.883, 43.33],
  [33, 'FTP', null, null, 6600, 6605.57, 100.1, 1.1427, 108.9, 124.44, 157.6, 180.048, 314.08, 9.5, 82.58, 89.76, 109.25, 267.76, 12.28, -3.56, 26.79, 798.78, 58.08, 24.976, 21.135, 400.64, -1.71, 90.881, 43.31],
  [34, 'FTP', null, null, 6700, 6709.22, 100.1, 1.14264, 107.38, 122.699, 153, 174.88, 319.57, 9.53, 82.49, 89.79, 109.86, 268.95, 12.29, -3.63, 27.11, 808.55, 58.25, 24.965, 21.112, 400.96, -1.55, 90.879, 43.29],
];

const DATASETS = [
  // Machine 101 — Weeks 40 to 44 (includes exact W43 user sample!)
  { machineId: '101', week: 40, year: 2026, refNo: 11, date: '2026-03-30', engineNo: 'NF91410', bench: 'TC-1', purpose: 'Regular+Dis assy', remarks: 'Baseline intake manifold lot A', testedBy: 'Naveen', powerScale: 0.985, tempOffset: -6, fuelScale: 1.01, kDelta: 0.002 },
  { machineId: '101', week: 41, year: 2026, refNo: 13, date: '2026-04-06', engineNo: 'NF91882', bench: 'TC-1', purpose: 'Regular+Dis assy', remarks: 'Standard calibration check', testedBy: 'Naveen', powerScale: 0.994, tempOffset: -2, fuelScale: 0.995, kDelta: 0.001 },
  { machineId: '101', week: 42, year: 2026, refNo: 15, date: '2026-04-13', engineNo: 'NF92305', bench: 'TC-1', purpose: 'Regular+Shipment', remarks: 'Pre-puma validation', testedBy: 'Karthik', powerScale: 0.998, tempOffset: 3, fuelScale: 0.992, kDelta: -0.001 },
  { machineId: '101', week: 43, year: 2026, refNo: 16, date: '2026-04-20', engineNo: 'NF92780', bench: 'TC-1', purpose: 'Special Request+Shipment', remarks: 'confirmation after puma software update', testedBy: 'Naveen', powerScale: 1.0, tempOffset: 0, fuelScale: 1.0, kDelta: 0.0, exact: true },
  { machineId: '101', week: 44, year: 2026, refNo: 19, date: '2026-04-27', engineNo: 'NF93114', bench: 'TC-1', purpose: 'Regular+Shipment', remarks: 'Post-puma endurance verification', testedBy: 'Naveen', powerScale: 1.008, tempOffset: 4, fuelScale: 0.988, kDelta: -0.002 },

  // Machine 102 — Weeks 40 to 44
  { machineId: '102', week: 40, year: 2026, refNo: 21, date: '2026-03-31', engineNo: 'NG10214', bench: 'TC-2', purpose: 'Regular+Dis assy', remarks: 'Die casting batch B', testedBy: 'Suresh', powerScale: 0.991, tempOffset: -4, fuelScale: 1.005, kDelta: 0.003 },
  { machineId: '102', week: 41, year: 2026, refNo: 24, date: '2026-04-07', engineNo: 'NG10655', bench: 'TC-2', purpose: 'Regular+Dis assy', remarks: 'VVT actuator timing check', testedBy: 'Suresh', powerScale: 1.004, tempOffset: 2, fuelScale: 0.991, kDelta: 0.001 },
  { machineId: '102', week: 42, year: 2026, refNo: 27, date: '2026-04-14', engineNo: 'NG11092', bench: 'TC-2', purpose: 'Special Request+Audit', remarks: 'High EGT watch near redline', testedBy: 'Priya', powerScale: 0.978, tempOffset: 28, fuelScale: 1.022, kDelta: 0.004 },
  { machineId: '102', week: 43, year: 2026, refNo: 30, date: '2026-04-21', engineNo: 'NG11488', bench: 'TC-2', purpose: 'Regular+Shipment', remarks: 'Injector flow re-matched', testedBy: 'Suresh', powerScale: 1.006, tempOffset: -3, fuelScale: 0.986, kDelta: 0.0 },
  { machineId: '102', week: 44, year: 2026, refNo: 33, date: '2026-04-28', engineNo: 'NG11904', bench: 'TC-2', purpose: 'Regular+Shipment', remarks: 'Optimal torque plateau confirmed', testedBy: 'Priya', powerScale: 1.012, tempOffset: 1, fuelScale: 0.982, kDelta: -0.001 },

  // Machine 103 — Weeks 40 to 44
  { machineId: '103', week: 40, year: 2026, refNo: 41, date: '2026-04-01', engineNo: 'NH20401', bench: 'TC-3', purpose: 'Regular+Dis assy', remarks: 'Cell 3 initial run', testedBy: 'Arun', powerScale: 0.996, tempOffset: -5, fuelScale: 0.998, kDelta: 0.002 },
  { machineId: '103', week: 41, year: 2026, refNo: 44, date: '2026-04-08', engineNo: 'NH20877', bench: 'TC-3', purpose: 'Regular+Shipment', remarks: 'Oil pump relief verified', testedBy: 'Arun', powerScale: 1.002, tempOffset: 1, fuelScale: 0.993, kDelta: 0.001 },
  { machineId: '103', week: 42, year: 2026, refNo: 47, date: '2026-04-15', engineNo: 'NH21340', bench: 'TC-3', purpose: 'Regular+Shipment', remarks: 'Steady combustion stability', testedBy: 'Divya', powerScale: 1.009, tempOffset: 5, fuelScale: 0.989, kDelta: 0.0 },
  { machineId: '103', week: 43, year: 2026, refNo: 51, date: '2026-04-22', engineNo: 'NH21790', bench: 'TC-3', purpose: 'Special Request+Shipment', remarks: 'ECU map v1112 validation', testedBy: 'Divya', powerScale: 1.014, tempOffset: 2, fuelScale: 0.981, kDelta: -0.002 },
  { machineId: '103', week: 44, year: 2026, refNo: 55, date: '2026-04-29', engineNo: 'NH22108', bench: 'TC-3', purpose: 'Regular+Shipment', remarks: 'Nominal production release', testedBy: 'Arun', powerScale: 1.011, tempOffset: -1, fuelScale: 0.985, kDelta: -0.001 },
];

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;

function buildWorkbookForDataset(ds) {
  const rows = [];
  rows.push(['# TNGA LOC calculation :', '', '', '', '', '', '', '', 'Engine type:', 'TNGA']);
  rows.push(['', '', '', '', '', '', '', '', 'Testing purpose:', ds.purpose]);
  for (let i = 0; i < 6; i++) rows.push([]);

  // Header row (matching exact schema from user sample)
  const headerRow = [
    'Ref serial number', '202', 'RPM STANDARD', 'AVL_INDEP_TIME', 'SPEED', 'ECU_RPM', 'ALPHA', 'k', 'P', 'P_CORR',
    'TORQUE', 'TORQUC', 'g', 'FC_g_s', 'WTI', 'WTO', 'OT1', 'OP', 'AFR', 'IAP', 'IAT', 'EXT', 'BP', 'TD', 'TW',
    'P_FUEL_IN', 'CR_P', 'PA', 'HUMIDITY',
    '', '', '', '', '',
    'Week', 'Testing Ref No ', 'Testing purpose ', 'Remarks/Change points ', 'Test Bench', 'Engine type',
    'Engine code', 'Engine number', 'Weather', 'Engine weight in Kgs', 'Testing date', 'Testing done by',
    'Over all Judgment', 'Total fuel consumption', 'Year of testing', 'Engine Variant', 'Used fuel type',
    'Used oil type', 'Main software',
  ];
  rows.push(headerRow);

  // Units + inline metadata row
  const unitRow = [
    0, '2.0L-CV-(124E)', 'RPM', '', 'rpm', 'rpm', '%', '-', 'kW', 'kW',
    'Nm', 'Nm', 'g/kWh', 'g/s', '°C', '°C', '°C', 'kPa', '#', 'kPa', '°C', '°C', 'kPa', '°C', '°C',
    'kPa', 'kPa', 'kPa', '%',
    '', '', '', '', '',
    ds.week, ds.refNo, ds.purpose, ds.remarks, ds.bench, 'TNGA',
    '202', ds.engineNo, 'Sunny', 104.5, ds.date, ds.testedBy,
    'OK', 30, ds.year, '2.0L-CV-(124E)', 'Petrol',
    '0W-16', 'Ink_bariki_go_1112_9600_9600.x',
  ];
  rows.push(unitRow);

  // Idle row
  rows.push([1, 'Idle', '800~900', 1, 924, 809.7, 0, 1.14581, -0.09, -0.103, -0.9, -1.06, -8069.5, 0.2, 82.39, 83.16, 64.23, 125.76, 15.96, -56.3, 23.98, 178.43, -0.15, 24.375, 22.946, 396.22, -0.72, 91.03, 73.86]);

  // FTP rows
  const scaledPoints = BASE_POINTS.map((pt, idx) => {
    if (ds.exact) return [...pt];
    const wave = Math.sin((idx / BASE_POINTS.length) * Math.PI) * 0.004;
    const pScale = ds.powerScale + wave;
    const kVal = r3(pt[7] + ds.kDelta);
    const p = r2(pt[8] * pScale);
    const pCorr = r3(p * kVal);
    const tq = r2(pt[10] * pScale);
    const tqCorr = r3(tq * kVal);
    const fc = r2(pt[13] * ds.fuelScale);
    const bsfc = r2((fc * 3600) / Math.max(p, 1));
    const ext = r2(pt[21] + ds.tempOffset + (pt[4] > 5000 ? ds.tempOffset * 0.4 : 0));
    const wto = r2(pt[15] + ds.tempOffset * 0.04);
    const ot1 = r2(pt[16] + ds.tempOffset * 0.08);
    return [
      pt[0], pt[1], pt[2], pt[3], pt[4], pt[5], pt[6], kVal, p, pCorr,
      tq, tqCorr, bsfc, fc, pt[14], wto, ot1, pt[17], pt[18], pt[19], pt[20],
      ext, pt[22], pt[23], pt[24], pt[25], pt[26], pt[27], pt[28],
    ];
  });

  scaledPoints.forEach((p) => rows.push(p));
  rows.push([]);

  // Formatted Performance Test Report section
  rows.push(['', 'TNGA 2.0L CV  PERFORMANCE TEST REPORT:', '', '', '', '', '', '', '', '', '', '', '', '', `W${ds.week}`]);
  rows.push(['', 'Date:', '', ds.date, '', '', '', 'Testing purpose:', '', ds.purpose, '', '', '', 'Use oil:', '', '0W-16']);
  rows.push(['', 'Testing ref no:', '', ds.refNo, '', '', '', 'Engine type:', '', 'TNGA']);
  rows.push(['', 'Cell No.:', '', ds.bench, '', '', '', 'Engine No:', '', ds.engineNo, '', '', '', 'Testing done by-1:', '', ds.testedBy]);
  rows.push(['', 'Engine Code No.:', '', '202', '', '', '', 'Engine Variant:', '', '2.0L-CV-(124E)']);
  rows.push(['', 'Remarks ', '', ds.remarks]);
  rows.push([]);
  rows.push(['', '■　Full load performance test']);
  rows.push([
    '', 'Engine Speed', 'Engine Acc', 'k', 'Power', 'Corrected power', 'Dyno Torque', 'Corrected Torque',
    'Fuel consumption ratio', 'Fuel consumption', 'Water Temp IN', 'Water Temp out', 'Oil Temp', 'Oil Press',
    'Air fuel ratio', 'In Air Press', 'In Air Temp', 'Ex-gas Temp', 'Back pressure', 'TD Temp', 'TW Temp',
    'Fuel Pressure', 'Crank pressure', 'Atmospheric Press',
  ]);
  rows.push([
    '', 'rpm', '%', '-', 'kW', 'kW', 'N･m', 'N･m', 'g/kW･h', 'g/s', '℃', '℃', '℃', 'kPa',
    '', 'kPa', '℃', '℃', 'kPa', '℃', '℃', 'kPa', 'kPa', 'kPa',
  ]);

  scaledPoints.forEach((p) => {
    rows.push([
      '', p[4], p[6], p[7], p[8], p[9], p[10], p[11], p[12], p[13], p[14], p[15], p[16], p[17],
      p[18], p[19], p[20], p[21], p[22], p[23], p[24], p[25], p[26], p[27],
    ]);
  });

  rows.push([]);
  rows.push(['', '■ Over all Judgment', '', 'OK']);
  rows.push(['', '', '', '', 'Lower Band', 'Upper band', 'Lower Band', 'Upper band']);
  rows.push(['', '', '', 4400, 173.4, 219, '', '']);
  rows.push(['', '', '', 4600, 173.4, 219, '', '']);
  rows.push(['', '', '', 6500, '', '', 107.1, 132.4]);
  rows.push(['', '', '', 6600, '', '', 107.1, 132.4]);
  rows.push(['', '', '', 6700, '', '', 107.1, 132.4]);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Test Report');
  return wb;
}

export function generateAllSampleWorkbooks() {
  if (!fs.existsSync(MOUNTED_DIR)) {
    fs.mkdirSync(MOUNTED_DIR, { recursive: true });
  }
  let created = 0;
  for (const ds of DATASETS) {
    const machineDir = path.join(MOUNTED_DIR, ds.machineId);
    if (!fs.existsSync(machineDir)) {
      fs.mkdirSync(machineDir, { recursive: true });
    }
    const filename = `${ds.year}_W${ds.week}_${ds.refNo}_${ds.bench}_TNGA_${ds.machineId}_${ds.engineNo}.xlsx`;
    const filePath = path.join(machineDir, filename);
    const wb = buildWorkbookForDataset(ds);
    XLSX.writeFile(wb, filePath);
    created += 1;
  }
  console.log(`[SampleGen] Generated ${created} week-wise Excel workbooks under ${MOUNTED_DIR}`);
}

generateAllSampleWorkbooks();
