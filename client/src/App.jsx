import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutGrid,
  Activity,
  TrendingUp,
  Table2,
  Cpu,
  Calendar,
  Sliders,
  RotateCcw,
} from 'lucide-react';
import {
  fetchParameters,
  fetchMachines,
  fetchReports,
  fetchTargets,
} from './api/client.js';
import { getReportDateParts } from './utils/chartHelpers.js';
import HeaderBar from './components/HeaderBar.jsx';
import RpmCurvePanel from './components/RpmCurvePanel.jsx';
import WeeklyTrendPanel from './components/WeeklyTrendPanel.jsx';
import AllParametersGrid from './components/AllParametersGrid.jsx';
import ReportsTablePanel from './components/ReportsTablePanel.jsx';
import TargetSpecsModal from './components/TargetSpecsModal.jsx';

const TABS = [
  { id: 'grid', label: 'All Parameters (Power → Atmospheric Press)', icon: LayoutGrid },
  { id: 'curves', label: 'Focus Curve & Energy', icon: Activity },
  { id: 'weekly', label: 'Week-by-Week KPIs', icon: TrendingUp },
  { id: 'table', label: 'Excel Runs & Telemetry', icon: Table2 },
];

export default function App() {
  const [parameters, setParameters] = useState([]);
  const [machines, setMachines] = useState([]);
  const [allReports, setAllReports] = useState([]);
  const [targets, setTargets] = useState({});
  const [targetsModalOpen, setTargetsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [theme, setTheme] = useState(() => localStorage.getItem('tnga_theme') || 'light');

  // Filters
  const [selectedMachine, setSelectedMachine] = useState('101');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedEngineCode, setSelectedEngineCode] = useState('ALL');
  const [selectedEngineNo, setSelectedEngineNo] = useState('ALL');
  const [selectedWeeks, setSelectedWeeks] = useState([]); // empty = All weeks
  const [selectedParamKey, setSelectedParamKey] = useState('power');
  const [activeTab, setActiveTab] = useState('grid');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('tnga_theme', theme);
  }, [theme]);

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [p, m, r, t] = await Promise.all([
        fetchParameters(),
        fetchMachines(),
        fetchReports(),
        fetchTargets(),
      ]);
      setParameters(p);
      setMachines(m.machines || []);
      setAllReports(r.reports || []);
      setTargets(t || {});

      const machineIds = (m.machines || []).map((x) => x.machineId);
      if (machineIds.length && !machineIds.includes(selectedMachine) && selectedMachine !== 'ALL') {
        setSelectedMachine(machineIds[0]);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to connect to backend API');
    } finally {
      setLoading(false);
    }
  }, [selectedMachine]);

  useEffect(() => {
    loadAll();

    const refreshMs = Number(import.meta.env.VITE_DASHBOARD_REFRESH_MS || 60000);
    const timer = setInterval(() => {
      loadAll();
    }, refreshMs);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadAll();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadAll]);

  // Step 1: Machine scope
  const machineScopedReports = useMemo(() => {
    if (selectedMachine === 'ALL') return allReports;
    return allReports.filter((r) => r.machineId === selectedMachine);
  }, [allReports, selectedMachine]);

  // Dropdown options derived from current machine scope
  const availableYears = useMemo(() => {
    const set = new Set();
    machineScopedReports.forEach((r) => set.add(getReportDateParts(r).year));
    return Array.from(set).sort((a, b) => a - b);
  }, [machineScopedReports]);

  const availableMonths = useMemo(() => {
    const map = new Map();
    machineScopedReports.forEach((r) => {
      const { year, monthNum, monthName } = getReportDateParts(r);
      if (selectedYear !== 'ALL' && year !== Number(selectedYear)) return;
      if (!map.has(monthNum)) map.set(monthNum, monthName);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([monthNum, monthName]) => ({ monthNum, monthName }));
  }, [machineScopedReports, selectedYear]);

  const availableEngineCodes = useMemo(() => {
    const set = new Set();
    machineScopedReports.forEach((r) => {
      const code = r.metadata?.engineCode?.trim();
      if (code) set.add(code);
    });
    return Array.from(set).sort();
  }, [machineScopedReports]);

  const availableEngineNos = useMemo(() => {
    const set = new Set();
    machineScopedReports.forEach((r) => {
      const { year, monthNum } = getReportDateParts(r);
      if (selectedYear !== 'ALL' && year !== Number(selectedYear)) return;
      if (selectedMonth !== 'ALL' && monthNum !== Number(selectedMonth)) return;
      if (selectedEngineCode !== 'ALL' && r.metadata?.engineCode !== selectedEngineCode) return;
      const eng = r.metadata?.engineNumber?.trim();
      if (eng) set.add(eng);
    });
    return Array.from(set).sort();
  }, [machineScopedReports, selectedYear, selectedMonth, selectedEngineCode]);

  // Apply Year, Month, Engine Code, Engine No before Week chips
  const preWeekFiltered = useMemo(() => {
    return machineScopedReports.filter((r) => {
      const { year, monthNum } = getReportDateParts(r);
      if (selectedYear !== 'ALL' && year !== Number(selectedYear)) return false;
      if (selectedMonth !== 'ALL' && monthNum !== Number(selectedMonth)) return false;
      if (selectedEngineCode !== 'ALL' && r.metadata?.engineCode !== selectedEngineCode) return false;
      if (selectedEngineNo !== 'ALL' && r.metadata?.engineNumber !== selectedEngineNo) return false;
      return true;
    });
  }, [machineScopedReports, selectedYear, selectedMonth, selectedEngineCode, selectedEngineNo]);

  const availableWeeks = useMemo(() => {
    const map = new Map();
    preWeekFiltered.forEach((r) => {
      const { monthShort, year } = getReportDateParts(r);
      if (!map.has(r.weekNumber)) {
        map.set(r.weekNumber, {
          weekNumber: r.weekNumber,
          weekLabel: r.weekLabel,
          hint: `${monthShort} ${year}`,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.weekNumber - b.weekNumber);
  }, [preWeekFiltered]);

  const filteredReports = useMemo(() => {
    if (!selectedWeeks.length) return preWeekFiltered;
    const weekSet = new Set(selectedWeeks);
    return preWeekFiltered.filter((r) => weekSet.has(r.weekNumber));
  }, [preWeekFiltered, selectedWeeks]);

  const toggleWeek = (weekNum) => {
    setSelectedWeeks((prev) =>
      prev.includes(weekNum) ? prev.filter((w) => w !== weekNum) : [...prev, weekNum]
    );
  };

  const resetAllFilters = () => {
    setSelectedYear('ALL');
    setSelectedMonth('ALL');
    setSelectedEngineCode('ALL');
    setSelectedEngineNo('ALL');
    setSelectedWeeks([]);
  };

  const hasSubFilters =
    selectedYear !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    selectedEngineCode !== 'ALL' ||
    selectedEngineNo !== 'ALL' ||
    selectedWeeks.length > 0;

  const selectedParamMeta = useMemo(
    () => parameters.find((p) => p.key === selectedParamKey) || parameters[0],
    [parameters, selectedParamKey]
  );

  const groupedParams = useMemo(() => {
    const groups = new Map();
    parameters.forEach((p) => {
      if (!groups.has(p.category)) groups.set(p.category, []);
      groups.get(p.category).push(p);
    });
    return Array.from(groups.entries());
  }, [parameters]);

  const isDark = theme === 'dark';
  const selectedMachineLabel =
    selectedMachine === 'ALL' ? 'All Machines' : `Machine ${selectedMachine}`;

  const activeTargetSpec = useMemo(() => {
    const code =
      selectedEngineCode !== 'ALL'
        ? selectedEngineCode
        : filteredReports[0]?.metadata?.engineCode || '202';
    const registered = targets[code];
    if (registered) return registered;
    const fromReport = filteredReports[0]?.specBands;
    if (fromReport) return { engineCode: code, ...fromReport };
    return targets['202'] || {
      engineCode: code,
      powerLowerBand: 107.1,
      powerUpperBand: 132.4,
      declaredMaxPower: 126,
      powerBandMinRpm: 6500,
      powerBandMaxRpm: 6700,
      torqueLowerBand: 173.4,
      torqueUpperBand: 219,
      declaredMaxTorque: 204,
      torqueBandMinRpm: 4400,
      torqueBandMaxRpm: 4600,
    };
  }, [selectedEngineCode, filteredReports, targets]);

  return (
    <div className="min-h-screen bg-[#f3f6fa] text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <HeaderBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
            <strong>Backend Notice:</strong> {error}
          </div>
        )}

        {/* Filter Bar: Machine, Year, Month, Engine Code, Engine No, Week, Parameter */}
        <section className="card-3d rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {/* Row 1: Machine Folder + Year + Month + Engine Code + Engine No */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-[#0072CE]" />
                Machine Folder
              </div>
              <div className="flex flex-wrap gap-1.5">
                {machines.map((m) => (
                  <button
                    key={m.machineId}
                    onClick={() => {
                      setSelectedMachine(m.machineId);
                      resetAllFilters();
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      selectedMachine === m.machineId
                        ? 'bg-[#0072CE] text-white shadow-xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    Machine {m.machineId}{' '}
                    <span className="ml-0.5 opacity-75">({m.reportCount})</span>
                  </button>
                ))}
                <button
                  onClick={() => {
                    setSelectedMachine('ALL');
                    resetAllFilters();
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selectedMachine === 'ALL'
                      ? 'bg-[#0072CE] text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:col-span-8">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Year
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value);
                    setSelectedMonth('ALL');
                    setSelectedEngineNo('ALL');
                    setSelectedWeeks([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Month
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setSelectedEngineNo('ALL');
                    setSelectedWeeks([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Months</option>
                  {availableMonths.map((m) => (
                    <option key={m.monthNum} value={m.monthNum}>
                      {m.monthName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Engine Code
                </label>
                <select
                  value={selectedEngineCode}
                  onChange={(e) => {
                    setSelectedEngineCode(e.target.value);
                    setSelectedEngineNo('ALL');
                    setSelectedWeeks([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Engine Codes</option>
                  {availableEngineCodes.map((code) => (
                    <option key={code} value={code}>
                      Code {code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Engine No
                </label>
                <select
                  value={selectedEngineNo}
                  onChange={(e) => {
                    setSelectedEngineNo(e.target.value);
                    setSelectedWeeks([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Engine Nos</option>
                  {availableEngineNos.map((no) => (
                    <option key={no} value={no}>
                      {no}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Row 2: Week Chips + Deep-Dive Parameter + Reset */}
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 border-t border-slate-100 pt-3.5 md:grid-cols-12 md:items-center dark:border-slate-800">
            <div className="md:col-span-8">
              <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-[#F58220]" />
                <span>Week Selection (Year / Month)</span>
                {hasSubFilters && (
                  <button
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 normal-case hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Reset
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSelectedWeeks([])}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selectedWeeks.length === 0
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-[#0072CE]'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  All Weeks ({availableWeeks.length})
                </button>
                {availableWeeks.map((w) => {
                  const active = selectedWeeks.includes(w.weekNumber);
                  return (
                    <button
                      key={w.weekNumber}
                      onClick={() => toggleWeek(w.weekNumber)}
                      className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#F58220] text-white shadow-xs'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span className="font-mono">{w.weekLabel}</span>{' '}
                      <span className="text-[10px] opacity-75">({w.hint})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Sliders className="h-3.5 w-3.5 text-slate-500" />
                Deep-Dive Parameter
              </div>
              <select
                value={selectedParamKey}
                onChange={(e) => {
                  setSelectedParamKey(e.target.value);
                  setActiveTab('curves');
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {groupedParams.map(([cat, list]) => (
                  <optgroup key={cat} label={cat}>
                    {list.map((p) => (
                      <option key={p.key} value={p.key}>
                        RPM vs {p.label} {p.unit && p.unit !== '#' ? `(${p.unit})` : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* View Navigation */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#0072CE] to-[#0059a8] text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            Scanning mounted folder <span className="font-mono">4.testing report/</span> and loading telemetry...
          </div>
        ) : (
          <>
            {activeTab === 'grid' && (
              <AllParametersGrid
                reports={filteredReports}
                parameters={parameters}
                isDark={isDark}
                selectedMachineLabel={selectedMachineLabel}
                targetSpec={activeTargetSpec}
                onOpenTargets={() => setTargetsModalOpen(true)}
                onSelectParam={(key) => {
                  setSelectedParamKey(key);
                  setActiveTab('curves');
                }}
              />
            )}
            {activeTab === 'curves' && (
              <RpmCurvePanel
                reports={filteredReports}
                paramMeta={selectedParamMeta}
                isDark={isDark}
                targetSpec={activeTargetSpec}
                onOpenTargets={() => setTargetsModalOpen(true)}
              />
            )}
            {activeTab === 'weekly' && (
              <WeeklyTrendPanel reports={filteredReports} isDark={isDark} />
            )}
            {activeTab === 'table' && <ReportsTablePanel reports={filteredReports} />}
          </>
        )}
      </main>

      <TargetSpecsModal
        isOpen={targetsModalOpen}
        onClose={() => setTargetsModalOpen(false)}
        targets={targets}
        initialCode={activeTargetSpec?.engineCode}
        onSaved={loadAll}
      />
    </div>
  );
}
