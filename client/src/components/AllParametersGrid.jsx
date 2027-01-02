import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { HelpCircle, Maximize2, Search, SlidersHorizontal, CheckCircle2, Target } from 'lucide-react';
import {
  buildRpmComparisonSeries,
  generateDynamicInsight,
  selectDisplaySeries,
  getLatestParamStats,
  sampleColumnData,
  buildAllWeeksColumnSeries,
} from '../utils/chartHelpers.js';
import {
  CompactCurveTooltip,
  CompactLegendStrip,
  CompareModeToggle,
  ChartTypeToggle,
  WeeklyColumnChart,
  WeeklyLegendStrip,
} from './CurveShared.jsx';

// Exact Excel report order & column keys from Power -> Atmospheric Press (20 parameters)
const REPORT_ORDER_KEYS = [
  'power',
  'correctedPower',
  'torque',
  'correctedTorque',
  'bsfc',
  'fuelRate',
  'waterTempIn',
  'waterTempOut',
  'oilTemp',
  'oilPress',
  'afr',
  'inAirPress',
  'inAirTemp',
  'exGasTemp',
  'backPress',
  'tdTemp',
  'twTemp',
  'fuelPress',
  'crankPress',
  'atmPress',
];

function formatRpmLabel(minRpm, maxRpm) {
  return minRpm === maxRpm ? `${minRpm}` : `${minRpm}–${maxRpm}`;
}

function getTargetBadgeForParam(key, targetSpec) {
  if (!targetSpec) return null;
  if (key === 'power' || key === 'correctedPower') {
    const band =
      targetSpec.powerUpperBand != null
        ? `${targetSpec.powerLowerBand}–${targetSpec.powerUpperBand} kW`
        : `Min ≥${targetSpec.powerLowerBand} kW`;
    return `Target ${band} (${formatRpmLabel(targetSpec.powerBandMinRpm, targetSpec.powerBandMaxRpm)})`;
  }
  if (key === 'torque' || key === 'correctedTorque') {
    const band =
      targetSpec.torqueUpperBand != null
        ? `${targetSpec.torqueLowerBand}–${targetSpec.torqueUpperBand} Nm`
        : `Min ≥${targetSpec.torqueLowerBand} Nm`;
    return `Target ${band} (${formatRpmLabel(targetSpec.torqueBandMinRpm, targetSpec.torqueBandMaxRpm)})`;
  }
  if (key === 'exGasTemp') {
    return 'Limit <890 °C';
  }
  return null;
}

function ComparisonCard({
  index,
  reports,
  param,
  isDark,
  showMean,
  showSpec,
  compareMode,
  chartType,
  targetSpec,
  onExpand,
}) {
  const [showHelp, setShowHelp] = useState(false);

  const { data, seriesMeta } = useMemo(
    () => buildRpmComparisonSeries(reports, param.key),
    [reports, param.key]
  );

  const { isBandMode, visibleSeries, latestSeries, prevSeries, totalRuns } = useMemo(
    () => selectDisplaySeries(seriesMeta, compareMode),
    [seriesMeta, compareMode]
  );

  const latestStat = useMemo(
    () => getLatestParamStats(seriesMeta, param.key),
    [seriesMeta, param.key]
  );

  const insight = useMemo(
    () => (showHelp ? generateDynamicInsight(reports, param) : ''),
    [showHelp, reports, param]
  );

  const gridStroke = isDark ? '#1e293b' : '#f1f5f9';
  const tickFill = isDark ? '#94a3b8' : '#64748b';
  const meanStroke = isDark ? '#e2e8f0' : '#334155';
  const targetBadge = showSpec ? getTargetBadgeForParam(param.key, targetSpec) : null;

  const isPowerChart = param.key === 'power' || param.key === 'correctedPower';
  const isTorqueChart = param.key === 'torque' || param.key === 'correctedTorque';
  const unitDisplay = param.unit && param.unit !== '#' ? param.unit : '';
  const isColumn = chartType === 'column';
  const isWeekly = chartType === 'weekly';
  const chartData = useMemo(
    () => (isColumn ? sampleColumnData(data, 10) : data),
    [data, isColumn]
  );
  const weeklyData = useMemo(
    () => (isWeekly ? buildAllWeeksColumnSeries(reports, param.key) : { rows: [], overallMean: null, totalWeeks: 0 }),
    [reports, param.key, isWeekly]
  );
  const colScrollMinWidth =
    isColumn && visibleSeries.length > 6
      ? Math.max(640, chartData.length * visibleSeries.length * 10)
      : undefined;

  return (
    <div
      style={{ animationDelay: `${Math.min(index * 30, 300)}ms` }}
      className="card-3d animate-fade-up flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {index + 1}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {param.category}
              </span>
              {targetBadge && (
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                  {targetBadge}
                </span>
              )}
              {latestStat && (
                <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0072CE] ring-1 ring-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800">
                  {param.key === 'bsfc' ? 'Best' : 'Latest'}: {latestStat.latestValue}
                  {unitDisplay ? ` ${unitDisplay}` : ''}
                </span>
              )}
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              RPM vs {param.label}{' '}
              {unitDisplay && (
                <span className="font-normal text-slate-500 dark:text-slate-400">({unitDisplay})</span>
              )}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowHelp((v) => !v)}
            title="Understand this graph"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              showHelp
                ? 'bg-[#0072CE] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#0072CE] dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-950/60'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>?</span>
          </button>
          <button
            onClick={() => onExpand(param.key)}
            title="Open full-screen view"
            className="rounded-lg bg-slate-100 p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-[#0072CE] dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showHelp && (
        <div className="mt-2.5 space-y-1.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs dark:border-blue-900/60 dark:bg-blue-950/40">
          <p className="font-medium text-slate-800 dark:text-slate-200">{param.explanation}</p>
          <p className="text-slate-600 dark:text-slate-400">
            <strong className="text-[#0072CE] dark:text-blue-300">Healthy sign:</strong> {param.healthyBehavior}
          </p>
          <p className="text-slate-800 dark:text-blue-200">
            <strong>Live reading:</strong> {insight}
          </p>
        </div>
      )}

      {isWeekly ? (
        <>
          <div className="mt-3">
            <WeeklyColumnChart
              rows={weeklyData.rows}
              overallMean={weeklyData.overallMean}
              paramKey={param.key}
              unit={param.unit}
              isDark={isDark}
              showMean={showMean}
              showSpec={showSpec}
              targetSpec={targetSpec}
              heightClass="h-[235px]"
            />
          </div>
          <WeeklyLegendStrip
            totalWeeks={weeklyData.totalWeeks}
            showMean={showMean}
            latestLabel={latestSeries?.shortLabel}
          />
        </>
      ) : (
        <>
          <div className="mt-3 h-[235px] w-full overflow-x-auto">
            <div className="h-full w-full" style={colScrollMinWidth ? { minWidth: `${colScrollMinWidth}px` } : undefined}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: -8, bottom: 2 }}
                  barCategoryGap="18%"
                  barGap={2}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  {isColumn ? (
                    <XAxis dataKey="rpm" tick={{ fontSize: 10, fill: tickFill }} />
                  ) : (
                    <XAxis dataKey="rpm" type="number" domain={['dataMin', 'dataMax']} tickCount={7} tick={{ fontSize: 10, fill: tickFill }} />
                  )}
                  <YAxis tick={{ fontSize: 10, fill: tickFill }} domain={['auto', 'auto']} width={52} />
                  <Tooltip content={<CompactCurveTooltip unit={param.unit} totalRuns={totalRuns} />} />

                  {showSpec && targetSpec && isPowerChart && (
                    <>
                      {!isColumn && (
                        <ReferenceArea
                          x1={
                            targetSpec.powerBandMinRpm === targetSpec.powerBandMaxRpm
                              ? targetSpec.powerBandMinRpm - 50
                              : targetSpec.powerBandMinRpm
                          }
                          x2={
                            targetSpec.powerBandMinRpm === targetSpec.powerBandMaxRpm
                              ? targetSpec.powerBandMaxRpm + 50
                              : targetSpec.powerBandMaxRpm
                          }
                          y1={targetSpec.powerLowerBand}
                          {...(targetSpec.powerUpperBand != null ? { y2: targetSpec.powerUpperBand } : {})}
                          fill="#10b981"
                          fillOpacity={0.14}
                          stroke="#10b981"
                          strokeDasharray="3 3"
                        />
                      )}
                      <ReferenceLine
                        y={targetSpec.powerLowerBand}
                        stroke="#10b981"
                        strokeDasharray="5 4"
                        strokeWidth={1.5}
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
                          strokeWidth={1.4}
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
                      {!isColumn && (
                        <ReferenceArea
                          x1={
                            targetSpec.torqueBandMinRpm === targetSpec.torqueBandMaxRpm
                              ? targetSpec.torqueBandMinRpm - 50
                              : targetSpec.torqueBandMinRpm
                          }
                          x2={
                            targetSpec.torqueBandMinRpm === targetSpec.torqueBandMaxRpm
                              ? targetSpec.torqueBandMaxRpm + 50
                              : targetSpec.torqueBandMaxRpm
                          }
                          y1={targetSpec.torqueLowerBand}
                          {...(targetSpec.torqueUpperBand != null ? { y2: targetSpec.torqueUpperBand } : {})}
                          fill="#8b5cf6"
                          fillOpacity={0.13}
                          stroke="#8b5cf6"
                          strokeDasharray="3 3"
                        />
                      )}
                      <ReferenceLine
                        y={targetSpec.torqueLowerBand}
                        stroke="#8b5cf6"
                        strokeDasharray="5 4"
                        strokeWidth={1.5}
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
                          strokeWidth={1.4}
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

                  {showSpec && param.key === 'exGasTemp' && (
                    <ReferenceLine
                      y={890}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{ value: 'Limit 890 °C', position: 'insideTopLeft', fontSize: 10, fill: '#ef4444' }}
                    />
                  )}

                  {isBandMode && !isColumn && (
                    <Area
                      type="monotone"
                      dataKey="_range"
                      name={`Range (${totalRuns} runs)`}
                      fill={isDark ? '#38bdf8' : '#0072CE'}
                      fillOpacity={isDark ? 0.16 : 0.13}
                      stroke="none"
                      isAnimationActive={false}
                    />
                  )}

                  {visibleSeries.map((s) =>
                    isColumn ? (
                      <Bar
                        key={s.key}
                        dataKey={s.key}
                        name={s.shortLabel}
                        fill={s.color}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                        isAnimationActive={false}
                      />
                    ) : (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.shortLabel}
                        stroke={s.color}
                        strokeWidth={s.strokeWidth || 2}
                        strokeOpacity={compareMode === 'all' && totalRuns > 6 && s.role !== 'latest' ? 0.65 : 1}
                        dot={s.role === 'latest' && totalRuns <= 6 ? { r: 2 } : false}
                        activeDot={{ r: 4 }}
                        connectNulls
                        isAnimationActive={totalRuns <= 8}
                        animationDuration={500}
                      />
                    )
                  )}

                  {showMean && totalRuns > 1 && (
                    <Line
                      type="monotone"
                      dataKey="_mean"
                      name="Mean"
                      stroke={meanStroke}
                      strokeWidth={1.8}
                      strokeDasharray="5 3"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <CompactLegendStrip
            isBandMode={isBandMode}
            visibleSeries={visibleSeries}
            totalRuns={totalRuns}
            showMean={showMean}
            latestSeries={latestSeries}
            prevSeries={prevSeries}
          />
        </>
      )}
    </div>
  );
}

export default function AllParametersGrid({
  reports,
  parameters,
  onSelectParam,
  isDark,
  selectedMachineLabel,
  targetSpec,
  onOpenTargets,
}) {
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showMean, setShowMean] = useState(true);
  const [showSpec, setShowSpec] = useState(true);
  const [compareMode, setCompareMode] = useState('smart');
  const [chartType, setChartType] = useState('line');

  const paramMap = useMemo(
    () => new Map(parameters.map((p) => [p.key, p])),
    [parameters]
  );

  const orderedParams = useMemo(
    () => REPORT_ORDER_KEYS.map((k) => paramMap.get(k)).filter(Boolean),
    [paramMap]
  );

  const categories = useMemo(() => {
    const cats = new Set(orderedParams.map((p) => p.category));
    return ['ALL', ...Array.from(cats)];
  }, [orderedParams]);

  const visibleParams = useMemo(() => {
    return orderedParams.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.label.toLowerCase().includes(q) ||
          p.shortLabel.toLowerCase().includes(q) ||
          p.key.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orderedParams, category, search]);

  if (!reports.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No weekly reports found for this filter.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'bg-[#0072CE] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {cat === 'ALL' ? `All (${orderedParams.length})` : cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter parameter..."
              className="w-40 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <ChartTypeToggle chartType={chartType} onChange={setChartType} />

          {chartType !== 'weekly' && (
            <CompareModeToggle
              compareMode={compareMode}
              onChange={setCompareMode}
              totalRuns={reports.length}
            />
          )}

          <button
            onClick={() => setShowMean((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              showMean
                ? 'border-slate-800 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Mean
          </button>

          <button
            onClick={() => setShowSpec((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              showSpec
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Target Lines
          </button>

          <button
            onClick={onOpenTargets}
            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-[#0072CE] transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
          >
            <Target className="h-3.5 w-3.5" />
            Variant {targetSpec?.engineCode || '202'} Targets
          </button>
        </div>
      </div>

      <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
        Comparing <strong>{reports.length}</strong> weekly run(s) for{' '}
        <strong>{selectedMachineLabel}</strong> (Variant <strong>{targetSpec?.engineCode || '202'}</strong>: Power{' '}
        <strong>
          {targetSpec?.powerUpperBand != null
            ? `${targetSpec.powerLowerBand}–${targetSpec.powerUpperBand} kW`
            : `Min ≥${targetSpec?.powerLowerBand} kW`}
        </strong>{' '}
        @ {formatRpmLabel(targetSpec?.powerBandMinRpm, targetSpec?.powerBandMaxRpm)} RPM, Torque{' '}
        <strong>
          {targetSpec?.torqueUpperBand != null
            ? `${targetSpec.torqueLowerBand}–${targetSpec.torqueUpperBand} N·m`
            : `Min ≥${targetSpec?.torqueLowerBand} N·m`}
        </strong>{' '}
        @ {formatRpmLabel(targetSpec?.torqueBandMinRpm, targetSpec?.torqueBandMaxRpm)} RPM).
      </p>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {visibleParams.map((param, idx) => (
          <ComparisonCard
            key={param.key}
            index={idx}
            reports={reports}
            param={param}
            isDark={isDark}
            showMean={showMean}
            showSpec={showSpec}
            compareMode={compareMode}
            chartType={chartType}
            targetSpec={targetSpec}
            onExpand={onSelectParam}
          />
        ))}
      </div>
    </div>
  );
}
