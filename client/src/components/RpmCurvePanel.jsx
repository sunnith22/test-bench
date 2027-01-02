import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';
import { HelpCircle, Sparkles, SlidersHorizontal, CheckCircle2, Info, Target } from 'lucide-react';
import {
  buildRpmComparisonSeries,
  buildEnergyBalanceSeries,
  generateDynamicInsight,
  selectDisplaySeries,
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

export default function RpmCurvePanel({ reports, paramMeta, isDark, targetSpec, onOpenTargets }) {
  const [showMean, setShowMean] = useState(true);
  const [showSpecBands, setShowSpecBands] = useState(true);
  const [compareMode, setCompareMode] = useState('smart');
  const [chartType, setChartType] = useState('line');
  const [energyRunIdx, setEnergyRunIdx] = useState(0);

  const paramKey = paramMeta?.key || 'power';
  const unit = paramMeta?.unit || 'kW';

  const { data, seriesMeta } = useMemo(
    () => buildRpmComparisonSeries(reports, paramKey),
    [reports, paramKey]
  );

  const { isBandMode, visibleSeries, latestSeries, prevSeries, totalRuns } = useMemo(
    () => selectDisplaySeries(seriesMeta, compareMode),
    [seriesMeta, compareMode]
  );

  const safeEnergyIdx = Math.min(energyRunIdx, Math.max(0, reports.length - 1));
  const selectedEnergyReport = reports[safeEnergyIdx] || reports[0];
  const energyData = useMemo(
    () => buildEnergyBalanceSeries(selectedEnergyReport),
    [selectedEnergyReport]
  );

  const liveInsight = useMemo(
    () => generateDynamicInsight(reports, paramMeta),
    [reports, paramMeta]
  );

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#475569';
  const meanStroke = isDark ? '#f8fafc' : '#0f172a';

  const isPowerChart = paramKey === 'power' || paramKey === 'correctedPower';
  const isTorqueChart = paramKey === 'torque' || paramKey === 'correctedTorque';
  const isColumn = chartType === 'column';
  const isWeekly = chartType === 'weekly';
  const chartData = useMemo(
    () => (isColumn ? sampleColumnData(data, 13) : data),
    [data, isColumn]
  );
  const weeklyData = useMemo(
    () => (isWeekly ? buildAllWeeksColumnSeries(reports, paramKey) : { rows: [], overallMean: null, totalWeeks: 0 }),
    [reports, paramKey, isWeekly]
  );
  const colScrollMinWidth =
    isColumn && visibleSeries.length > 6
      ? Math.max(780, chartData.length * visibleSeries.length * 12)
      : undefined;

  if (!reports || reports.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No test reports match the current Machine / Week filter.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  {paramMeta?.category || 'Power & Torque'}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Comparing {reports.length} weekly run{reports.length > 1 ? 's' : ''}
                </span>
              </div>
              <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                RPM vs {paramMeta?.label || 'Power'} {unit && unit !== '#' ? `(${unit})` : ''}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ChartTypeToggle chartType={chartType} onChange={setChartType} />
              {!isWeekly && (
                <CompareModeToggle
                  compareMode={compareMode}
                  onChange={setCompareMode}
                  totalRuns={reports.length}
                />
              )}
              <button
                onClick={() => setShowMean((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showMean
                    ? 'border-slate-800 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Mean Curve
              </button>
              <button
                onClick={() => setShowSpecBands((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showSpecBands
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Target Lines
              </button>
              <button
                onClick={onOpenTargets}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-[#0072CE] transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
              >
                <Target className="h-3.5 w-3.5" />
                Code {targetSpec?.engineCode || '202'}
              </button>
            </div>
          </div>

          {isWeekly ? (
            <>
              <div className="mt-4">
                <WeeklyColumnChart
                  rows={weeklyData.rows}
                  overallMean={weeklyData.overallMean}
                  paramKey={paramKey}
                  unit={unit}
                  isDark={isDark}
                  showMean={showMean}
                  showSpec={showSpecBands}
                  targetSpec={targetSpec}
                  heightClass="h-[380px]"
                  yAxisLabel={`${paramMeta?.shortLabel || 'Value'}${unit && unit !== '#' ? ` (${unit})` : ''}`}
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
              <div className="mt-4 h-[380px] w-full overflow-x-auto">
                <div className="h-full w-full" style={colScrollMinWidth ? { minWidth: `${colScrollMinWidth}px` } : undefined}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 12, right: 20, left: 6, bottom: 12 }}
                      barCategoryGap="18%"
                      barGap={2}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      {isColumn ? (
                        <XAxis
                          dataKey="rpm"
                          tick={{ fontSize: 11, fill: tickFill }}
                          label={{
                            value: 'Engine Speed (RPM)',
                            position: 'insideBottom',
                            offset: -6,
                            style: { fontSize: 11, fontWeight: 600, fill: tickFill },
                          }}
                        />
                      ) : (
                        <XAxis
                          dataKey="rpm"
                          type="number"
                          domain={['dataMin', 'dataMax']}
                          tickCount={12}
                          tick={{ fontSize: 11, fill: tickFill }}
                          label={{
                            value: 'Engine Speed (RPM)',
                            position: 'insideBottom',
                            offset: -6,
                            style: { fontSize: 11, fontWeight: 600, fill: tickFill },
                          }}
                        />
                      )}
                      <YAxis
                        tick={{ fontSize: 11, fill: tickFill }}
                        width={54}
                        domain={['auto', 'auto']}
                        label={{
                          value: `${paramMeta?.shortLabel || 'Value'}${unit && unit !== '#' ? ` (${unit})` : ''}`,
                          angle: -90,
                          position: 'insideLeft',
                          offset: 4,
                          style: { fontSize: 11, fontWeight: 600, fill: tickFill },
                        }}
                      />
                      <Tooltip content={<CompactCurveTooltip unit={unit} totalRuns={totalRuns} />} />

                      {showSpecBands && targetSpec && isPowerChart && (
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
                            strokeWidth={1.8}
                            label={{
                              value: `Min ${targetSpec.powerLowerBand} kW (${
                                targetSpec.powerBandMinRpm === targetSpec.powerBandMaxRpm
                                  ? targetSpec.powerBandMinRpm
                                  : `${targetSpec.powerBandMinRpm}–${targetSpec.powerBandMaxRpm}`
                              })`,
                              position: 'insideTopLeft',
                              fontSize: 10,
                              fill: '#10b981',
                            }}
                          />
                          {targetSpec.powerUpperBand != null && (
                            <ReferenceLine
                              y={targetSpec.powerUpperBand}
                              stroke="#dc2626"
                              strokeDasharray="4 4"
                              strokeWidth={1.6}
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

                      {showSpecBands && targetSpec && isTorqueChart && (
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
                            strokeWidth={1.8}
                            label={{
                              value: `Min ${targetSpec.torqueLowerBand} Nm (${
                                targetSpec.torqueBandMinRpm === targetSpec.torqueBandMaxRpm
                                  ? targetSpec.torqueBandMinRpm
                                  : `${targetSpec.torqueBandMinRpm}–${targetSpec.torqueBandMaxRpm}`
                              })`,
                              position: 'insideTopLeft',
                              fontSize: 10,
                              fill: '#8b5cf6',
                            }}
                          />
                          {targetSpec.torqueUpperBand != null && (
                            <ReferenceLine
                              y={targetSpec.torqueUpperBand}
                              stroke="#dc2626"
                              strokeDasharray="4 4"
                              strokeWidth={1.6}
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

                      {showSpecBands && paramKey === 'exGasTemp' && (
                        <ReferenceLine
                          y={890}
                          stroke="#dc2626"
                          strokeDasharray="4 4"
                          label={{ value: 'Thermal Limit 890 °C', position: 'insideTopLeft', fontSize: 10, fill: '#ef4444' }}
                        />
                      )}

                      {showSpecBands && paramKey === 'waterTempIn' && (
                        <ReferenceArea y1={80} y2={84} fill="#0284c7" fillOpacity={0.1} stroke="#0284c7" strokeDasharray="3 3" />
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
                            name={s.label}
                            fill={s.color}
                            radius={[4, 4, 0, 0]}
                            maxBarSize={22}
                            isAnimationActive={false}
                          />
                        ) : (
                          <Line
                            key={s.key}
                            type="monotone"
                            dataKey={s.key}
                            name={s.label}
                            stroke={s.color}
                            strokeWidth={s.strokeWidth || 2}
                            strokeOpacity={compareMode === 'all' && totalRuns > 6 && s.role !== 'latest' ? 0.65 : 1}
                            dot={s.role === 'latest' && totalRuns <= 6 ? { r: 2.5 } : false}
                            activeDot={{ r: 5 }}
                            connectNulls
                            isAnimationActive={totalRuns <= 8}
                          />
                        )
                      )}

                      {showMean && totalRuns > 1 && (
                        <Line
                          type="monotone"
                          dataKey="_mean"
                          name="Selected Mean"
                          stroke={meanStroke}
                          strokeWidth={2.2}
                          strokeDasharray="6 4"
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

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <HelpCircle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Understanding This Graph</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Plain-English engineering guide</p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Formula / Sensor</p>
              <p className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">{paramMeta?.formula}</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">What It Shows</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{paramMeta?.explanation}</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">What Healthy Curves Look Like</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{paramMeta?.healthyBehavior}</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900/60 dark:bg-blue-950/40">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Live Data Observation
            </div>
            <p className="mt-1 text-xs leading-relaxed text-blue-800 dark:text-blue-200">{liveInsight}</p>
          </div>
        </aside>
      </div>

      {/* Energy Conversion Balance Chart */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                RPM vs Energy Conversion Balance (Fuel Energy In vs Shaft Power Out)
              </h3>
              <span
                title="1 kW = 1 kJ/s. Compares total chemical energy entering from petrol (g/s × 43.2 kJ/g) against useful shaft power output (kW) and Brake Thermal Efficiency (%)."
                className="cursor-help text-slate-400 hover:text-slate-600"
              >
                <Info className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Shows how much fuel energy (kW) converts into useful mechanical shaft power vs heat losses.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Inspect Week:</label>
            <select
              value={safeEnergyIdx}
              onChange={(e) => setEnergyRunIdx(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {reports.map((r, idx) => (
                <option key={r._id || idx} value={idx}>
                  Machine {r.machineId} • {r.weekLabel} ({r.metadata?.engineNumber})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[300px] lg:col-span-9">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={energyData} margin={{ top: 10, right: 20, left: 6, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="rpm" tick={{ fontSize: 11, fill: tickFill }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: tickFill }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 45]} tick={{ fontSize: 11, fill: '#10b981' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    fontSize: '12px',
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    color: isDark ? '#f8fafc' : '#0f172a',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Area yAxisId="left" type="monotone" dataKey="fuelEnergyInputKw" name="Fuel Chemical Energy Input (kW)" fill="#f59e0b" fillOpacity={isDark ? 0.2 : 0.25} stroke="#f59e0b" strokeWidth={2} />
                <Bar yAxisId="left" dataKey="correctedPower" name="Corrected power (kW)" fill="#0072CE" radius={[4, 4, 0, 0]} barSize={16} />
                <Line yAxisId="right" type="monotone" dataKey="thermalEfficiencyPct" name="Thermal Efficiency (%)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-col justify-center space-y-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 lg:col-span-3 dark:bg-slate-800/60 dark:text-slate-300">
            <p className="font-bold text-slate-800 dark:text-white">How to Read This Chart</p>
            <p>
              <strong className="text-amber-600 dark:text-amber-400">Amber Area:</strong> Total fuel chemical energy entering cylinders (<span className="font-mono">g/s × 43.2 kJ/g</span>).
            </p>
            <p>
              <strong className="text-blue-600 dark:text-blue-400">Blue Bars:</strong> Useful shaft work delivered to the dynamometer (<span className="font-mono">kW</span>).
            </p>
            <p>
              <strong className="text-emerald-600 dark:text-emerald-400">Green Line:</strong> Thermal Efficiency (<span className="font-mono">%</span>) — peaks near 2400–3200 RPM.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
