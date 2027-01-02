import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Multi-select checkbox dropdown for Engine Variants (e.g. 319, 328, 103, 201, 202...).
 * Empty selection array means "All Variants".
 */
export default function EngineVariantSelect({
  options = [],
  selected = [],
  onChange,
  variantHints = {},
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const toggleCode = (code) => {
    if (selected.includes(code)) {
      onChange(selected.filter((c) => c !== code));
    } else {
      onChange([...selected, code]);
    }
  };

  let buttonText = `All Variants (${options.length})`;
  if (selected.length === 1) {
    const c = selected[0];
    buttonText = variantHints[c] ? `${c} • ${variantHints[c]}` : c;
  } else if (selected.length > 1) {
    buttonText = `${selected.length} selected (${selected.join(', ')})`;
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-xs font-semibold text-slate-800 transition focus:border-[#0072CE] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      >
        <span className="truncate">{buttonText}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-800/70">
            <button
              type="button"
              onClick={() => onChange([...options])}
              className="font-semibold text-[#0072CE] hover:underline dark:text-blue-400"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Clear (All)
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {options.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-slate-400">No variants available</p>
            ) : (
              options.map((code) => {
                const checked = selected.includes(code);
                const hint = variantHints[code];
                return (
                  <button
                    key={code}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggleCode(code)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      checked
                        ? 'bg-blue-50 font-semibold text-[#0072CE] dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono">{code}</span>
                      {hint && (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          {hint}
                        </span>
                      )}
                    </span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                        checked
                          ? 'border-[#0072CE] bg-[#0072CE] text-white'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
