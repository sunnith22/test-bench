import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import { getTargetForEngineCode } from '../config/engineCodeTargets.js';

const PETROL_LHV_KJ_PER_G = 43.2; // 43.2 MJ/kg = 43.2 kJ/g

function toNum(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const str = String(val).trim();
  if (!str || str.toUpperCase() === 'NA' || str.toUpperCase() === 'NAN') return null;
  const cleaned = str.replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function round(val, decimals = 3) {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function excelSerialToIsoDate(val) {
  if (!val && val !== 0) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsedNum = Number(trimmed);
    if (!Number.isFinite(parsedNum) || parsedNum < 20000) return trimmed;
    val = parsedNum;
  }
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    // Excel epoch (1899-12-30)
    const utcDays = Math.floor(val - 25569);
    const utcValue = utcDays * 86400 * 1000;
    const date = new Date(utcValue);
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString().slice(0, 10);
    }
  }
  return String(val);
}

function parseWeekFromFilename(fileName) {
  const match = fileName.match(/(?:^|[_-])W(\d{1,2})(?:[_.-]|$)/i) || fileName.match(/week[_\s-]?(\d{1,2})/i);
  return match ? parseInt(match[1], 10) : null;
}

function parseYearFromFilename(fileName) {
  const match = fileName.match(/\b(20\d{2})\b/);
  return match ? parseInt(match[1], 10) : null;
}

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  return s === 'NA' || s === 'NaN' ? '' : s;
}

function findCellWithLabel(rows, labelRegex) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = cleanStr(row[c]);
      if (cell && labelRegex.test(cell)) {
        // Return first non-empty cell to the right within 5 columns
        for (let offset = 1; offset <= 6; offset++) {
          const nextVal = cleanStr(row[c + offset]);
          if (nextVal) return nextVal;
        }
      }
    }
  }
  return '';
}

function parseFtpTable(rows) {
  let headerRowIdx = -1;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    const normalized = row.map((v) => cleanStr(v).toUpperCase());
    if (normalized.includes('AVL_INDEP_TIME') && normalized.includes('P_CORR') && normalized.includes('TORQUC')) {
      headerRowIdx = r;
      break;
    }
  }
  if (headerRowIdx < 0) return null;

  const headers = (rows[headerRowIdx] || []).map((v) => cleanStr(v));
  const colIndex = {};
  headers.forEach((h, idx) => {
    if (h) colIndex[h.toLowerCase()] = idx;
  });

  // Extract inline metadata columns on the right (usually headerRowIdx + 1)
  const metaRow = rows[headerRowIdx + 1] || [];
  const getMeta = (name) => {
    const idx = colIndex[name.toLowerCase()];
    return idx !== undefined ? cleanStr(metaRow[idx]) : '';
  };

  const inlineMeta = {
    weekNumber: toNum(getMeta('Week')),
    testingRefNo: getMeta('Testing Ref No'),
    testingPurpose: getMeta('Testing purpose'),
    remarks: getMeta('Remarks/Change points'),
    testBench: getMeta('Test Bench'),
    engineType: getMeta('Engine type'),
    engineCode: getMeta('Engine code'),
    engineNumber: getMeta('Engine number'),
    weather: getMeta('Weather'),
    engineWeightKg: toNum(getMeta('Engine weight in Kgs')),
    testingDate: excelSerialToIsoDate(metaRow[colIndex['testing date']]),
    testedBy: getMeta('Testing done by'),
    overallJudgment: getMeta('Over all Judgment'),
    totalFuelConsumptionLtr: toNum(getMeta('Total fuel consumption')),
    year: toNum(getMeta('Year of testing')),
    engineVariant: getMeta('Engine Variant'),
    fuelType: getMeta('Used fuel type'),
    oilType: getMeta('Used oil type'),
    mainSoftware: getMeta('Main software'),
  };

  const points = [];
  let idlePoint = null;

  for (let r = headerRowIdx + 2; r < rows.length; r++) {
    const row = rows[r] || [];
    const serial = toNum(row[0]);
    const mode = cleanStr(row[1]).toUpperCase();
    if (serial === null && !mode) {
      // Stop if we hit blank rows after data
      if (points.length > 0) break;
      continue;
    }
    if (serial === 0 || mode === '0' || mode === 'NAN') {
      if (points.length > 0) break;
      continue;
    }

    const getVal = (name) => {
      const idx = colIndex[name.toLowerCase()];
      return idx !== undefined ? toNum(row[idx]) : null;
    };

    if (mode === 'IDLE') {
      idlePoint = {
        ecuRpm: getVal('ECU_RPM'),
        waterTemp: getVal('WTI'),
        oilTemp: getVal('OT1'),
        oilPress: getVal('OP'),
        afr: getVal('AFR'),
        fuelRate: getVal('FC_g_s'),
        intakePress: getVal('IAP'),
        crankPress: getVal('CR_P'),
      };
      continue;
    }

    if (mode === 'FTP' || (serial >= 11 && getVal('SPEED') !== null && getVal('P') !== null)) {
      const rpm = getVal('SPEED') ?? toNum(row[2]);
      const power = getVal('P');
      if (rpm === null || power === null) continue;

      const fuelRate = getVal('FC_g_s');
      const fuelEnergyInputKw = fuelRate !== null ? round(fuelRate * PETROL_LHV_KJ_PER_G, 2) : null;
      const thermalEfficiencyPct =
        fuelEnergyInputKw && fuelEnergyInputKw > 0 && power > 0
          ? round((power / fuelEnergyInputKw) * 100, 2)
          : null;

      points.push({
        rpm,
        ecuRpm: getVal('ECU_RPM'),
        alpha: getVal('ALPHA'),
        k: getVal('k'),
        power,
        correctedPower: getVal('P_CORR'),
        torque: getVal('TORQUE'),
        correctedTorque: getVal('TORQUC'),
        bsfc: getVal('g'),
        fuelRate,
        fuelEnergyInputKw,
        thermalEfficiencyPct,
        waterTempIn: getVal('WTI'),
        waterTempOut: getVal('WTO'),
        oilTemp: getVal('OT1'),
        oilPress: getVal('OP'),
        afr: getVal('AFR'),
        inAirPress: getVal('IAP'),
        inAirTemp: getVal('IAT'),
        exGasTemp: getVal('EXT'),
        backPress: getVal('BP'),
        tdTemp: getVal('TD'),
        twTemp: getVal('TW'),
        fuelPress: getVal('P_FUEL_IN'),
        crankPress: getVal('CR_P'),
        atmPress: getVal('PA'),
        humidity: getVal('HUMIDITY'),
      });
    }
  }

  return { inlineMeta, idlePoint, points };
}

function parseReportBlock(rows) {
  let reportStartIdx = -1;
  let weekFromHeader = null;

  for (let r = 0; r < rows.length; r++) {
    const rowStr = (rows[r] || []).map((v) => cleanStr(v)).join(' ');
    if (/PERFORMANCE TEST REPORT/i.test(rowStr)) {
      reportStartIdx = r;
      const wMatch = rowStr.match(/\bW(\d{1,2})\b/i);
      if (wMatch) weekFromHeader = parseInt(wMatch[1], 10);
      break;
    }
  }

  if (reportStartIdx < 0) return null;

  const slice = rows.slice(reportStartIdx);
  const reportMeta = {
    weekNumber: weekFromHeader,
    testingDate: excelSerialToIsoDate(findCellWithLabel(slice, /^Date:?$/i)),
    testingRefNo: findCellWithLabel(slice, /^Testing ref no:?$/i),
    testBench: findCellWithLabel(slice, /^Cell No\.?:?$/i),
    weather: findCellWithLabel(slice, /^Weather:?$/i),
    testingPurpose: findCellWithLabel(slice, /^Testing purpose:?$/i),
    engineType: findCellWithLabel(slice, /^Engine type:?$/i),
    engineNumber: findCellWithLabel(slice, /^Engine No:?$/i),
    engineCode: findCellWithLabel(slice, /^Engine Code No\.?:?$/i),
    engineVariant: findCellWithLabel(slice, /^Engine Variant:?$/i),
    fuelType: findCellWithLabel(slice, /^Use fuel:?$/i),
    oilType: findCellWithLabel(slice, /^Use oil:?$/i),
    testedBy: findCellWithLabel(slice, /^Testing done by-1:?$/i),
    remarks: findCellWithLabel(slice, /^Remarks\s*:?$/i),
    mainSoftware: findCellWithLabel(slice, /^Main soft$/i),
  };

  // Find Full load performance test table
  let fullLoadIdx = -1;
  for (let r = 0; r < slice.length; r++) {
    const joined = (slice[r] || []).map((v) => cleanStr(v)).join(' ');
    if (/Full load performance test/i.test(joined)) {
      fullLoadIdx = r;
      break;
    }
  }

  const points = [];
  if (fullLoadIdx >= 0) {
    // Look for units row ("rpm") within next 5 rows
    let dataStart = -1;
    for (let r = fullLoadIdx + 1; r < Math.min(fullLoadIdx + 6, slice.length); r++) {
      const firstNonEmpty = (slice[r] || []).find((v) => cleanStr(v) !== '');
      if (String(firstNonEmpty).toLowerCase() === 'rpm') {
        dataStart = r + 1;
        break;
      }
    }

    if (dataStart > 0) {
      for (let r = dataStart; r < slice.length; r++) {
        const row = slice[r] || [];
        // Columns start at index 1 in the report template
        const offset = cleanStr(row[0]) === '' ? 1 : 0;
        const rpm = toNum(row[offset]);
        const power = toNum(row[offset + 3]);
        if (rpm === null || power === null) {
          if (points.length > 0) break;
          continue;
        }
        const fuelRate = toNum(row[offset + 8]);
        const fuelEnergyInputKw = fuelRate !== null ? round(fuelRate * PETROL_LHV_KJ_PER_G, 2) : null;
        const thermalEfficiencyPct =
          fuelEnergyInputKw && fuelEnergyInputKw > 0 && power > 0
            ? round((power / fuelEnergyInputKw) * 100, 2)
            : null;

        points.push({
          rpm,
          alpha: toNum(row[offset + 1]),
          k: toNum(row[offset + 2]),
          power,
          correctedPower: toNum(row[offset + 4]),
          torque: toNum(row[offset + 5]),
          correctedTorque: toNum(row[offset + 6]),
          bsfc: toNum(row[offset + 7]),
          fuelRate,
          fuelEnergyInputKw,
          thermalEfficiencyPct,
          waterTempIn: toNum(row[offset + 9]),
          waterTempOut: toNum(row[offset + 10]),
          oilTemp: toNum(row[offset + 11]),
          oilPress: toNum(row[offset + 12]),
          afr: toNum(row[offset + 13]),
          inAirPress: toNum(row[offset + 14]),
          inAirTemp: toNum(row[offset + 15]),
          exGasTemp: toNum(row[offset + 16]),
          backPress: toNum(row[offset + 17]),
          tdTemp: toNum(row[offset + 18]),
          twTemp: toNum(row[offset + 19]),
          fuelPress: toNum(row[offset + 20]),
          crankPress: toNum(row[offset + 21]),
          atmPress: toNum(row[offset + 22]),
        });
      }
    }
  }

  // Extract Spec Bands from lower right table ("Lower Band", "Upper band") and "■ Standard"
  const codeDefaults = getTargetForEngineCode(reportMeta.engineCode);
  const specBands = {
    powerLowerBand: codeDefaults.powerLowerBand,
    powerUpperBand: codeDefaults.powerUpperBand,
    powerBandMinRpm: codeDefaults.powerBandMinRpm,
    powerBandMaxRpm: codeDefaults.powerBandMaxRpm,
    declaredMaxPower: codeDefaults.declaredMaxPower,
    torqueLowerBand: codeDefaults.torqueLowerBand,
    torqueUpperBand: codeDefaults.torqueUpperBand,
    torqueBandMinRpm: codeDefaults.torqueBandMinRpm,
    torqueBandMaxRpm: codeDefaults.torqueBandMaxRpm,
    declaredMaxTorque: codeDefaults.declaredMaxTorque,
  };

  // Parse "■ Standard" lines like ">107.1 Kw / 6500~6700rpm" and ">173.4 Nm / 4400~4600rpm"
  for (let r = 0; r < slice.length; r++) {
    const row = slice[r] || [];
    const joined = row.map((c) => cleanStr(c)).join(' ');
    if (/Max power/i.test(joined)) {
      const decMatch = joined.match(/(\d+(?:\.\d+)?)\s*kW/i);
      if (decMatch) specBands.declaredMaxPower = Number(decMatch[1]);
      const shipMatch = joined.match(/>\s*(\d+(?:\.\d+)?)\s*kW\s*\/\s*(\d+)\s*[~-]\s*(\d+)/i);
      if (shipMatch) {
        specBands.powerLowerBand = Number(shipMatch[1]);
        specBands.powerBandMinRpm = Number(shipMatch[2]);
        specBands.powerBandMaxRpm = Number(shipMatch[3]);
      }
    }
    if (/Max Torque/i.test(joined)) {
      const decMatch = joined.match(/(\d+(?:\.\d+)?)\s*Nm/i);
      if (decMatch) specBands.declaredMaxTorque = Number(decMatch[1]);
      const shipMatch = joined.match(/>\s*(\d+(?:\.\d+)?)\s*Nm\s*\/\s*(\d+)\s*[~-]\s*(\d+)/i);
      if (shipMatch) {
        specBands.torqueLowerBand = Number(shipMatch[1]);
        specBands.torqueBandMinRpm = Number(shipMatch[2]);
        specBands.torqueBandMaxRpm = Number(shipMatch[3]);
      }
    }
  }

  for (let r = 0; r < slice.length; r++) {
    const row = slice[r] || [];
    const lowerIdx = row.findIndex((c) => /^Lower Band$/i.test(cleanStr(c)));
    if (lowerIdx >= 0) {
      // Check data rows beneath this header
      const torqueMins = [];
      const torqueMaxs = [];
      const torqueRpms = [];
      const powerMins = [];
      const powerMaxs = [];
      const powerRpms = [];

      for (let dr = r + 1; dr < Math.min(r + 30, slice.length); dr++) {
        const dRow = slice[dr] || [];
        const rpmVal = toNum(dRow[lowerIdx - 1]);
        const tLow = toNum(dRow[lowerIdx]);
        const tHigh = toNum(dRow[lowerIdx + 1]);
        const pLow = toNum(dRow[lowerIdx + 2]);
        const pHigh = toNum(dRow[lowerIdx + 3]);
        if (rpmVal && tLow && tHigh) {
          torqueRpms.push(rpmVal);
          torqueMins.push(tLow);
          torqueMaxs.push(tHigh);
        }
        if (rpmVal && pLow && pHigh) {
          powerRpms.push(rpmVal);
          powerMins.push(pLow);
          powerMaxs.push(pHigh);
        }
      }

      if (torqueMins.length) {
        specBands.torqueLowerBand = Math.min(...torqueMins);
        specBands.torqueUpperBand = Math.max(...torqueMaxs);
        specBands.torqueBandMinRpm = Math.min(...torqueRpms);
        specBands.torqueBandMaxRpm = Math.max(...torqueRpms);
      }
      if (powerMins.length) {
        specBands.powerLowerBand = Math.min(...powerMins);
        specBands.powerUpperBand = Math.max(...powerMaxs);
        specBands.powerBandMinRpm = Math.min(...powerRpms);
        specBands.powerBandMaxRpm = Math.max(...powerRpms);
      }
      break;
    }
  }

  // Extract Overall Judgment
  for (let r = 0; r < slice.length; r++) {
    const row = slice[r] || [];
    const idx = row.findIndex((c) => /Over all Judgment/i.test(cleanStr(c)));
    if (idx >= 0 && slice[r + 1]) {
      const val = cleanStr(slice[r + 1][idx]);
      if (val) reportMeta.overallJudgment = val;
      break;
    }
  }

  return { reportMeta, points, specBands };
}

function parseGenericTabular(rows) {
  // Fallback for simplified Excel/CSV sheets with columns like RPM, Power, Torque
  for (let r = 0; r < Math.min(20, rows.length); r++) {
    const row = (rows[r] || []).map((v) => cleanStr(v).toLowerCase());
    const rpmIdx = row.findIndex((c) => c === 'rpm' || c === 'speed' || c === 'engine speed');
    const pIdx = row.findIndex((c) => c === 'p' || c === 'power' || c.includes('power'));
    if (rpmIdx >= 0 && pIdx >= 0) {
      const points = [];
      for (let dr = r + 1; dr < rows.length; dr++) {
        const dRow = rows[dr] || [];
        const rpm = toNum(dRow[rpmIdx]);
        const power = toNum(dRow[pIdx]);
        if (rpm === null || power === null) continue;
        const findCol = (matchers) => {
          const idx = row.findIndex((c) => matchers.some((m) => c.includes(m)));
          return idx >= 0 ? toNum(dRow[idx]) : null;
        };
        const fuelRate = findCol(['fc_g_s', 'fuel consumption', 'fuel rate']);
        const fuelEnergyInputKw = fuelRate !== null ? round(fuelRate * PETROL_LHV_KJ_PER_G, 2) : null;
        const thermalEfficiencyPct =
          fuelEnergyInputKw && fuelEnergyInputKw > 0 && power > 0
            ? round((power / fuelEnergyInputKw) * 100, 2)
            : null;
        points.push({
          rpm,
          power,
          correctedPower: findCol(['p_corr', 'corrected power']) ?? power,
          torque: findCol(['torque', 'dyno torque']),
          correctedTorque: findCol(['torquc', 'corrected torque']),
          bsfc: findCol(['bsfc', 'g/kwh', 'fuel consumption ratio']),
          fuelRate,
          fuelEnergyInputKw,
          thermalEfficiencyPct,
          waterTempIn: findCol(['wti', 'water temp in']),
          waterTempOut: findCol(['wto', 'water temp out']),
          oilTemp: findCol(['ot1', 'oil temp']),
          oilPress: findCol(['op', 'oil press']),
          afr: findCol(['afr', 'air fuel']),
          exGasTemp: findCol(['ext', 'ex-gas', 'exhaust']),
          backPress: findCol(['bp', 'back press']),
          atmPress: findCol(['pa', 'atmospheric']),
        });
      }
      if (points.length > 0) return points;
    }
  }
  return [];
}

function computeSummary(points, specBands) {
  if (!points || points.length === 0) {
    return { pointCount: 0, specStatus: 'WARNING' };
  }

  const maxBy = (key) =>
    points.reduce((best, p) => (p[key] !== null && p[key] !== undefined && (best === null || p[key] > best[key]) ? p : best), null);

  const minPositiveBy = (key) =>
    points.reduce(
      (best, p) =>
        p[key] !== null && p[key] !== undefined && p[key] > 0 && (best === null || p[key] < best[key]) ? p : best,
      null
    );

  const peakP = maxBy('power');
  const peakCP = maxBy('correctedPower');
  const peakT = maxBy('torque');
  const peakCT = maxBy('correctedTorque');
  const minBsfc = minPositiveBy('bsfc');
  const maxEff = maxBy('thermalEfficiencyPct');
  const maxFuelE = maxBy('fuelEnergyInputKw');
  const maxEgt = maxBy('exGasTemp');
  const maxBp = maxBy('backPress');
  const maxOilT = maxBy('oilTemp');
  const maxOilP = maxBy('oilPress');

  const atmVals = points.map((p) => p.atmPress).filter((v) => v !== null && v !== undefined);
  const avgAtmPress = atmVals.length ? round(atmVals.reduce((a, b) => a + b, 0) / atmVals.length, 3) : null;

  let specStatus = 'PASS';
  if (specBands && peakCP && peakCT) {
    const pVal = peakCP.correctedPower;
    const tVal = peakCT.correctedTorque;
    if (
      (specBands.powerLowerBand && pVal < specBands.powerLowerBand) ||
      (specBands.powerUpperBand && pVal > specBands.powerUpperBand) ||
      (specBands.torqueLowerBand && tVal < specBands.torqueLowerBand) ||
      (specBands.torqueUpperBand && tVal > specBands.torqueUpperBand)
    ) {
      specStatus = 'FAIL';
    } else if (maxEgt && maxEgt.exGasTemp > 890) {
      specStatus = 'WARNING';
    }
  }

  return {
    peakPower: round(peakP?.power, 2),
    peakPowerRpm: peakP?.rpm ?? null,
    peakCorrectedPower: round(peakCP?.correctedPower, 2),
    peakCorrectedPowerRpm: peakCP?.rpm ?? null,
    peakTorque: round(peakT?.torque, 2),
    peakTorqueRpm: peakT?.rpm ?? null,
    peakCorrectedTorque: round(peakCT?.correctedTorque, 2),
    peakCorrectedTorqueRpm: peakCT?.rpm ?? null,
    minBsfc: round(minBsfc?.bsfc, 2),
    minBsfcRpm: minBsfc?.rpm ?? null,
    maxThermalEfficiency: round(maxEff?.thermalEfficiencyPct, 2),
    maxThermalEfficiencyRpm: maxEff?.rpm ?? null,
    maxFuelEnergyInputKw: round(maxFuelE?.fuelEnergyInputKw, 2),
    maxExGasTemp: round(maxEgt?.exGasTemp, 1),
    maxBackPress: round(maxBp?.backPress, 2),
    maxOilTemp: round(maxOilT?.oilTemp, 1),
    maxOilPress: round(maxOilP?.oilPress, 1),
    avgAtmPress,
    pointCount: points.length,
    specStatus,
  };
}

export function parseTestReportFile(filePath, machineId) {
  const fileName = path.basename(filePath);
  const stat = fs.statSync(filePath);
  const workbook = XLSX.readFile(filePath, { raw: true });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  const ftpData = parseFtpTable(rows);
  const reportBlock = parseReportBlock(rows);

  let points = [];
  if (ftpData?.points?.length && reportBlock?.points?.length) {
    // Merge FTP points (which include ecuRpm and humidity) with report block points
    const reportByRpm = new Map(reportBlock.points.map((p) => [p.rpm, p]));
    points = ftpData.points.map((p) => ({
      ...(reportByRpm.get(p.rpm) || {}),
      ...p,
    }));
  } else if (ftpData?.points?.length) {
    points = ftpData.points;
  } else if (reportBlock?.points?.length) {
    points = reportBlock.points;
  } else {
    points = parseGenericTabular(rows);
  }

  points.sort((a, b) => a.rpm - b.rpm);

  const inline = ftpData?.inlineMeta || {};
  const rep = reportBlock?.reportMeta || {};

  const weekNumber =
    inline.weekNumber ??
    rep.weekNumber ??
    parseWeekFromFilename(fileName) ??
    1;

  const testingDate = rep.testingDate || inline.testingDate || stat.mtime.toISOString().slice(0, 10);
  const year =
    inline.year ??
    (testingDate && /^\d{4}/.test(testingDate) ? parseInt(testingDate.slice(0, 4), 10) : null) ??
    parseYearFromFilename(fileName) ??
    new Date().getFullYear();

  const metadata = {
    testingRefNo: rep.testingRefNo || inline.testingRefNo || '',
    testingPurpose: rep.testingPurpose || inline.testingPurpose || 'Regular Test',
    remarks: rep.remarks || inline.remarks || '',
    testBench: rep.testBench || inline.testBench || `Machine ${machineId}`,
    engineType: rep.engineType || inline.engineType || 'TNGA',
    engineCode: rep.engineCode || inline.engineCode || '202',
    engineNumber: rep.engineNumber || inline.engineNumber || fileName.replace(/\.[^.]+$/, ''),
    engineVariant: rep.engineVariant || inline.engineVariant || '2.0L-CV-(124E)',
    weather: rep.weather || inline.weather || '',
    testingDate,
    testedBy: rep.testedBy || inline.testedBy || '',
    fuelType: rep.fuelType || inline.fuelType || 'Petrol',
    oilType: rep.oilType || inline.oilType || '0W-16',
    mainSoftware: rep.mainSoftware || inline.mainSoftware || '',
    overallJudgment: rep.overallJudgment || inline.overallJudgment || 'OK',
    engineWeightKg: inline.engineWeightKg ?? 104.5,
    totalFuelConsumptionLtr: inline.totalFuelConsumptionLtr ?? 30,
  };

  const codeFallback = getTargetForEngineCode(metadata.engineCode);
  const specBands = reportBlock?.specBands || {
    powerLowerBand: codeFallback.powerLowerBand,
    powerUpperBand: codeFallback.powerUpperBand,
    powerBandMinRpm: codeFallback.powerBandMinRpm,
    powerBandMaxRpm: codeFallback.powerBandMaxRpm,
    declaredMaxPower: codeFallback.declaredMaxPower,
    torqueLowerBand: codeFallback.torqueLowerBand,
    torqueUpperBand: codeFallback.torqueUpperBand,
    torqueBandMinRpm: codeFallback.torqueBandMinRpm,
    torqueBandMaxRpm: codeFallback.torqueBandMaxRpm,
    declaredMaxTorque: codeFallback.declaredMaxTorque,
  };

  const summary = computeSummary(points, specBands);

  return {
    machineId: String(machineId),
    fileName,
    filePath: path.resolve(filePath),
    fileModifiedAt: stat.mtime,
    fileSize: stat.size,
    weekNumber,
    weekLabel: `W${String(weekNumber).padStart(2, '0')}`,
    year,
    metadata,
    specBands,
    idlePoint: ftpData?.idlePoint || null,
    points,
    summary,
  };
}
