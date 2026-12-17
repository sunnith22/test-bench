import React, { useState, useMemo } from 'react';
import { Search, Download, Eye, X, FileSpreadsheet } from 'lucide-react';
import { downloadReportCsv, getReportDateParts } from '../utils/chartHelpers.js';

export default function ReportsTablePanel({ reports }) {
  const [query, setQuery] = useState('');
  const [inspectReport, setInspectReport] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) => {
      const { year, monthName } = getReportDateParts(r);
      const hay = [
        r.machineId,
        r.weekLabel,
        year,
        monthName,
        r.fileName,
        r.metadata?.engineCode,
        r.metadata?.engineNumber,
        r.metadata?.testingPurpose,
        r.metadata?.remarks,
        r.metadata?.testedBy,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [reports, query]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Ingested Weekly Excel Reports
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Parsed directly from <span className="font-mono">4.testing report/&lt;machine&gt;/</span>
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search machine, year, month, week, engine code/no..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4">Machine</th>
                <th className="py-2.5 pr-4">Year / Month</th>
                <th className="py-2.5 pr-4">Week</th>
                <th className="py-2.5 pr-4">Engine Code</th>
                <th className="py-2.5 pr-4">Engine No</th>
                <th className="py-2.5 pr-4">Purpose / Remarks</th>
                <th className="py-2.5 pr-4 text-right">Corrected power</th>
                <th className="py-2.5 pr-4 text-right">Corrected Torque</th>
                <th className="py-2.5 pr-4 text-right">Ex-gas Temp</th>
                <th className="py-2.5 pr-4 text-center">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((r) => {
                const { year, monthShort } = getReportDateParts(r);
                return (
                  <tr key={r._id || r.filePath} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                      Machine {r.machineId}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 tabular-nums dark:text-slate-300">
                      {monthShort} {year}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {r.weekLabel}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-300">
                      {r.metadata?.engineCode || '--'}
                    </td>
                    <td className="py-3 pr-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {r.metadata?.engineNumber || '--'}
                    </td>
                    <td className="max-w-xs py-3 pr-4">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {r.metadata?.testingPurpose}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {r.metadata?.remarks || r.fileName}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-[#0072CE] tabular-nums dark:text-blue-400">
                      {r.summary?.peakCorrectedPower ?? '--'} kW
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-violet-700 tabular-nums dark:text-violet-400">
                      {r.summary?.peakCorrectedTorque ?? '--'} N·m
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                      {r.summary?.maxExGasTemp ?? '--'} °C
                    </td>
                    <td className="py-3 pr-4 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          r.summary?.specStatus === 'FAIL'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : r.summary?.specStatus === 'WARNING'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {r.summary?.specStatus || 'PASS'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setInspectReport(r)}
                          title="Inspect Raw Excel Telemetry"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0072CE] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => downloadReportCsv(r)}
                          title="Export CSV"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {inspectReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-2 text-[#0072CE] dark:bg-blue-950/60 dark:text-blue-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Machine {inspectReport.machineId} • {inspectReport.weekLabel} — Code{' '}
                    {inspectReport.metadata?.engineCode} • {inspectReport.metadata?.engineNumber}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {inspectReport.fileName} • Tested by {inspectReport.metadata?.testedBy || 'N/A'} on{' '}
                    {inspectReport.metadata?.testingDate}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadReportCsv(inspectReport)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  onClick={() => setInspectReport(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-slate-100 bg-slate-50 px-6 py-3 text-xs sm:grid-cols-5 dark:border-slate-800 dark:bg-slate-800/60">
              <div>
                <span className="text-slate-400">Bench / Cell</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{inspectReport.metadata?.testBench}</p>
              </div>
              <div>
                <span className="text-slate-400">Engine Code</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{inspectReport.metadata?.engineCode || 'NA'}</p>
              </div>
              <div>
                <span className="text-slate-400">Engine No</span>
                <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {inspectReport.metadata?.engineNumber || 'NA'}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Fuel / Oil</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {inspectReport.metadata?.fuelType} / {inspectReport.metadata?.oilType}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Remarks</span>
                <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                  {inspectReport.metadata?.remarks || 'NIL'}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-auto px-6 py-4">
              <table className="w-full text-right font-mono text-[11px]">
                <thead className="sticky top-0 bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3 text-left">RPM</th>
                    <th className="py-2 pr-3">Power</th>
                    <th className="py-2 pr-3">Corrected power</th>
                    <th className="py-2 pr-3">Dyno Torque</th>
                    <th className="py-2 pr-3">Corrected Torque</th>
                    <th className="py-2 pr-3">Fuel ratio</th>
                    <th className="py-2 pr-3">Fuel (g/s)</th>
                    <th className="py-2 pr-3">AFR</th>
                    <th className="py-2 pr-3">Ex-gas Temp</th>
                    <th className="py-2 pr-3">Water out</th>
                    <th className="py-2 pr-3">Oil Press</th>
                    <th className="py-2">Atm Press</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(inspectReport.points || []).map((p) => (
                    <tr key={p.rpm} className="hover:bg-blue-50/40 dark:hover:bg-blue-950/30">
                      <td className="py-1.5 pr-3 text-left font-bold text-slate-900 dark:text-white">{p.rpm}</td>
                      <td className="py-1.5 pr-3">{p.power}</td>
                      <td className="py-1.5 pr-3 font-semibold text-[#0072CE] dark:text-blue-400">{p.correctedPower}</td>
                      <td className="py-1.5 pr-3">{p.torque}</td>
                      <td className="py-1.5 pr-3 font-semibold text-violet-700 dark:text-violet-400">{p.correctedTorque}</td>
                      <td className="py-1.5 pr-3">{p.bsfc}</td>
                      <td className="py-1.5 pr-3">{p.fuelRate}</td>
                      <td className="py-1.5 pr-3">{p.afr}</td>
                      <td className="py-1.5 pr-3 text-rose-700 dark:text-rose-400">{p.exGasTemp}</td>
                      <td className="py-1.5 pr-3">{p.waterTempOut}</td>
                      <td className="py-1.5 pr-3">{p.oilPress}</td>
                      <td className="py-1.5">{p.atmPress}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
