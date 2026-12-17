import React from 'react';
import { Sun, Moon } from 'lucide-react';

export default function HeaderBar({ theme, onToggleTheme }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl transition-colors dark:border-slate-800 dark:bg-slate-900/90">
      {/* Animated TIEI Brand Top Strip */}
      <div className="animate-gradient-flow h-1.5 w-full bg-gradient-to-r from-[#0072CE] via-[#38bdf8] to-[#F58220]" />

      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5">
        <div className="animate-fade-up flex items-center gap-5">
          {/* Prominent TIEI India Company Logo */}
          <div className="card-3d flex h-16 items-center rounded-2xl border border-slate-200/90 bg-white px-5 py-2.5 shadow-sm dark:border-slate-700">
            <img
              src="/tiei-logo.png"
              alt="TIEI India"
              className="h-11 w-auto max-w-[210px] object-contain"
            />
          </div>

          <div className="hidden h-11 w-px bg-slate-200 sm:block dark:bg-slate-800" />

          {/* Big Animated Header Title */}
          <div className="flex items-center gap-3.5">
            <div>
              <h1 className="animate-gradient-flow bg-gradient-to-r from-slate-900 via-[#0072CE] to-slate-900 bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl dark:from-white dark:via-sky-400 dark:to-white">
                TNGA Engine Test Bench
              </h1>
              <div className="animate-gradient-flow mt-1 h-1 w-28 rounded-full bg-gradient-to-r from-[#0072CE] via-[#38bdf8] to-[#F58220]" />
            </div>

            {/* Subtle Animated Dyno Rev Wave */}
            <div
              aria-hidden="true"
              className="hidden h-7 items-end gap-1 rounded-xl border border-slate-200/80 bg-slate-50/90 px-2.5 py-1.5 sm:flex dark:border-slate-800 dark:bg-slate-800/70"
            >
              <span className="rev-bar h-full w-1 rounded-full bg-[#0072CE]" style={{ animationDelay: '0ms' }} />
              <span className="rev-bar h-full w-1 rounded-full bg-sky-400" style={{ animationDelay: '220ms' }} />
              <span className="rev-bar h-full w-1 rounded-full bg-[#0072CE]" style={{ animationDelay: '440ms' }} />
              <span className="rev-bar h-full w-1 rounded-full bg-[#F58220]" style={{ animationDelay: '160ms' }} />
              <span className="rev-bar h-full w-1 rounded-full bg-amber-400" style={{ animationDelay: '360ms' }} />
            </div>
          </div>
        </div>

        {/* Clean Theme Toggle */}
        <button
          onClick={onToggleTheme}
          title={
            theme === 'light'
              ? 'Daylight Light (Recommended). Click for Control Room Dark.'
              : 'Control Room Dark. Click for Daylight Light.'
          }
          className="card-3d inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {theme === 'light' ? (
            <>
              <Sun className="h-4 w-4 text-[#F58220]" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-sky-400" />
              <span>Dark</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
