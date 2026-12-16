'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, GitCompare, X } from 'lucide-react';
import { useApp } from './AppProvider';
import { useCollegeLibrary } from './CollegeLibrary';

export function CompareBar() {
  const pathname = usePathname();
  const { compareIds, clearCompare } = useApp();
  const { selected, clearSelected } = useCollegeLibrary();

  const showCourses = compareIds.length > 0 && pathname !== '/compare';
  const showColleges = selected.length > 0 && pathname !== '/compare/colleges';

  if (!showCourses && !showColleges) {
    return null;
  }

  return (
    <div className="fixed inset-x-2 bottom-3 z-40 mx-auto w-fit max-w-full md:bottom-6 print:hidden">
      <div className="flex flex-wrap items-center gap-2 rounded-full border border-slate-200/90 bg-slate-900/95 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/95">
        {showCourses && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <GitCompare className="h-3.5 w-3.5 text-blue-400" />
              <span className="tabular-nums">{compareIds.length}/3</span>
              <span>courses</span>
            </span>
            <Link
              href="/compare"
              className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-blue-500"
            >
              Compare Courses
            </Link>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="Clear course comparison list"
              className="rounded-full p-1 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showCourses && showColleges && (
          <span className="hidden h-4 w-px bg-slate-700 sm:inline-block" aria-hidden="true" />
        )}

        {showColleges && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Building2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="tabular-nums">{selected.length}/4</span>
              <span>colleges</span>
            </span>
            <Link
              href="/compare/colleges"
              className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              Compare Colleges
            </Link>
            <button
              type="button"
              onClick={clearSelected}
              aria-label="Clear college comparison list"
              className="rounded-full p-1 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
