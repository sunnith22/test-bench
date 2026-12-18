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
  const match =
    fileName.match(/(?:^|[_-\s])W(\d{1,2})(?:[_.\s-]|$)/i) ||
    fileName.match(/week[_\s-]?(\d{1,2})/i);
  return match ? parseInt(match[1], 10) : null;
}

function parseYearFromFilename(fileName) {
  const match = fileName.match(/(?:^|[_.\s-])(20\d{2})(?=[_.\s-]|$)/);
  return match ? parseInt(match[1], 10) : null;
}

function parseEngineNoFromFilename(fileName) {
  const base = fileName.replace(/\.[^.]+$/, '');
  // Matches typical plant engine serial tokens like NF92780, ND97456, A953550, B003256
  const match = base.match(/(?:^|[_\s-])([A-Z]{1,3}\d{5,8})(?=[_\s-]|$)/i);
  return match ? match[1].toUpperCase() : null;
}

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  return s === 'NA' || s === 'NaN' ? '' : s;
}

function normHeader(val) {
  return cleanStr(val).toLowerCase().replace(/[\s\r\n]+/g, ' ').trim();
}

function findCellWithLabel(rows, labelRegex) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = cleanStr(row[c]);
      if (cell && labelRegex.test(cell)) {
        for (let offset = 1; offset <= 6; offset++) {
          const nextVal = cleanStr(row[c + offset]);
          if (nextVal) return nextVal;
        }
      }
    }
  }
  return '';
}

function buildPoint(fields) {
  const { rpm, power, fuelRate } = fields;
  const fuelEnergyInputKw =
    fuelRate !== null && fuelRate !== undefined
      ? round(fuelRate * PETROL_LHV_KJ_PER_G, 2)
      : null;
  const thermalEfficiencyPct =
    fuelEnergyInputKw && fuelEnergyInputKw > 0 && power > 0
      ? round((power / fuelEnergyInputKw) * 100, 2)
      : null;
  return {
    ...fields,
    fuelEnergyInputKw,
    thermalEfficiencyPct,
  };
}

function parseFtpTable(rows) {
  let headerRowIdx = -1;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    const normalized = row.map((v) => cleanStr(v).toUpperCase());
    const hasSpeed = normalized.includes('SPEED') || normalized.includes('ECU_RPM');
    const hasPower = normalized.includes('P') || normalized.includes('P_CORR');
    const hasTorque =
      normalized.includes('TORQUE') ||
      normalized.includes('TORQUC') ||
      normalized.includes('TORQUE_CORR') ||
      normalized.includes('T_CORR');
    if ((normalized.includes('AVL_INDEP_TIME') && hasPower) || (hasSpeed && hasPower && hasTorque)) {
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

  // Check up to 2 rows below header for metadata row (in case of units row)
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

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const serial = toNum(row[0]);
    const mode = cleanStr(row[1]).toUpperCase();

    const getVal = (...names) => {
      for (const name of names) {
        const idx = colIndex[name.toLowerCase()];
        if (idx !== undefined) {
          const v = toNum(row[idx]);
          if (v !== null) return v;
        }
      }
      return null;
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

    if (mode === 'BREAKIN' || mode === 'BREAK-IN') {
      continue;
    }

    // Stop if we already collected FTP points and hit trailing summary/NaN rows
    const rowRpm = getVal('SPEED', 'RPM', 'ECU_RPM') ?? toNum(row[2]);
    const rowPower = getVal('P', 'POWER', 'P_CORR');
    if (points.length > 0 && (mode === 'NAN' || (rowRpm === null && rowPower === null))) {
      break;
    }

    const rpm = rowRpm;
    const power = rowPower;
    if (rpm === null || rpm < 300 || power === null) continue;

    // Skip Idle-like negative/zero power rows if marked as serial 1 without FTP
    if (serial === 1 && mode !== 'FTP' && rpm < 1000 && power <= 0) continue;

    points.push(
      buildPoint({
        rpm,
        ecuRpm: getVal('ECU_RPM'),
        alpha: getVal('ALPHA'),
        k: getVal('k'),
        power,
        correctedPower: getVal('P_CORR', 'POWER_CORR', 'P'),
        torque: getVal('TORQUE'),
        correctedTorque: getVal('TORQUC', 'TORQUE_CORR', 'T_CORR', 'TORQUE'),
        bsfc: getVal('g', 'BSFC'),
        fuelRate: getVal('FC_g_s', 'FUEL_RATE'),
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
      })
    );
  }

  return { inlineMeta, idlePoint, points };
}

function parseReportBlock(rows) {
  let reportStartIdx = -1;
  let weekFromHeader = null;

  for (let r = 0; r < rows.length; r++) {
    const rowStr = (rows[r] || []).map((v) => cleanStr(v)).join(' ');
    if (/PERFORMANCE TEST REPORT|PERFORMANCE REPORT|Full load performance test/i.test(rowStr)) {
      if (reportStartIdx < 0) reportStartIdx = r;
      const wMatch = rowStr.match(/\bW(\d{1,2})\b/i);
      if (wMatch) weekFromHeader = parseInt(wMatch[1], 10);
      if (/PERFORMANCE.*REPORT/i.test(rowStr)) break;
    }
  }

  // Scan for "Engine Speed" / "RPM" header (supporting stacked 2-row headers like "Engine" + "Speed")
  let speedHeaderRowIdx = -1;
  let speedColIdx = -1;
  const searchStart = reportStartIdx >= 0 ? reportStartIdx : 0;

  for (let r = searchStart; r < rows.length; r++) {
    const row0 = rows[r] || [];
    const row1 = rows[r + 1] || [];
    const maxLen = Math.max(row0.length, row1.length);

    let foundCol = -1;
    const combinedRowLabels = [];
    for (let c = 0; c < maxLen; c++) {
      const a = normHeader(row0[c]);
      const b = normHeader(row1[c]);
      const merged = [a, b].filter(Boolean).join(' ');
      combinedRowLabels.push(merged);
      if (
        foundCol < 0 &&
        (/^(engine\s*speed|rpm|speed|eng\.?\s*speed)(\s*[\[(].*[\])])?$/i.test(a) ||
          /^(engine\s*speed|eng\.?\s*speed)(\s*[\[(].*[\])])?$/i.test(merged))
      ) {
        foundCol = c;
      }
    }

    if (foundCol >= 0) {
      const combinedText = combinedRowLabels.join(' ');
      if (
        combinedText.includes('power') ||
        combinedText.includes('torque') ||
        combinedText.includes('kw') ||
        combinedText.includes('ps')
      ) {
        speedHeaderRowIdx = r;
        speedColIdx = foundCol;
        if (reportStartIdx < 0) reportStartIdx = Math.max(0, r - 15);
        break;
      }
    }

    // Fallback: detect unit row ("rpm" + "kW" / "N·m") and step back 1 row
    const unitRowIdx = row0.findIndex((cell) => /^(rpm|r\/min|\[rpm\]|\(rpm\))$/i.test(normHeader(cell)));
    if (unitRowIdx >= 0 && r > 0) {
      const unitRowText = row0.map((c) => normHeader(c)).join(' ');
      if (unitRowText.includes('kw') || unitRowText.includes('ps')) {
        speedHeaderRowIdx = Math.max(0, r - 2);
        speedColIdx = unitRowIdx;
        if (reportStartIdx < 0) reportStartIdx = Math.max(0, speedHeaderRowIdx - 15);
        break;
      }
    }
  }

  if (reportStartIdx < 0 && speedHeaderRowIdx < 0) return null;

  const slice = rows.slice(Math.max(0, reportStartIdx));
  const reportMeta = {
    weekNumber: weekFromHeader,
    testingDate: excelSerialToIsoDate(findCellWithLabel(slice, /^Date:?$/i)),
    testingRefNo: findCellWithLabel(slice, /^Testing ref no:?$/i),
    testBench: findCellWithLabel(slice, /^(Cell No\.?|Test Bench):?$/i),
    weather: findCellWithLabel(slice, /^Weather:?$/i),
    testingPurpose: findCellWithLabel(slice, /^Testing purpose:?$/i),
    engineType: findCellWithLabel(slice, /^Engine type:?$/i),
    engineNumber: findCellWithLabel(slice, /^(Engine No|Engine number):?$/i),
    engineCode: findCellWithLabel(slice, /^(Engine Code No\.?|Engine code):?$/i),
    engineVariant: findCellWithLabel(slice, /^Engine Variant:?$/i),
    fuelType: findCellWithLabel(slice, /^(Use fuel|Used fuel type):?$/i),
    oilType: findCellWithLabel(slice, /^(Use oil|Used oil type):?$/i),
    testedBy: findCellWithLabel(slice, /^(Testing done by-1|Testing done by):?$/i),
    remarks: findCellWithLabel(slice, /^Remarks\s*:?$/i),
    mainSoftware: findCellWithLabel(slice, /^(Main soft|Main software):?$/i),
  };

  const points = [];
  if (speedHeaderRowIdx >= 0) {
    // Combine up to 3 header rows (e.g. "Water" / "Temp IN" / "°C" stacked across rows)
    const hRow0 = rows[speedHeaderRowIdx] || [];
    const hRow1 = rows[speedHeaderRowIdx + 1] || [];
    const hRow2 = rows[speedHeaderRowIdx + 2] || [];

    const maxCols = Math.max(hRow0.length, hRow1.length, hRow2.length);
    const combinedHeaders = [];
    for (let c = 0; c < maxCols; c++) {
      const p0 = normHeader(hRow0[c]);
      const p1 = normHeader(hRow1[c]);
      const p2 = normHeader(hRow2[c]);
      const isUnit = (s) => /^(rpm|r\/min|%|kpa|kw|ps|n.?m|kgf.?m|g\/kw.?h|g\/s|kg\/h|l\/h|°c|℃|#|-)$/.test(s);
      const parts = [p0, isUnit(p1) ? '' : p1, isUnit(p2) ? '' : p2].filter(Boolean);
      combinedHeaders[c] = parts.join(' ');
    }

    const findCol = (regex, excludeRegex = null) => {
      for (let c = speedColIdx; c < combinedHeaders.length; c++) {
        const h = combinedHeaders[c];
        if (!h) continue;
        if (regex.test(h) && (!excludeRegex || !excludeRegex.test(h))) {
          return c;
        }
      }
      return -1;
    };

    const cols = {
      rpm: speedColIdx,
      alpha: findCol(/acc|alpha/),
      k: findCol(/^k$/),
      power: findCol(/\bpower\b/, /corrected|friction/),
      correctedPower: findCol(/corrected\s*power/),
      torque: findCol(/dyno\s*torque|\btorque\b/, /corrected|friction/),
      correctedTorque: findCol(/corrected\s*torque/),
      bsfc: findCol(/fuel\s*consumption\s*ratio|bsfc|g\/kw/),
      fuelRate: findCol(/fuel\s*consumption(?!.*ratio)|fuel\s*rate/),
      waterTempIn: findCol(/water.*in/),
      waterTempOut: findCol(/water.*out/),
      oilTemp: findCol(/oil.*temp/, /friction/),
      oilPress: findCol(/oil.*press/),
      afr: findCol(/air\s*fuel|afr/),
      inAirPress: findCol(/in\s*air\s*press/),
      inAirTemp: findCol(/in\s*air\s*temp/),
      exGasTemp: findCol(/ex-?gas|exhaust.*temp/),
      backPress: findCol(/back\s*press/),
      tdTemp: findCol(/\btd\b/),
      twTemp: findCol(/\btw\b/),
      fuelPress: findCol(/fuel\s*press/),
      crankPress: findCol(/crank\s*press/),
      atmPress: findCol(/atmospheric/),
    };

    // Determine where numeric data rows start (skip stacked label/unit rows)
    let dataStart = speedHeaderRowIdx + 1;
    while (dataStart < Math.min(speedHeaderRowIdx + 5, rows.length)) {
      const candidateRpm = toNum((rows[dataStart] || [])[speedColIdx]);
      if (candidateRpm !== null && candidateRpm >= 300) break;
      dataStart += 1;
    }

    for (let r = dataStart; r < rows.length; r++) {
      const row = rows[r] || [];
      const rpm = toNum(row[cols.rpm]);
      const power = cols.power >= 0 ? toNum(row[cols.power]) : null;
      const corrPower = cols.correctedPower >= 0 ? toNum(row[cols.correctedPower]) : null;
      if (rpm === null || rpm < 300 || (power === null && corrPower === null)) {
        // TNGA sheets often have Idle (~809 RPM) followed by empty Breakin rows before FTP sweep
        if (points.length >= 3) break;
        continue;
      }

      const getC = (cIdx) => (cIdx >= 0 ? toNum(row[cIdx]) : null);
      const pVal = power ?? corrPower;
      points.push(
        buildPoint({
          rpm,
          alpha: getC(cols.alpha),
          k: getC(cols.k),
          power: pVal,
          correctedPower: corrPower ?? pVal,
          torque: getC(cols.torque),
          correctedTorque: getC(cols.correctedTorque) ?? getC(cols.torque),
          bsfc: getC(cols.bsfc),
          fuelRate: getC(cols.fuelRate),
          waterTempIn: getC(cols.waterTempIn),
          waterTempOut: getC(cols.waterTempOut),
          oilTemp: getC(cols.oilTemp),
          oilPress: getC(cols.oilPress),
          afr: getC(cols.afr),
          inAirPress: getC(cols.inAirPress),
          inAirTemp: getC(cols.inAirTemp),
          exGasTemp: getC(cols.exGasTemp),
          backPress: getC(cols.backPress),
          tdTemp: getC(cols.tdTemp),
          twTemp: getC(cols.twTemp),
          fuelPress: getC(cols.fuelPress),
          crankPress: getC(cols.crankPress),
          atmPress: getC(cols.atmPress),
        })
      );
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
  for (let r = 0; r < rows.length; r++) {
    const row = (rows[r] || []).map((v) => normHeader(v));
    const rpmIdx = row.findIndex(
      (c) =>
        c === 'rpm' ||
        c === 'speed' ||
        c === 'engine speed' ||
        c === 'ecu_rpm' ||
        /^(engine\s*speed|rpm|speed)(\s*[\[(].*[\])])?$/i.test(c)
    );
    const pIdx = row.findIndex(
      (c) =>
        c === 'p' ||
        c === 'p_corr' ||
        c === 'power' ||
        c.includes('power') ||
        c === 'output' ||
        /^(output|power)\s*[\[(]?(kw|ps)[\])]?$/i.test(c)
    );
    if (rpmIdx >= 0 && pIdx >= 0) {
      const points = [];
      for (let dr = r + 1; dr < rows.length; dr++) {
        const dRow = rows[dr] || [];
        const rpm = toNum(dRow[rpmIdx]);
        const power = toNum(dRow[pIdx]);
        if (rpm === null || rpm < 300 || power === null) {
          if (points.length >= 3 && rpm === null) break;
          continue;
        }
        const findCol = (matchers) => {
          const idx = row.findIndex((c) => matchers.some((m) => c.includes(m)));
          return idx >= 0 ? toNum(dRow[idx]) : null;
        };
        points.push(
          buildPoint({
            rpm,
            alpha: findCol(['alpha', 'acc']),
            k: findCol(['^k$']),
            power,
            correctedPower: findCol(['p_corr', 'corrected power']) ?? power,
            torque: findCol(['dyno torque', 'torque']),
            correctedTorque: findCol(['torquc', 'corrected torque']),
            bsfc: findCol(['bsfc', 'g/kwh', 'fuel consumption ratio']),
            fuelRate: findCol(['fc_g_s', 'fuel consumption', 'fuel rate']),
            waterTempIn: findCol(['wti', 'water temp in']),
            waterTempOut: findCol(['wto', 'water temp out']),
            oilTemp: findCol(['ot1', 'oil temp']),
            oilPress: findCol(['op', 'oil press']),
            afr: findCol(['afr', 'air fuel']),
            inAirPress: findCol(['iap', 'in air press']),
            inAirTemp: findCol(['iat', 'in air temp']),
            exGasTemp: findCol(['ext', 'ex-gas', 'exhaust']),
            backPress: findCol(['bp', 'back press']),
            tdTemp: findCol(['td']),
            twTemp: findCol(['tw']),
            fuelPress: findCol(['p_fuel_in', 'fuel press']),
            crankPress: findCol(['cr_p', 'crank press']),
            atmPress: findCol(['pa', 'atmospheric']),
          })
        );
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
    points.reduce(
      (best, p) =>
        p[key] !== null && p[key] !== undefined && (best === null || p[key] > best[key]) ? p : best,
      null
    );

  const minPositiveBy = (key) =>
    points.reduce(
      (best, p) =>
        p[key] !== null && p[key] !== undefined && p[key] > 0 && (best === null || p[key] < best[key])
          ? p
          : best,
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

  // Scan ALL sheets in the workbook until we collect FTP & Report blocks
  let ftpData = null;
  let reportBlock = null;
  let genericPoints = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!rows || rows.length === 0) continue;

    if (!ftpData || !ftpData.points?.length) {
      const candidateFtp = parseFtpTable(rows);
      if (candidateFtp?.points?.length) ftpData = candidateFtp;
    }

    if (!reportBlock || !reportBlock.points?.length) {
      const candidateRep = parseReportBlock(rows);
      if (candidateRep?.points?.length || candidateRep?.reportMeta?.engineNumber) {
        if (!reportBlock || candidateRep.points?.length) {
          reportBlock = candidateRep;
        }
      }
    }

    if (genericPoints.length === 0) {
      const candidateGen = parseGenericTabular(rows);
      if (candidateGen.length > 0) genericPoints = candidateGen;
    }
  }

  let points = [];
  if (ftpData?.points?.length && reportBlock?.points?.length) {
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
    points = genericPoints;
  }

  points.sort((a, b) => a.rpm - b.rpm);

  const inline = ftpData?.inlineMeta || {};
  const rep = reportBlock?.reportMeta || {};

  const weekNumber =
    inline.weekNumber ??
    rep.weekNumber ??
    parseWeekFromFilename(fileName) ??
    1;

  const explicitDate = rep.testingDate || inline.testingDate;
  const testingDate = explicitDate || stat.mtime.toISOString().slice(0, 10);
  const year =
    inline.year ??
    (explicitDate && /^\d{4}/.test(explicitDate) ? parseInt(explicitDate.slice(0, 4), 10) : null) ??
    parseYearFromFilename(fileName) ??
    (testingDate && /^\d{4}/.test(testingDate) ? parseInt(testingDate.slice(0, 4), 10) : null) ??
    new Date().getFullYear();

  const metadata = {
    testingRefNo: rep.testingRefNo || inline.testingRefNo || '',
    testingPurpose: rep.testingPurpose || inline.testingPurpose || 'Regular Test',
    remarks: rep.remarks || inline.remarks || '',
    testBench: rep.testBench || inline.testBench || `Machine ${machineId}`,
    engineType: rep.engineType || inline.engineType || 'TNGA',
    engineCode: rep.engineCode || inline.engineCode || String(machineId).replace(/\D+/g, '') || '202',
    engineNumber:
      rep.engineNumber ||
      inline.engineNumber ||
      parseEngineNoFromFilename(fileName) ||
      fileName.replace(/\.[^.]+$/, ''),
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
