import React from 'react';
import { Layers, Sparkles, ListFilter, LineChart as LineIcon, BarChart3, Calendar } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

/**
 * Compact tooltip that never overflows the screen even when 25+ runs are compared.
 */
export function CompactCurveTooltip({ active, payload, label, unit, totalRuns }) {
  if (!active || !payload || !payload.length) return null;

  const row = payload[0]?.payload || {};
  const hasBand = row._min !== undefined && row._max !== undefined && totalRuns > 1;
  const lineItems = payload
    .filter((entry) => entry.dataKey !== '_range' && entry.dataKey !== '_mean' && typeof entry.value === 'number')
    .sort((a, b) => b.value - a.value);

  const visibleItems = lineItems.slice(0, 6);
  const hiddenCount = lineItems.length - visibleItems.length;
  const u = unit && unit !== '#' ? ` ${unit}` : '';

  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white/95 p-2.5 text-xs shadow-xl backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-slate-100 pb-1 font-bold text-slate-800 dark:border-slate-800 dark:text-slate-100">
        <span>{label} RPM</span>
        {totalRuns > 1 && (
          <span className="text-[10px] font-medium text-slate-400">{totalRuns} runs</span>
        )}
      </div>

      {hasBand && (
        <div className="mb-1.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[10px] dark:bg-slate-800/80">
          <div>
            <span className="block text-slate-400">Min</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {row._min}{u}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Mean</span>
            <span className="font-mono font-semibold text-[#0072CE] dark:text-blue-400">
              {row._mean}{u}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Max</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {row._max}{u}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-1">
        {visibleItems.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 truncate text-slate-600 dark:text-slate-300">
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="max-w-[140px] truncate">{entry.name}</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
              {entry.value}{u}
            </span>
          </div>
        ))}
        {hiddenCount > 0 && (
          <p className="pt-0.5 text-[10px] font-medium text-slate-400">
            +{hiddenCount} more run(s) inside band
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Clean legend placed outside the SVG chart so many weeks never crush plot height.
 */
export function CompactLegendStrip({
  isBandMode,
  visibleSeries,
  totalRuns,
  showMean,
  latestSeries,
  prevSeries,
}) {
  if (isBandMode) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="inline-block h-2.5 w-3.5 rounded-xs bg-[#0072CE]/20 ring-1 ring-[#0072CE]/40" />
          Min–Max Band ({totalRuns} runs)
        </span>
        {showMean && (
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="inline-block w-3.5 border-t-2 border-dashed border-slate-600 dark:border-slate-300" />
            Mean
          </span>
        )}
        {prevSeries && (
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="inline-block h-2 w-2 rounded-full bg-[#F58220]" />
            Prev: <strong className="font-medium text-slate-800 dark:text-slate-100">{prevSeries.shortLabel}</strong>
          </span>
        )}
        {latestSeries && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-1.5 py-0.5 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
            <span className="inline-block h-2 w-2 rounded-full bg-[#0072CE]" />
            Latest: <strong>{latestSeries.shortLabel}</strong>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2 flex max-h-11 flex-wrap items-center gap-x-2.5 gap-y-1 overflow-y-auto border-t border-slate-100 pt-2 pr-1 text-[10px] dark:border-slate-800">
      {visibleSeries.map((s) => (
        <span
          key={s.key}
          title={s.label}
          className={`inline-flex items-center gap-1 whitespace-nowrap ${
            s.role === 'latest'
              ? 'font-semibold text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <span
            className="inline-block h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: s.color }}
          />
          {s.shortLabel}
        </span>
      ))}
      {showMean && visibleSeries.length > 1 && (
        <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-block w-3 border-t-2 border-dashed border-slate-700 dark:border-slate-200" />
          Mean
        </span>
      )}
    </div>
  );
}

/**
 * Segmented control allowing users to keep dense folders readable or expand all runs on demand.
 */
export function CompareModeToggle({ compareMode, onChange, totalRuns }) {
  if (totalRuns <= 5) return null;

  const options = [
    { id: 'smart', label: 'Clean View (Band + Latest)', icon: Sparkles },
    { id: 'recent5', label: 'Latest 5', icon: ListFilter },
    { id: 'all', label: `All (${totalRuns})`, icon: Layers },
  ];

  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = compareMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              active
                ? 'bg-[#0072CE] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3 w-3" />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Lets the user compare Line Curve vs RPM Column vs All-Weeks Column representation live.
 */
export function ChartTypeToggle({ chartType, onChange }) {
  const options = [
    { id: 'line', label: 'Line', icon: LineIcon },
    { id: 'column', label: 'Column', icon: BarChart3 },
    { id: 'weekly', label: 'By Week', icon: Calendar },
  ];

  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = chartType === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              active
                ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3 w-3" />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function WeeklyColumnTooltip({ active, payload, unit, overallMean, paramKey }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const u = unit && unit !== '#' ? ` ${unit}` : '';
  const metricName = paramKey === 'bsfc' ? 'Best' : 'Peak';

  return (
    <div className="min-w-[185px] rounded-xl border border-slate-200 bg-white/95 p-2.5 text-xs shadow-xl backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
      <div className="mb-1 border-b border-slate-100 pb-1 font-bold text-slate-800 dark:border-slate-800 dark:text-slate-100">
        {item.fullLabel}
      </div>
      <div className="flex items-center justify-between gap-4 text-[11px]">
        <span className="text-slate-500 dark:text-slate-400">
          {metricName}{item.rpm ? ` @ ${item.rpm} RPM` : ''}
        </span>
        <span className="font-mono font-bold text-[#0072CE] dark:text-blue-400">
          {item.value ?? '—'}{u}
        </span>
      </div>
      {overallMean !== null && overallMean !== undefined && (
        <div className="mt-1 flex items-center justify-between gap-4 text-[11px] text-slate-500 dark:text-slate-400">
          <span>All-Weeks Mean</span>
          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
            {overallMean}{u}
          </span>
        </div>
      )}
    </div>
  );
}

export function WeeklyLegendStrip({ totalWeeks, showMean, latestLabel }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
        <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#0072CE]" />
        Weekly Runs ({totalWeeks})
      </span>
      {latestLabel && (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-50 px-1.5 py-0.5 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#F58220]" />
          Latest: <strong>{latestLabel}</strong>
        </span>
      )}
      {showMean && totalWeeks > 1 && (
        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="inline-block w-3.5 border-t-2 border-dashed border-slate-600 dark:border-slate-300" />
          Mean
        </span>
      )}
    </div>
  );
}

/**
 * Shared Week-on-X-Axis Column Chart showing all selected weeks (e.g. 23+) cleanly in one chart.
 */
export function WeeklyColumnChart({
  rows,
  overallMean,
  paramKey,
  unit,
  isDark,
  showMean,
  showSpec,
  targetSpec,
  heightClass = 'h-[235px]',
  yAxisLabel,
}) {
  const gridStroke = isDark ? '#1e293b' : '#f1f5f9';
  const tickFill = isDark ? '#94a3b8' : '#64748b';
  const meanStroke = isDark ? '#e2e8f0' : '#334155';
  const isPowerChart = paramKey === 'power' || paramKey === 'correctedPower';
  const isTorqueChart = paramKey === 'torque' || paramKey === 'correctedTorque';
  const scrollMinWidth = rows.length > 26 ? Math.max(700, rows.length * 28) : undefined;

  const vals = rows.map((r) => r.value).filter((v) => v !== null && Number.isFinite(v));
  const rawMin = vals.length ? Math.min(...vals) : 0;
  const rawMax = vals.length ? Math.max(...vals) : 100;
  const targetVal =
    showSpec && targetSpec && isPowerChart
      ? targetSpec.powerLowerBand
      : showSpec && targetSpec && isTorqueChart
      ? targetSpec.torqueLowerBand
      : showSpec && paramKey === 'exGasTemp'
      ? 890
      : null;
  const maxTargetVal =
    showSpec && targetSpec && isPowerChart
      ? targetSpec.powerUpperBand ?? null
      : showSpec && targetSpec && isTorqueChart
      ? targetSpec.torqueUpperBand ?? null
      : null;
  const lo = targetVal !== null ? Math.min(rawMin, targetVal) : rawMin;
  const hi = Math.max(
    rawMax,
    targetVal !== null ? targetVal : rawMax,
    maxTargetVal !== null ? maxTargetVal : rawMax
  );
  const span = Math.max(hi - lo, Math.abs(hi) * 0.04, 1);
  const yDomain = [
    rawMin >= 0 ? Math.max(0, Math.floor((lo - span * 0.25) * 10) / 10) : Math.floor((lo - span * 0.25) * 10) / 10,
    Math.ceil((hi + span * 0.15) * 10) / 10,
  ];

  return (
    <div className={`w-full overflow-x-auto ${heightClass}`}>
      <div className="h-full w-full" style={scrollMinWidth ? { minWidth: `${scrollMinWidth}px` } : undefined}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 10, right: 14, left: yAxisLabel ? 6 : -8, bottom: rows.length > 10 ? 18 : 4 }}
            barCategoryGap="20%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="xLabel"
              interval={0}
              angle={rows.length > 10 ? -32 : 0}
              textAnchor={rows.length > 10 ? 'end' : 'middle'}
              height={rows.length > 10 ? 44 : 24}
              tick={{ fontSize: rows.length > 16 ? 9 : 10, fill: tickFill }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: tickFill }}
              domain={yDomain}
              width={52}
              label={
                yAxisLabel
                  ? {
                      value: yAxisLabel,
                      angle: -90,
                      position: 'insideLeft',
                      offset: 4,
                      style: { fontSize: 11, fontWeight: 600, fill: tickFill },
                    }
                  : undefined
              }
            />
            <Tooltip
              content={
                <WeeklyColumnTooltip
                  unit={unit}
                  overallMean={overallMean}
                  paramKey={paramKey}
                />
              }
            />

            {showSpec && targetSpec && isPowerChart && (
              <>
                <ReferenceLine
                  y={targetSpec.powerLowerBand}
                  stroke="#10b981"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                  label={{
                    value: `Min ${targetSpec.powerLowerBand} kW`,
                    position: 'insideTopLeft',
                    fontSize: 10,
                    fill: '#10b981',
                  }}
                />
                {targetSpec.powerUpperBand != null && (
                  <ReferenceLine
                    y={targetSpec.powerUpperBand}
                    stroke="#dc2626"
                    strokeDasharray="5 4"
                    strokeWidth={1.5}
                    label={{
                      value: `Max ${targetSpec.powerUpperBand} kW`,
                      position: 'insideBottomLeft',
                      fontSize: 10,
                      fill: '#dc2626',
                    }}
                  />
                )}
              </>
            )}

            {showSpec && targetSpec && isTorqueChart && (
              <>
                <ReferenceLine
                  y={targetSpec.torqueLowerBand}
                  stroke="#8b5cf6"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                  label={{
                    value: `Min ${targetSpec.torqueLowerBand} Nm`,
                    position: 'insideTopLeft',
                    fontSize: 10,
                    fill: '#8b5cf6',
                  }}
                />
                {targetSpec.torqueUpperBand != null && (
                  <ReferenceLine
                    y={targetSpec.torqueUpperBand}
                    stroke="#dc2626"
                    strokeDasharray="5 4"
                    strokeWidth={1.5}
                    label={{
                      value: `Max ${targetSpec.torqueUpperBand} Nm`,
                      position: 'insideBottomLeft',
                      fontSize: 10,
                      fill: '#dc2626',
                    }}
                  />
                )}
              </>
            )}

            {showSpec && paramKey === 'exGasTemp' && (
              <ReferenceLine
                y={890}
                stroke="#dc2626"
                strokeDasharray="4 4"
                label={{ value: 'Limit 890 °C', position: 'insideTopLeft', fontSize: 10, fill: '#ef4444' }}
              />
            )}

            {showMean && overallMean !== null && rows.length > 1 && (
              <ReferenceLine
                y={overallMean}
                stroke={meanStroke}
                strokeDasharray="5 3"
                strokeWidth={1.6}
              />
            )}

            <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {rows.map((entry) => (
                <Cell
                  key={entry.id}
                  fill={entry.isLatest ? '#F58220' : '#0072CE'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
