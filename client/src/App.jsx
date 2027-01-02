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
  Target,
} from 'lucide-react';
import {
  fetchParameters,
  fetchMachines,
  fetchReports,
  fetchTargets,
} from './api/client.js';
import {
  getReportDateParts,
  extractNormalizedCode,
  CONTROL_STANDARDS_BY_CODE,
} from './utils/chartHelpers.js';
import HeaderBar from './components/HeaderBar.jsx';
import RpmCurvePanel from './components/RpmCurvePanel.jsx';
import WeeklyTrendPanel from './components/WeeklyTrendPanel.jsx';
import AllParametersGrid from './components/AllParametersGrid.jsx';
import ReportsTablePanel from './components/ReportsTablePanel.jsx';
import TargetSpecsModal from './components/TargetSpecsModal.jsx';
import MaxTorquePowerPanel from './components/MaxTorquePowerPanel.jsx';
import EngineVariantSelect from './components/EngineVariantSelect.jsx';

const TABS = [
  { id: 'grid', label: 'All Parameters (Power → Atmospheric Press)', icon: LayoutGrid },
  { id: 'control', label: 'Max Torque & Power (Control Chart)', icon: Target },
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
  const [selectedMachine, setSelectedMachine] = useState('');
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedEngineCodes, setSelectedEngineCodes] = useState([]); // empty = All Variants
  const [selectedEngineNo, setSelectedEngineNo] = useState('ALL');
  const [selectedWeeks, setSelectedWeeks] = useState([]); // empty = All weeks (keys: "year-weekNumber")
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
      if (machineIds.length && (!selectedMachine || !machineIds.includes(selectedMachine))) {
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

  // Step 1: Machine scope (always scoped to a specific machine folder)
  const machineScopedReports = useMemo(() => {
    if (!selectedMachine) return [];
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

  const variantHints = useMemo(() => {
    const hints = {};
    availableEngineCodes.forEach((code) => {
      const norm = extractNormalizedCode(code);
      const t = targets[code] || targets[norm];
      const std = CONTROL_STANDARDS_BY_CODE[norm];
      if (t?.engineSpec) hints[code] = t.engineSpec;
      else if (std?.engineSpec) hints[code] = std.engineSpec;
    });
    return hints;
  }, [availableEngineCodes, targets]);

  const availableEngineNos = useMemo(() => {
    const set = new Set();
    machineScopedReports.forEach((r) => {
      const { year, monthNum } = getReportDateParts(r);
      if (selectedYear !== 'ALL' && year !== Number(selectedYear)) return;
      if (selectedMonth !== 'ALL' && monthNum !== Number(selectedMonth)) return;
      if (
        selectedEngineCodes.length > 0 &&
        !selectedEngineCodes.includes(r.metadata?.engineCode?.trim())
      ) {
        return;
      }
      const eng = r.metadata?.engineNumber?.trim();
      if (eng) set.add(eng);
    });
    return Array.from(set).sort();
  }, [machineScopedReports, selectedYear, selectedMonth, selectedEngineCodes]);

  // Apply Year, Month, Engine Variant(s), Engine No before Week chips
  const preWeekFiltered = useMemo(() => {
    return machineScopedReports.filter((r) => {
      const { year, monthNum } = getReportDateParts(r);
      if (selectedYear !== 'ALL' && year !== Number(selectedYear)) return false;
      if (selectedMonth !== 'ALL' && monthNum !== Number(selectedMonth)) return false;
      if (
        selectedEngineCodes.length > 0 &&
        !selectedEngineCodes.includes(r.metadata?.engineCode?.trim())
      ) {
        return false;
      }
      if (selectedEngineNo !== 'ALL' && r.metadata?.engineNumber !== selectedEngineNo) return false;
      return true;
    });
  }, [machineScopedReports, selectedYear, selectedMonth, selectedEngineCodes, selectedEngineNo]);

  const availableWeeks = useMemo(() => {
    const map = new Map();
    preWeekFiltered.forEach((r) => {
      const { monthShort, year } = getReportDateParts(r);
      const weekKey = `${year}-${r.weekNumber}`;
      if (!map.has(weekKey)) {
        map.set(weekKey, {
          weekKey,
          year,
          weekNumber: r.weekNumber,
          weekLabel: r.weekLabel,
          hint: `${monthShort} ${year}`,
        });
      }
    });
    return Array.from(map.values()).sort(
      (a, b) => a.year - b.year || a.weekNumber - b.weekNumber
    );
  }, [preWeekFiltered]);

  const filteredReports = useMemo(() => {
    if (!selectedWeeks.length) return preWeekFiltered;
    const weekSet = new Set(selectedWeeks);
    return preWeekFiltered.filter((r) => {
      const { year } = getReportDateParts(r);
      return weekSet.has(`${year}-${r.weekNumber}`);
    });
  }, [preWeekFiltered, selectedWeeks]);

  const toggleWeek = (weekKey) => {
    setSelectedWeeks((prev) =>
      prev.includes(weekKey) ? prev.filter((w) => w !== weekKey) : [...prev, weekKey]
    );
  };

  const resetAllFilters = () => {
    setSelectedYear('ALL');
    setSelectedMonth('ALL');
    setSelectedEngineCodes([]);
    setSelectedEngineNo('ALL');
    setSelectedWeeks([]);
  };

  const hasSubFilters =
    selectedYear !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    selectedEngineCodes.length > 0 ||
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
  const selectedMachineLabel = selectedMachine ? `Machine ${selectedMachine}` : 'Machine';

  const activeTargetSpec = useMemo(() => {
    const rawCode =
      selectedEngineCodes.length === 1
        ? selectedEngineCodes[0]
        : filteredReports[0]?.metadata?.engineCode || selectedMachine || '202';
    const normCode = extractNormalizedCode(rawCode);
    const registered = targets[rawCode] || targets[normCode];
    if (registered) return registered;
    const std = CONTROL_STANDARDS_BY_CODE[normCode];
    if (std) {
      return {
        engineCode: std.engineCode,
        label: std.variant,
        powerLowerBand: std.powerMin,
        powerUpperBand: std.powerMax,
        powerBandMinRpm: std.powerMinRpm,
        powerBandMaxRpm: std.powerMaxRpm,
        torqueLowerBand: std.torqueMin,
        torqueUpperBand: std.torqueMax,
        torqueBandMinRpm: std.torqueMinRpm,
        torqueBandMaxRpm: std.torqueMaxRpm,
      };
    }
    const fromReport = filteredReports[0]?.specBands;
    if (fromReport) return { engineCode: normCode || rawCode, ...fromReport };
    return targets['202'] || {
      engineCode: '202',
      powerLowerBand: 107.1,
      powerUpperBand: null,
      powerBandMinRpm: 6500,
      powerBandMaxRpm: 6700,
      torqueLowerBand: 173.4,
      torqueUpperBand: null,
      torqueBandMinRpm: 4400,
      torqueBandMaxRpm: 4600,
    };
  }, [selectedEngineCodes, filteredReports, selectedMachine, targets]);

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
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-[#0072CE]" />
                Machine Folder
              </label>
              <select
                value={selectedMachine}
                onChange={(e) => {
                  setSelectedMachine(e.target.value);
                  resetAllFilters();
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {machines.length === 0 ? (
                  <option value="">No machines loaded</option>
                ) : (
                  machines.map((m) => (
                    <option key={m.machineId} value={m.machineId}>
                      {m.machineId} ({m.reportCount})
                    </option>
                  ))
                )}
              </select>
            </div>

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
                Engine Variant
              </label>
              <EngineVariantSelect
                options={availableEngineCodes}
                selected={selectedEngineCodes}
                variantHints={variantHints}
                onChange={(next) => {
                  setSelectedEngineCodes(next);
                  setSelectedEngineNo('ALL');
                  setSelectedWeeks([]);
                }}
              />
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
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1">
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
                  const active = selectedWeeks.includes(w.weekKey);
                  return (
                    <button
                      key={w.weekKey}
                      onClick={() => toggleWeek(w.weekKey)}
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
            {activeTab === 'control' && (
              <MaxTorquePowerPanel
                reports={filteredReports}
                selectedMachine={selectedMachine}
                selectedEngineCodes={selectedEngineCodes}
                isDark={isDark}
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
