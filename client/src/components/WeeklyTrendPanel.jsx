import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, HelpCircle } from 'lucide-react';
import { buildWeeklyTrendData } from '../utils/chartHelpers.js';

export default function WeeklyTrendPanel({ reports, isDark }) {
  const trendData = useMemo(() => buildWeeklyTrendData(reports), [reports]);

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    borderRadius: '12px',
    fontSize: '12px',
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
  };

  if (!trendData.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No weekly records available for trend analysis.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
        <div className="flex items-start gap-2.5">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="font-bold">Understanding Week-by-Week KPI Trends</p>
            <p className="mt-0.5 leading-relaxed opacity-90">
              Each point summarizes one weekly Excel file from <span className="font-mono">4.testing report/</span>. Tracking peak power, torque, efficiency, and max exhaust temp week over week immediately flags calibration changes or thermal drift.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Weekly Peak Corrected Power & Torque
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Power target: 126 kW • Torque target: 204 N·m
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickFill }} interval={0} angle={-18} textAnchor="end" height={46} />
                <YAxis yAxisId="p" domain={[115, 135]} tick={{ fontSize: 11, fill: '#2563eb' }} />
                <YAxis yAxisId="t" orientation="right" domain={[195, 222]} tick={{ fontSize: 11, fill: '#8b5cf6' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine yAxisId="p" y={126} stroke="#2563eb" strokeDasharray="4 4" />
                <Line yAxisId="p" type="monotone" dataKey="peakCorrectedPower" name="Peak Corrected Power (kW)" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line yAxisId="t" type="monotone" dataKey="peakCorrectedTorque" name="Peak Corrected Torque (N·m)" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Weekly Fuel Efficiency (Min BSFC & Thermal Efficiency)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lower BSFC (g/kW·h) & higher Thermal Efficiency (%) mean cleaner combustion
            </p>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 16, left: 4, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: tickFill }} interval={0} angle={-18} textAnchor="end" height={46} />
                <YAxis yAxisId="bsfc" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#ef4444' }} />
                <YAxis yAxisId="eff" orientation="right" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#10b981' }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line yAxisId="bsfc" type="monotone" dataKey="minBsfc" name="Best BSFC (g/kW·h)" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line yAxisId="eff" type="monotone" dataKey="maxThermalEfficiency" name="Max Thermal Efficiency (%)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Weekly Peak Exhaust Gas Temperature & Back Pressure
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Spikes above 880 °C require AFR or timing review
            </p>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 10, right: 20, left: 4, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickFill }} />
                <YAxis yAxisId="egt" domain={[780, 920]} tick={{ fontSize: 11, fill: '#f43f5e' }} />
                <YAxis yAxisId="bp" orientation="right" domain={[0, 70]} tick={{ fontSize: 11, fill: tickFill }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine yAxisId="egt" y={890} stroke="#dc2626" strokeDasharray="4 4" label={{ value: '890 °C Limit', fontSize: 10, fill: '#ef4444' }} />
                <Bar yAxisId="egt" dataKey="maxExGasTemp" name="Max Exhaust Gas Temp (°C)" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={26} />
                <Bar yAxisId="bp" dataKey="maxBackPress" name="Max Back Pressure (kPa)" fill="#64748b" radius={[6, 6, 0, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
