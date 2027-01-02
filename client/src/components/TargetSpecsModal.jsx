import React, { useState, useEffect } from 'react';
import { X, Target, CheckCircle2, AlertCircle, Plus } from 'lucide-react';
import { saveTargetSpec } from '../api/client.js';

export default function TargetSpecsModal({ isOpen, onClose, targets, initialCode, onSaved }) {
  const codes = Object.keys(targets || {}).sort();
  const [selectedCode, setSelectedCode] = useState(initialCode || codes[0] || '202');
  const [form, setForm] = useState({
    engineCode: '202',
    label: '',
    powerLowerBand: 107.1,
    powerUpperBand: null,
    declaredMaxPower: null,
    powerBandMinRpm: 6500,
    powerBandMaxRpm: 6700,
    torqueLowerBand: 173.4,
    torqueUpperBand: null,
    declaredMaxTorque: null,
    torqueBandMinRpm: 4400,
    torqueBandMaxRpm: 4600,
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const code = initialCode && initialCode !== 'ALL' ? initialCode : codes[0] || '202';
    setSelectedCode(code);
    const t = targets[code];
    if (t) setForm({ ...t });
  }, [isOpen, initialCode, targets]);

  if (!isOpen) return null;

  const handleSelectCode = (code) => {
    setSelectedCode(code);
    setStatus(null);
    if (code === '__new__') {
      setForm({
        engineCode: '',
        label: '',
        powerLowerBand: 107.1,
        powerUpperBand: null,
        declaredMaxPower: null,
        powerBandMinRpm: 6500,
        powerBandMaxRpm: 6700,
        torqueLowerBand: 173.4,
        torqueUpperBand: null,
        declaredMaxTorque: null,
        torqueBandMinRpm: 4400,
        torqueBandMaxRpm: 4600,
      });
    } else if (targets[code]) {
      setForm({ ...targets[code] });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await saveTargetSpec(form);
      setStatus({ type: 'success', text: `Saved Power & Torque targets for Code ${form.engineCode}` });
      await onSaved();
      setTimeout(() => {
        setStatus(null);
        onClose();
      }, 700);
    } catch (err) {
      setStatus({ type: 'error', text: err.response?.data?.error || err.message });
    } finally {
      setSaving(false);
    }
  };

  const updateField = (k, val) => setForm((f) => ({ ...f, [k]: val }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-blue-50 p-2 text-[#0072CE] dark:bg-blue-950/60 dark:text-blue-400">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Power & Torque Target Lines by Engine Code
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure shipping minimum target lines & RPM windows for each Engine Code
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Code Selector Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {codes.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => handleSelectCode(c)}
              className={`rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition ${
                selectedCode === c
                  ? 'bg-[#0072CE] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Code {c}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectCode('__new__')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selectedCode === '__new__'
                ? 'bg-[#F58220] text-white'
                : 'border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Code
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Engine Code</label>
              <input
                type="text"
                value={form.engineCode}
                onChange={(e) => updateField('engineCode', e.target.value)}
                disabled={selectedCode !== '__new__'}
                placeholder="e.g. 205"
                required
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-semibold text-slate-900 disabled:opacity-70 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300">Variant / Description</label>
              <input
                type="text"
                value={form.label}
                onChange={(e) => updateField('label', e.target.value)}
                placeholder="e.g. TNGA 2.0L-CV"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Max Power Target */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <p className="mb-2 font-bold text-emerald-800 dark:text-emerald-300">
              Max Power Target (kW)
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">Min Target (&gt; kW)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.powerLowerBand}
                  onChange={(e) => updateField('powerLowerBand', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">Max Limit (Optional)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="None"
                  value={form.powerUpperBand ?? ''}
                  onChange={(e) =>
                    updateField('powerUpperBand', e.target.value === '' ? null : Number(e.target.value))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">From RPM</label>
                <input
                  type="number"
                  step="100"
                  value={form.powerBandMinRpm}
                  onChange={(e) => updateField('powerBandMinRpm', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">To RPM</label>
                <input
                  type="number"
                  step="100"
                  value={form.powerBandMaxRpm}
                  onChange={(e) => updateField('powerBandMaxRpm', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
            </div>
          </div>

          {/* Max Torque Target */}
          <div className="rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5 dark:border-violet-900/50 dark:bg-violet-950/20">
            <p className="mb-2 font-bold text-violet-800 dark:text-violet-300">
              Max Torque Target (N·m)
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">Min Target (&gt; Nm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.torqueLowerBand}
                  onChange={(e) => updateField('torqueLowerBand', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">Max Limit (Optional)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="None"
                  value={form.torqueUpperBand ?? ''}
                  onChange={(e) =>
                    updateField('torqueUpperBand', e.target.value === '' ? null : Number(e.target.value))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">From RPM</label>
                <input
                  type="number"
                  step="100"
                  value={form.torqueBandMinRpm}
                  onChange={(e) => updateField('torqueBandMinRpm', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400">To RPM</label>
                <input
                  type="number"
                  step="100"
                  value={form.torqueBandMaxRpm}
                  onChange={(e) => updateField('torqueBandMaxRpm', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
            </div>
          </div>

          {status && (
            <div
              className={`flex items-center gap-2 rounded-xl p-3 ${
                status.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0072CE] px-4 py-2 font-semibold text-white shadow-xs transition hover:brightness-110 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Target Spec'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
