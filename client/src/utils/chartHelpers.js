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

export function buildRpmComparisonSeries(reports, paramKey) {
  if (!reports || reports.length === 0) return { data: [], seriesMeta: [] };

  const multiMachine = new Set(reports.map((r) => r.machineId)).size > 1;
  const rpmSet = new Set();
  reports.forEach((r) => {
    (r.points || []).forEach((pt) => {
      if (pt.rpm !== null && pt.rpm !== undefined) rpmSet.add(pt.rpm);
    });
  });

  const rpms = Array.from(rpmSet).sort((a, b) => a - b);
  const seriesMeta = reports.map((r, idx) => ({
    id: r._id || `${r.machineId}_${r.weekLabel}_${idx}`,
    key: `s_${idx}`,
    label: getSeriesLabel(r, multiMachine),
    machineId: r.machineId,
    weekLabel: r.weekLabel,
    color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
    report: r,
  }));

  const lookupMaps = reports.map((r) => {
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
      row._mean = Math.round(mean * 100) / 100;
      row._min = Math.min(...values);
      row._max = Math.max(...values);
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
