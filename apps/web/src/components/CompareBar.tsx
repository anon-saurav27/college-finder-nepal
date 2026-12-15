'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GitCompare, X } from 'lucide-react';
import { useApp } from './AppProvider';

export function CompareBar() {
  const pathname = usePathname();
  const { compareIds, clearCompare } = useApp();

  if (compareIds.length === 0 || pathname === '/compare') {
    return null;
  }

  return (
    <div className="fixed inset-x-2 bottom-3 z-40 mx-auto w-fit max-w-full md:bottom-6">
      <div className="flex flex-wrap items-center gap-3 rounded-full border border-slate-200/90 bg-slate-900/95 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/95">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <GitCompare className="h-3.5 w-3.5 text-blue-400" />
          <span className="tabular-nums">{compareIds.length}</span>
          <span>selected</span>
        </span>
        <Link
          href="/compare"
          className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-blue-500"
        >
          Compare
        </Link>
        <button
          type="button"
          onClick={clearCompare}
          aria-label="Clear comparison list"
          className="rounded-full p-1 text-slate-300 transition hover:bg-slate-700 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
