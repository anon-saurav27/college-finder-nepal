import React from 'react';

export default function GlobalLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="space-y-3 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="h-4 w-36 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        <div className="h-9 w-80 max-w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-36 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="mt-4 h-5 w-3/4 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="mt-2 h-4 w-1/2 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
