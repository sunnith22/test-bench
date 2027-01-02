import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { Target, Sliders, RotateCcw, CheckCircle2, AlertTriangle, Save } from 'lucide-react';
import {
  resolveControlStandard,
  buildMaxTorquePowerTrend,
} from '../utils/chartHelpers.js';

const STORAGE_KEY = 'tnga_control_standard_overrides_v2';

function loadOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function hasNum(val) {
  return val !== null && val !== undefined && val !== '' && Number.isFinite(Number(val));
}

function formatRpmWindow(minRpm, maxRpm) {
  if (minRpm === maxRpm) return `${minRpm} rpm`;
  return `${minRpm} ~ ${maxRpm} rpm`;
}

function formatLimitText(minLimit, maxLimit, unit) {
  if (hasNum(maxLimit)) return `${minLimit} ~ ${maxLimit} ${unit}`;
  return `Min ≥ ${minLimit} ${unit}`;
}

function ControlChartTooltip({ active, payload, unit, minLimit, maxLimit, minRpm, maxRpm, metricLabel }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const isTorque = metricLabel === 'Max Torque';
  const val = isTorque ? row.maxTorque : row.maxPower;
  const rpm = isTorque ? row.torqueRpm : row.powerRpm;
  const inSpec = isTorque ? row.torqueInSpec : row.powerInSpec;
  const fallback = isTorque ? row.torqueFallback : row.powerFallback;

  return (
    <div className="min-w-[220px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-xl backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 dark:border-slate-800">
        <span className="font-mono font-bold text-slate-900 dark:text-white">{row.engineNo}</span>
        <span
          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
            inSpec
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {inSpec ? 'IN SPEC' : 'OUT OF SPEC'}
        </span>
      </div>
      <div className="mt-2 space-y-1 text-[11px]">
        <div className="flex justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">Date / Week</span>
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {row.date || '—'} ({row.weekLabel})
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">{metricLabel}</span>
          <span className="font-mono font-bold text-[#0072CE] dark:text-blue-400">
            {val ?? '—'} {unit} {rpm ? `@ ${rpm} RPM` : ''}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">Control Limit</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {formatLimitText(minLimit, maxLimit, unit)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-slate-500 dark:text-slate-400">RPM Window</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {formatRpmWindow(minRpm, maxRpm)}
          </span>
        </div>
        {fallback && (
          <p className="pt-0.5 text-[10px] text-amber-600 dark:text-amber-400">
            No RPM point inside {formatRpmWindow(minRpm, maxRpm)}; used overall curve peak.
          </p>
        )}
      </div>
    </div>
  );
}

function TransitionDiagramCard({
  title,
  unit,
  dataKey,
  inSpecKey,
  minLimit,
  maxLimit,
  minRpm,
  maxRpm,
  rows,
  isDark,
  variantLabel,
}) {
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#475569';
  const lineStroke = isDark ? '#60a5fa' : '#0f172a';
  const hasMax = hasNum(maxLimit);

  const vals = rows.map((r) => r[dataKey]).filter((v) => v !== null && Number.isFinite(v));
  const dataMin = vals.length ? Math.min(...vals) : minLimit;
  const dataMax = vals.length ? Math.max(...vals) : minLimit;
  const lo = Math.min(dataMin, minLimit);
  const hi = hasMax ? Math.max(dataMax, Number(maxLimit)) : Math.max(dataMax, minLimit);
  const refSpan = hasMax ? Math.abs(Number(maxLimit) - minLimit) : Math.max(Math.abs(hi - lo), 8);
  const pad = Math.max((hi - lo) * 0.35, refSpan * 0.35, 4);
  const yDomain = [Math.max(0, Math.floor(lo - pad)), Math.ceil(hi + pad)];

  const passCount = rows.filter((r) => r[inSpecKey]).length;
  const scrollMinWidth = rows.length > 14 ? Math.max(780, rows.length * 54) : undefined;

  const renderDot = (props) => {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || payload?.[dataKey] === null) return null;
    const ok = payload[inSpecKey];
    return (
      <circle
        key={`${dataKey}_${payload.id}`}
        cx={cx}
        cy={cy}
        r={4.5}
        fill={ok ? (isDark ? '#38bdf8' : '#003876') : '#dc2626'}
        stroke={isDark ? '#0f172a' : '#ffffff'}
        strokeWidth={1.5}
      />
    );
  };

  return (
    <div className="card-3d rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {variantLabel}
            </span>
            <span className="rounded-md bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800">
              Control Standard: {formatLimitText(minLimit, maxLimit, unit)} (@{formatRpmWindow(minRpm, maxRpm)})
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
            Transition Diagram — {title} ({unit})
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
              passCount === rows.length
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800'
            }`}
          >
            {passCount === rows.length ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {passCount} / {rows.length} Within Spec
          </span>
        </div>
      </div>

      <div className="mt-4 h-[310px] w-full overflow-x-auto">
        <div className="h-full w-full" style={scrollMinWidth ? { minWidth: `${scrollMinWidth}px` } : undefined}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 14, right: 24, left: 6, bottom: 26 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis
                dataKey="engineNo"
                interval={0}
                angle={rows.length > 8 ? -35 : 0}
                textAnchor={rows.length > 8 ? 'end' : 'middle'}
                height={rows.length > 8 ? 56 : 28}
                tick={{ fontSize: 10, fontFamily: 'monospace', fill: tickFill }}
              />
              <YAxis
                domain={yDomain}
                width={56}
                tick={{ fontSize: 11, fill: tickFill }}
                label={{
                  value: `${title} (${unit})`,
                  angle: -90,
                  position: 'insideLeft',
                  offset: 4,
                  style: { fontSize: 11, fontWeight: 600, fill: tickFill },
                }}
              />
              <Tooltip
                content={
                  <ControlChartTooltip
                    unit={unit}
                    minLimit={minLimit}
                    maxLimit={maxLimit}
                    minRpm={minRpm}
                    maxRpm={maxRpm}
                    metricLabel={title}
                  />
                }
              />

              <ReferenceArea
                y1={minLimit}
                y2={hasMax ? Number(maxLimit) : yDomain[1]}
                fill="#10b981"
                fillOpacity={isDark ? 0.08 : 0.06}
              />

              {hasMax && (
                <ReferenceLine
                  y={Number(maxLimit)}
                  stroke="#dc2626"
                  strokeWidth={1.8}
                  label={{
                    value: `Max ${maxLimit} ${unit}`,
                    position: 'insideTopRight',
                    fontSize: 11,
                    fontWeight: 700,
                    fill: '#dc2626',
                  }}
                />
              )}

              <ReferenceLine
                y={minLimit}
                stroke="#dc2626"
                strokeWidth={1.8}
                label={{
                  value: `Min ${minLimit} ${unit}`,
                  position: 'insideBottomRight',
                  fontSize: 11,
                  fontWeight: 700,
                  fill: '#dc2626',
                }}
              />

              <Line
                type="linear"
                dataKey={dataKey}
                name={`${title} (${unit})`}
                stroke={lineStroke}
                strokeWidth={2}
                dot={renderDot}
                activeDot={{ r: 6 }}
                connectNulls
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#003876] dark:bg-[#38bdf8]" />
            {hasMax ? 'Within Min–Max' : 'Pass (≥ Min)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
            Out of Spec
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-[#dc2626]" />
            {hasMax ? 'Control Limit (Min & Max)' : 'Control Limit (Min only)'}
          </span>
        </div>
        <span>X-axis: E/G No. in chronological order ({rows.length} engines)</span>
      </div>
    </div>
  );
}

export default function MaxTorquePowerPanel({
  reports,
  selectedMachine,
  selectedEngineCodes = [],
  isDark,
}) {
  const [valueMode, setValueMode] = useState('corrected');
  const [overrides, setOverrides] = useState(() => loadOverrides());
  const [showEditor, setShowEditor] = useState(false);

  const activeStandard = useMemo(
    () => resolveControlStandard(selectedMachine, reports, overrides, selectedEngineCodes),
    [selectedMachine, reports, overrides, selectedEngineCodes]
  );

  const [form, setForm] = useState(activeStandard);
  useEffect(() => {
    setForm(activeStandard);
  }, [activeStandard]);

  const rows = useMemo(
    () => buildMaxTorquePowerTrend(reports, activeStandard, valueMode),
    [reports, activeStandard, valueMode]
  );

  if (!reports || !reports.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No weekly reports found for Machine {selectedMachine}.
      </div>
    );
  }

  const handleSaveOverride = (e) => {
    e.preventDefault();
    const toOpt = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    const next = {
      ...overrides,
      [selectedMachine]: {
        ...form,
        torqueMin: Number(form.torqueMin),
        torqueMax: toOpt(form.torqueMax),
        torqueMinRpm: Number(form.torqueMinRpm),
        torqueMaxRpm: Number(form.torqueMaxRpm),
        powerMin: Number(form.powerMin),
        powerMax: toOpt(form.powerMax),
        powerMinRpm: Number(form.powerMinRpm),
        powerMaxRpm: Number(form.powerMaxRpm),
      },
    };
    setOverrides(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setShowEditor(false);
  };

  const handleResetOverride = () => {
    const next = { ...overrides };
    delete next[selectedMachine];
    setOverrides(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setShowEditor(false);
  };

  return (
    <div className="space-y-5">
      {/* Control Standard Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl bg-blue-50 p-2 text-[#0072CE] dark:bg-blue-950/60 dark:text-blue-400">
            <Target className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Machine {selectedMachine} — {activeStandard.variant} (Variant {activeStandard.engineCode})
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Max Torque: <strong>{formatLimitText(activeStandard.torqueMin, activeStandard.torqueMax, 'N·m')}</strong> (@{formatRpmWindow(activeStandard.torqueMinRpm, activeStandard.torqueMaxRpm)}) • Max Power: <strong>{formatLimitText(activeStandard.powerMin, activeStandard.powerMax, 'kW')}</strong> (@{formatRpmWindow(activeStandard.powerMinRpm, activeStandard.powerMaxRpm)})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setValueMode('corrected')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                valueMode === 'corrected'
                  ? 'bg-[#0072CE] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Corrected (ISO)
            </button>
            <button
              type="button"
              onClick={() => setValueMode('dyno')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                valueMode === 'dyno'
                  ? 'bg-[#0072CE] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Dyno Measured
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Sliders className="h-3.5 w-3.5 text-[#F58220]" />
            Edit RPM Range / Min–Max
          </button>
        </div>
      </div>

      {/* Optional inline folder RPM Range & Min-Max Editor */}
      {showEditor && (
        <form
          onSubmit={handleSaveOverride}
          className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-xs dark:border-blue-900 dark:bg-blue-950/30"
        >
          <div className="mb-3 flex items-center justify-between">
            <p className="font-bold text-slate-900 dark:text-white">
              Customize Control Limits for Machine {selectedMachine} (leave Max blank for Min-only check)
            </p>
            {activeStandard.isCustom && (
              <button
                type="button"
                onClick={handleResetOverride}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Default
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {[
              ['torqueMinRpm', 'Torque RPM Min', true],
              ['torqueMaxRpm', 'Torque RPM Max', true],
              ['torqueMin', 'Torque Min (N·m)', true],
              ['torqueMax', 'Torque Max (Optional)', false],
              ['powerMinRpm', 'Power RPM Min', true],
              ['powerMaxRpm', 'Power RPM Max', true],
              ['powerMin', 'Power Min (kW)', true],
              ['powerMax', 'Power Max (Optional)', false],
            ].map(([key, label, isReq]) => (
              <div key={key}>
                <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  {label}
                </label>
                <input
                  type="number"
                  step="any"
                  required={isReq}
                  placeholder={isReq ? '' : 'None'}
                  value={form[key] ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#0072CE] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0059a8]"
            >
              <Save className="h-3.5 w-3.5" />
              Apply for Machine {selectedMachine}
            </button>
          </div>
        </form>
      )}

      {/* Transition Diagram 1: Max Torque */}
      <TransitionDiagramCard
        title="Max Torque"
        unit="N·m"
        dataKey="maxTorque"
        inSpecKey="torqueInSpec"
        minLimit={activeStandard.torqueMin}
        maxLimit={activeStandard.torqueMax}
        minRpm={activeStandard.torqueMinRpm}
        maxRpm={activeStandard.torqueMaxRpm}
        rows={rows}
        isDark={isDark}
        variantLabel={activeStandard.variant}
      />

      {/* Transition Diagram 2: Max Power */}
      <TransitionDiagramCard
        title="Max Power"
        unit="kW"
        dataKey="maxPower"
        inSpecKey="powerInSpec"
        minLimit={activeStandard.powerMin}
        maxLimit={activeStandard.powerMax}
        minRpm={activeStandard.powerMinRpm}
        maxRpm={activeStandard.powerMaxRpm}
        rows={rows}
        isDark={isDark}
        variantLabel={activeStandard.variant}
      />

      {/* Measurement Strip Table matching TIEI Excel Transition Sheet */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Measurement Value Log — Max Torque & Max Power ({rows.length} engines)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chronological measurement values extracted inside the configured RPM ranges
            </p>
          </div>
        </div>
        <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Week</th>
                <th className="px-3 py-2">E/G No.</th>
                <th className="px-3 py-2">Variant</th>
                <th className="px-3 py-2">Max Torque (N·m)</th>
                <th className="px-3 py-2">Torque Status</th>
                <th className="px-3 py-2">Max Power (kW)</th>
                <th className="px-3 py-2">Power Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-mono text-slate-400">{r.index}</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{r.date || '—'}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {r.weekLabel}
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-slate-900 dark:text-white">
                    {r.engineNo}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">{r.engineCode}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-white">
                    {r.maxTorque ?? '—'}{' '}
                    {r.torqueRpm && (
                      <span className="text-[10px] font-normal text-slate-400">@ {r.torqueRpm}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        r.torqueInSpec
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {r.torqueInSpec ? 'PASS' : 'OUT OF SPEC'}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-white">
                    {r.maxPower ?? '—'}{' '}
                    {r.powerRpm && (
                      <span className="text-[10px] font-normal text-slate-400">@ {r.powerRpm}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        r.powerInSpec
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      }`}
                    >
                      {r.powerInSpec ? 'PASS' : 'OUT OF SPEC'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
