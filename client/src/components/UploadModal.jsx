import React, { useState } from 'react';
import { X, UploadCloud, CheckCircle2, AlertCircle } from 'lucide-react';
import { uploadReportFile } from '../api/client.js';

export default function UploadModal({ isOpen, onClose, existingMachines, onUploaded }) {
  const [machineId, setMachineId] = useState(existingMachines[0] || '101');
  const [customMachine, setCustomMachine] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(null);

  if (!isOpen) return null;

  const targetMachine = machineId === '__custom__' ? customMachine.trim() : machineId;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !targetMachine) return;
    setUploading(true);
    setStatus(null);
    try {
      await uploadReportFile(targetMachine, file);
      setStatus({ type: 'success', text: `Saved to 4.testing report/${targetMachine}/${file.name} and synced!` });
      setFile(null);
      await onUploaded();
      setTimeout(() => {
        onClose();
        setStatus(null);
      }, 900);
    } catch (err) {
      setStatus({ type: 'error', text: err.response?.data?.error || err.message });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Upload Weekly Test Report</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saves directly into <span className="font-mono">4.testing report/&lt;machine&gt;/</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Machine Folder</label>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {existingMachines.map((m) => (
                <option key={m} value={m}>
                  Machine {m} (4.testing report/{m})
                </option>
              ))}
              <option value="__custom__">+ Create New Machine Folder</option>
            </select>
          </div>

          {machineId === '__custom__' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">New Machine ID</label>
              <input
                type="text"
                placeholder="e.g. 104"
                value={customMachine}
                onChange={(e) => setCustomMachine(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Excel / CSV Report (.xlsx, .xls, .csv)
            </label>
            <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/40">
              <UploadCloud className="h-8 w-8 text-blue-600 dark:text-blue-400" />
              <span className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {file ? file.name : 'Click to select weekly Excel file'}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-400">
                Supports TNGA LOC / Full Load Performance Report format
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          {status && (
            <div
              className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
                status.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || !targetMachine || uploading}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
            >
              {uploading ? 'Uploading & Parsing...' : 'Upload & Sync'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
