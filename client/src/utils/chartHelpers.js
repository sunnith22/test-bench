export const SERIES_PALETTE = [
  '#0072CE', // TIEI Blue
  '#F58220', // TIEI Orange
  '#10b981', // Emerald
  '#7c3aed', // Violet
  '#e11d48', // Crimson
  '#0891b2', // Cyan
  '#db2777', // Pink
  '#4f46e5', // Indigo
  '#059669', // Teal
  '#ea580c', // Deep Orange
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getReportDateParts(report) {
  const dateStr = report?.metadata?.testingDate || '';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = parseInt(match[1], 10);
    const monthNum = parseInt(match[2], 10);
    return {
      year,
      monthNum,
      monthName: MONTH_NAMES[monthNum - 1] || `Month ${monthNum}`,
      monthShort: MONTH_SHORT[monthNum - 1] || `M${monthNum}`,
    };
  }
  const year = report?.year || new Date().getFullYear();
  const approxMonth = Math.min(12, Math.max(1, Math.ceil(((report?.weekNumber || 1) * 7) / 30.4)));
  return {
    year,
    monthNum: approxMonth,
    monthName: MONTH_NAMES[approxMonth - 1],
    monthShort: MONTH_SHORT[approxMonth - 1],
  };
}

export function getSeriesLabel(report, multiMachine) {
  const { year, monthShort } = getReportDateParts(report);
  const eng = report.metadata?.engineNumber ? ` • ${report.metadata.engineNumber}` : '';
  const prefix = multiMachine ? `M${report.machineId} ` : '';
  return `${prefix}${report.weekLabel} (${monthShort} ${year})${eng}`;
}

export function sortReportsChronologically(reports = []) {
  return [...reports].sort((a, b) => {
    const da = getReportDateParts(a);
    const db = getReportDateParts(b);
    if (da.year !== db.year) return da.year - db.year;
    if ((a.weekNumber || 0) !== (b.weekNumber || 0)) return (a.weekNumber || 0) - (b.weekNumber || 0);
    const ta = a.metadata?.testingDate || '';
    const tb = b.metadata?.testingDate || '';
    if (ta !== tb) return ta.localeCompare(tb);
    return (a.fileName || '').localeCompare(b.fileName || '');
  });
}

export function buildRpmComparisonSeries(reports, paramKey) {
  if (!reports || reports.length === 0) return { data: [], seriesMeta: [] };

  const ordered = sortReportsChronologically(reports);
  const multiMachine = new Set(ordered.map((r) => r.machineId)).size > 1;
  const rpmSet = new Set();
  ordered.forEach((r) => {
    (r.points || []).forEach((pt) => {
      if (pt.rpm !== null && pt.rpm !== undefined) rpmSet.add(pt.rpm);
    });
  });

  const rpms = Array.from(rpmSet).sort((a, b) => a - b);
  const seriesMeta = ordered.map((r, idx) => ({
    id: r._id || `${r.machineId}_${r.weekLabel}_${idx}`,
    key: `s_${idx}`,
    label: getSeriesLabel(r, multiMachine),
    shortLabel: `${r.weekLabel}${r.metadata?.engineNumber ? ` • ${r.metadata.engineNumber}` : ''}`,
    machineId: r.machineId,
    weekLabel: r.weekLabel,
    color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
    report: r,
  }));

  const lookupMaps = ordered.map((r) => {
    const m = new Map();
    (r.points || []).forEach((pt) => m.set(pt.rpm, pt[paramKey]));
    return m;
  });

  const data = rpms.map((rpm) => {
    const row = { rpm };
    const values = [];
    seriesMeta.forEach((s, idx) => {
      const val = lookupMaps[idx].get(rpm);
      if (val !== null && val !== undefined && Number.isFinite(val)) {
        row[s.key] = val;
        values.push(val);
      }
    });
    if (values.length > 0) {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const min = Math.round(Math.min(...values) * 100) / 100;
      const max = Math.round(Math.max(...values) * 100) / 100;
      row._mean = Math.round(mean * 100) / 100;
      row._min = min;
      row._max = max;
      row._range = [min, max];
    }
    return row;
  });

  return { data, seriesMeta };
}

export function buildEnergyBalanceSeries(report) {
  if (!report || !report.points) return [];
  return report.points.map((pt) => ({
    rpm: pt.rpm,
    correctedPower: pt.correctedPower,
    power: pt.power,
    fuelEnergyInputKw: pt.fuelEnergyInputKw,
    thermalEfficiencyPct: pt.thermalEfficiencyPct,
    wasteHeatKw:
      pt.fuelEnergyInputKw !== null && pt.power !== null
        ? Math.round((pt.fuelEnergyInputKw - pt.power) * 100) / 100
        : null,
  }));
}

export function buildWeeklyTrendData(reports) {
  if (!reports || reports.length === 0) return [];
  const sorted = [...reports].sort((a, b) => {
    if ((a.year || 0) !== (b.year || 0)) return (a.year || 0) - (b.year || 0);
    if (a.weekNumber !== b.weekNumber) return a.weekNumber - b.weekNumber;
    return a.machineId.localeCompare(b.machineId);
  });

  return sorted.map((r) => {
    const { monthShort, year } = getReportDateParts(r);
    return {
      id: r._id,
      label: `M${r.machineId} ${r.weekLabel} (${monthShort} ${year})`,
      weekLabel: r.weekLabel,
      weekNumber: r.weekNumber,
      machineId: r.machineId,
      engineNumber: r.metadata?.engineNumber || '',
      testingDate: r.metadata?.testingDate || '',
      peakCorrectedPower: r.summary?.peakCorrectedPower ?? null,
      peakCorrectedTorque: r.summary?.peakCorrectedTorque ?? null,
      minBsfc: r.summary?.minBsfc ?? null,
      maxThermalEfficiency: r.summary?.maxThermalEfficiency ?? null,
      maxExGasTemp: r.summary?.maxExGasTemp ?? null,
      maxBackPress: r.summary?.maxBackPress ?? null,
      specStatus: r.summary?.specStatus || 'PASS',
    };
  });
}

export function generateDynamicInsight(reports, paramMeta) {
  if (!reports || reports.length === 0 || !paramMeta) {
    return 'Select at least one machine and week to generate automated curve diagnostics.';
  }

  const key = paramMeta.key;
  const stats = reports
    .map((r) => {
      const vals = (r.points || [])
        .map((p) => ({ rpm: p.rpm, val: p[key] }))
        .filter((x) => x.val !== null && x.val !== undefined && Number.isFinite(x.val));
      if (!vals.length) return null;
      const maxPt = vals.reduce((a, b) => (b.val > a.val ? b : a));
      const minPt = vals.reduce((a, b) => (b.val < a.val ? b : a));
      return {
        label: `Machine ${r.machineId} (${r.weekLabel})`,
        maxPt,
        minPt,
        specStatus: r.summary?.specStatus,
      };
    })
    .filter(Boolean);

  if (!stats.length) {
    return `No numeric telemetry found for ${paramMeta.shortLabel} in the current selection.`;
  }

  const highest = stats.reduce((a, b) => (b.maxPt.val > a.maxPt.val ? b : a));
  const lowest = stats.reduce((a, b) => (b.minPt.val < a.minPt.val ? b : a));

  if (key === 'bsfc') {
    return `Best fuel efficiency across selected runs is ${lowest.minPt.val} ${paramMeta.unit} at ${lowest.minPt.rpm} RPM in ${lowest.label}.`;
  }
  if (key === 'exGasTemp') {
    const alertRuns = stats.filter((s) => s.maxPt.val > 880);
    if (alertRuns.length > 0) {
      return `Thermal Watch: ${alertRuns.map((a) => `${a.label} (${a.maxPt.val} °C)`).join(', ')} exceeded 880 °C near redline.`;
    }
    return `All selected runs remain safely below 890 °C. Peak EGT is ${highest.maxPt.val} °C at ${highest.maxPt.rpm} RPM (${highest.label}).`;
  }
  if (key === 'correctedPower') {
    return `Peak Corrected power reached ${highest.maxPt.val} kW at ${highest.maxPt.rpm} RPM in ${highest.label} (Pass band: 107.1–132.4 kW).`;
  }
  if (key === 'correctedTorque') {
    return `Peak Corrected Torque reached ${highest.maxPt.val} N·m at ${highest.maxPt.rpm} RPM in ${highest.label} (Pass band: 173.4–219.0 N·m).`;
  }

  return `Across ${stats.length} run(s), ${paramMeta.shortLabel} spans ${lowest.minPt.val} to ${highest.maxPt.val} ${paramMeta.unit} (peak @ ${highest.maxPt.rpm} RPM in ${highest.label}).`;
}

export function downloadReportCsv(report) {
  if (!report || !report.points?.length) return;
  const headers = [
    'RPM', 'ECU_RPM', 'Acc_%', 'k', 'Power_kW', 'Corrected_Power_kW',
    'Dyno_Torque_Nm', 'Corrected_Torque_Nm', 'BSFC_g_kWh', 'Fuel_Rate_g_s',
    'Fuel_Energy_Input_kW', 'Thermal_Efficiency_Pct', 'Water_In_C', 'Water_Out_C',
    'Oil_Temp_C', 'Oil_Press_kPa', 'AFR', 'In_Air_Press_kPa', 'In_Air_Temp_C',
    'Ex_Gas_Temp_C', 'Back_Press_kPa', 'TD_Temp_C', 'TW_Temp_C',
    'Fuel_Press_kPa', 'Crank_Press_kPa', 'Atm_Press_kPa', 'Humidity_Pct',
  ];
  const rows = report.points.map((p) => [
    p.rpm, p.ecuRpm, p.alpha, p.k, p.power, p.correctedPower,
    p.torque, p.correctedTorque, p.bsfc, p.fuelRate,
    p.fuelEnergyInputKw, p.thermalEfficiencyPct, p.waterTempIn, p.waterTempOut,
    p.oilTemp, p.oilPress, p.afr, p.inAirPress, p.inAirTemp,
    p.exGasTemp, p.backPress, p.tdTemp, p.twTemp,
    p.fuelPress, p.crankPress, p.atmPress, p.humidity,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.map((v) => v ?? '').join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Machine_${report.machineId}_${report.weekLabel}_${report.metadata?.engineNumber || 'report'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Selects which runs to draw based on run count and compareMode ('smart' | 'recent5' | 'all').
 * In 'smart' mode when >5 runs exist, summarizes all runs into a Min-Max band + Mean
 * while highlighting the Latest and Previous runs for crystal-clear readability.
 */
export function selectDisplaySeries(seriesMeta = [], compareMode = 'smart') {
  const totalRuns = seriesMeta.length;
  if (totalRuns === 0) {
    return { isBandMode: false, visibleSeries: [], latestSeries: null, prevSeries: null, totalRuns: 0 };
  }

  const latestSeries = seriesMeta[totalRuns - 1];
  const prevSeries = totalRuns > 1 ? seriesMeta[totalRuns - 2] : null;

  if (compareMode === 'smart' && totalRuns > 5) {
    const highlighted = [];
    if (prevSeries) {
      highlighted.push({ ...prevSeries, color: '#F58220', role: 'prev', strokeWidth: 2 });
    }
    highlighted.push({ ...latestSeries, color: '#0072CE', role: 'latest', strokeWidth: 2.8 });
    return {
      isBandMode: true,
      visibleSeries: highlighted,
      latestSeries: highlighted[highlighted.length - 1],
      prevSeries: prevSeries ? highlighted[0] : null,
      totalRuns,
    };
  }

  if (compareMode === 'recent5' && totalRuns > 5) {
    return {
      isBandMode: false,
      visibleSeries: seriesMeta.slice(-5).map((s, idx, arr) => ({
        ...s,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        role: idx === arr.length - 1 ? 'latest' : 'normal',
        strokeWidth: idx === arr.length - 1 ? 2.6 : 1.9,
      })),
      latestSeries,
      prevSeries,
      totalRuns,
    };
  }

  return {
    isBandMode: false,
    visibleSeries: seriesMeta.map((s, idx) => ({
      ...s,
      role: idx === totalRuns - 1 ? 'latest' : 'normal',
      strokeWidth: totalRuns > 6 ? 1.5 : 2.1,
    })),
    latestSeries,
    prevSeries,
    totalRuns,
  };
}

export function getLatestParamStats(seriesMeta = [], paramKey) {
  if (!seriesMeta.length) return null;
  const latest = seriesMeta[seriesMeta.length - 1]?.report;
  const vals = (latest?.points || [])
    .map((p) => p[paramKey])
    .filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  if (!vals.length) return null;
  const value = paramKey === 'bsfc' ? Math.min(...vals) : Math.max(...vals);
  return {
    latestValue: Math.round(value * 100) / 100,
    latestLabel: seriesMeta[seriesMeta.length - 1].shortLabel,
  };
}

/**
 * Downsamples dense 100-RPM points into evenly spaced RPM checkpoints for Column charts
 * so grouped columns stay wide and readable instead of shrinking into thin hairlines.
 */
export function sampleColumnData(data = [], maxBuckets = 10) {
  if (!data || data.length <= maxBuckets) return data;
  const step = (data.length - 1) / (maxBuckets - 1);
  const picked = new Set([0, data.length - 1]);
  for (let i = 1; i < maxBuckets - 1; i++) {
    picked.add(Math.round(i * step));
  }
  return Array.from(picked)
    .sort((a, b) => a - b)
    .map((idx) => data[idx]);
}

/**
 * Builds a Week-on-X-Axis dataset so 20–40+ weeks all fit cleanly in ONE Column chart
 * (one crisp vertical column per weekly run, showing peak/best value + RPM).
 */
export function buildAllWeeksColumnSeries(reports = [], paramKey) {
  if (!reports || !reports.length) {
    return { rows: [], overallMean: null, totalWeeks: 0 };
  }

  const ordered = sortReportsChronologically(reports);
  const rows = ordered.map((r, idx) => {
    const { monthShort, year } = getReportDateParts(r);
    const pts = (r.points || [])
      .map((p) => ({ rpm: p.rpm, val: p[paramKey] }))
      .filter((x) => x.val !== null && x.val !== undefined && Number.isFinite(x.val));

    let chosen = null;
    if (pts.length > 0) {
      chosen =
        paramKey === 'bsfc'
          ? pts.reduce((a, b) => (b.val < a.val ? b : a))
          : pts.reduce((a, b) => (b.val > a.val ? b : a));
    }

    const eng = r.metadata?.engineNumber || '';
    const shortYear = String(year).slice(-2);
    return {
      id: r._id || `${r.machineId}_${r.weekLabel}_${idx}`,
      xLabel: `${r.weekLabel}'${shortYear}`,
      fullLabel: `${r.weekLabel} (${monthShort} ${year})${eng ? ` • ${eng}` : ''}`,
      weekLabel: r.weekLabel,
      engineNumber: eng,
      value: chosen ? Math.round(chosen.val * 100) / 100 : null,
      rpm: chosen?.rpm ?? null,
      isLatest: idx === ordered.length - 1,
    };
  });

  const validVals = rows.map((r) => r.value).filter((v) => v !== null && Number.isFinite(v));
  const overallMean = validVals.length
    ? Math.round((validVals.reduce((a, b) => a + b, 0) / validVals.length) * 100) / 100
    : null;

  return { rows, overallMean, totalWeeks: rows.length };
}

function makeControlStd(
  engineModel,
  engineCode,
  engineSpec,
  partNumber,
  powerMinRpm,
  powerMaxRpm,
  powerMin,
  powerMax,
  torqueMinRpm,
  torqueMaxRpm,
  torqueMin,
  torqueMax
) {
  return {
    engineModel,
    engineCode,
    engineSpec,
    partNumber,
    variant: `${engineModel} ${engineSpec} (${partNumber})`,
    powerMinRpm,
    powerMaxRpm,
    powerMin,
    powerMax: powerMax ?? null,
    torqueMinRpm,
    torqueMaxRpm,
    torqueMin,
    torqueMax: torqueMax ?? null,
  };
}

/**
 * Control standard RPM windows and Min/Max limits per Engine Variant (from Engine Testing Standard Excel).
 * Only variant 103 specifies both Min and Max; all other variants enforce Min only (Max = null).
 */
export const CONTROL_STANDARDS_BY_CODE = {
  '319': makeControlStd('GD', '319', '1GD-MT', '12000-0EE70', 3230, 3570, 127.5, null, 1330, 3570, 357, null),
  '328': makeControlStd('GD', '328', '1GD-AT', '16000-0EA80', 2850, 3570, 127.5, null, 1520, 2940, 425, null),
  '330': makeControlStd('GD', '330', '1GD-MH', '16000-0EB80', 2850, 3570, 127.5, null, 1520, 2940, 425, null),
  '425': makeControlStd('GD', '425', '2GD-MT', '12000-0EF20', 3230, 3570, 93.5, null, 1330, 2940, 291.6, null),
  '332': makeControlStd('GD', '332', '1GD-6AT', '16000-0EL60', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '336': makeControlStd('GD', '336', '1GD-6AT', '16000-08190', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '338': makeControlStd('GD', '338', '1GD-6AT', '16000-08170', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '321': makeControlStd('GD', '321', '1GD-6MT', '12000-08040', 3400, 3400, 127.5, null, 1400, 3400, 357, null),
  '323': makeControlStd('GD', '323', '1GD-6MT', '12000-08130', 3400, 3400, 127.5, null, 1400, 3400, 357, null),
  '340': makeControlStd('GD', '340', '1GD-6AT', '16000-08180', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '342': makeControlStd('GD', '342', '1GD-8AT', '16000-08200', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '344': makeControlStd('GD', '344', '1GD-8AT', '16000-08210', 3000, 3400, 127.5, null, 1600, 2800, 425, null),
  '103': makeControlStd('TNGA', '103', '1.5L-HV', '16000-F3080', 5225, 5700, 59.7, 66.5, 5225, 5700, 110, 122),
  '201': makeControlStd('TNGA', '201', '2.0L-HV', '16000-F2060', 5700, 6200, 96.9, null, 4400, 5200, 162.5, null),
  '202': makeControlStd('TNGA', '202', '2.0L-CONV', '17000-F2210', 6500, 6700, 107.1, null, 4400, 4600, 173.4, null),
  '203': makeControlStd('TNGA', '203', '2.0L-HV', '16000-F2050', 5700, 6200, 96.9, null, 4400, 5200, 162.5, null),
  '204': makeControlStd('TNGA', '204', '2.0L-CONV', '17000-F2200', 6500, 6700, 107.1, null, 4400, 4600, 173.4, null),
  '209': makeControlStd('TNGA', '209', '2.0L-HV-FFV', '16000-F2200', 5700, 6200, 97.75, null, 4400, 5200, 159.8, null),
};

export function extractNormalizedCode(raw) {
  const s = String(raw || '').trim();
  if (CONTROL_STANDARDS_BY_CODE[s]) return s;
  const suffix = s.match(/(\d{3})$/);
  return suffix ? suffix[1] : s;
}

export function resolveControlStandard(machineId, reports = [], overrides = {}, selectedCodes = []) {
  if (machineId && overrides[machineId]) {
    return { ...overrides[machineId], isCustom: true };
  }
  const preferredCode = selectedCodes.length === 1 ? selectedCodes[0] : null;
  const candidates = [
    preferredCode,
    reports[0]?.metadata?.engineCode,
    machineId,
  ];
  for (const cand of candidates) {
    const norm = extractNormalizedCode(cand);
    if (CONTROL_STANDARDS_BY_CODE[norm]) {
      return { ...CONTROL_STANDARDS_BY_CODE[norm], isCustom: false };
    }
  }
  const sb = reports[0]?.specBands;
  if (sb && sb.torqueLowerBand && sb.powerLowerBand) {
    const code = extractNormalizedCode(preferredCode || reports[0]?.metadata?.engineCode || machineId) || 'Custom';
    return {
      engineModel: reports[0]?.metadata?.engineType || '',
      engineCode: code,
      engineSpec: reports[0]?.metadata?.engineVariant || `Variant ${code}`,
      partNumber: '',
      variant: reports[0]?.metadata?.engineVariant || `Variant ${code}`,
      torqueMin: sb.torqueLowerBand,
      torqueMax: sb.torqueUpperBand ?? null,
      torqueMinRpm: sb.torqueBandMinRpm || 3800,
      torqueMaxRpm: sb.torqueBandMaxRpm || 5200,
      powerMin: sb.powerLowerBand,
      powerMax: sb.powerUpperBand ?? null,
      powerMinRpm: sb.powerBandMinRpm || 5200,
      powerMaxRpm: sb.powerBandMaxRpm || 6800,
      isCustom: false,
    };
  }
  return { ...CONTROL_STANDARDS_BY_CODE['202'], isCustom: false };
}

function findMaxInRpmWindow(points = [], fieldKey, minRpm, maxRpm) {
  const valid = points.filter(
    (p) => p.rpm !== null && p.rpm !== undefined && Number.isFinite(p[fieldKey])
  );
  if (!valid.length) return { value: null, rpm: null, usedFallback: false };

  // Handle single-RPM standards (e.g. 3400 for 321 / 323) with a tight +-50 RPM match
  const inWindow =
    minRpm === maxRpm
      ? valid.filter((p) => Math.abs(p.rpm - minRpm) <= 50)
      : valid.filter((p) => p.rpm >= minRpm && p.rpm <= maxRpm);

  const pool = inWindow.length > 0 ? inWindow : valid;
  const best = pool.reduce((a, b) => (b[fieldKey] > a[fieldKey] ? b : a));
  return {
    value: Math.round(best[fieldKey] * 100) / 100,
    rpm: best.rpm,
    usedFallback: inWindow.length === 0,
  };
}

/**
 * Extracts Max Torque & Max Power within the folder's configured RPM ranges
 * for chronological Transition Diagram / Control Chart rendering.
 */
export function buildMaxTorquePowerTrend(reports = [], standard, valueMode = 'corrected') {
  if (!reports.length || !standard) return [];
  const ordered = sortReportsChronologically(reports);
  const torqueKey = valueMode === 'dyno' ? 'torque' : 'correctedTorque';
  const powerKey = valueMode === 'dyno' ? 'power' : 'correctedPower';

  return ordered.map((r, idx) => {
    const torqueRes = findMaxInRpmWindow(
      r.points || [],
      torqueKey,
      Number(standard.torqueMinRpm),
      Number(standard.torqueMaxRpm)
    );
    const powerRes = findMaxInRpmWindow(
      r.points || [],
      powerKey,
      Number(standard.powerMinRpm),
      Number(standard.powerMaxRpm)
    );

    const engNo = r.metadata?.engineNumber || r.weekLabel || `Run ${idx + 1}`;
    const hasTorqueMax = standard.torqueMax !== null && standard.torqueMax !== undefined && Number.isFinite(Number(standard.torqueMax));
    const hasPowerMax = standard.powerMax !== null && standard.powerMax !== undefined && Number.isFinite(Number(standard.powerMax));

    const torqueInSpec =
      torqueRes.value !== null &&
      torqueRes.value >= Number(standard.torqueMin) &&
      (!hasTorqueMax || torqueRes.value <= Number(standard.torqueMax));
    const powerInSpec =
      powerRes.value !== null &&
      powerRes.value >= Number(standard.powerMin) &&
      (!hasPowerMax || powerRes.value <= Number(standard.powerMax));

    return {
      id: r._id || `${r.machineId}_${idx}`,
      index: idx + 1,
      engineNo: engNo,
      date: r.metadata?.testingDate || '',
      weekLabel: r.weekLabel,
      engineCode: r.metadata?.engineCode || standard.engineCode,
      maxTorque: torqueRes.value,
      torqueRpm: torqueRes.rpm,
      torqueFallback: torqueRes.usedFallback,
      torqueInSpec,
      maxPower: powerRes.value,
      powerRpm: powerRes.rpm,
      powerFallback: powerRes.usedFallback,
      powerInSpec,
    };
  });
}
