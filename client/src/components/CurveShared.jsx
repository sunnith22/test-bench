import React from 'react';
import { Layers, Sparkles, ListFilter, LineChart as LineIcon, BarChart3 } from 'lucide-react';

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
 * Lets the user compare Line Curve vs Column Chart representation live.
 */
export function ChartTypeToggle({ chartType, onChange }) {
  const options = [
    { id: 'line', label: 'Line', icon: LineIcon },
    { id: 'column', label: 'Column', icon: BarChart3 },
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
