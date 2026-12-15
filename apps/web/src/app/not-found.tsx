import React from 'react';
import Link from 'next/link';
import { BookOpen, Building2, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6 lg:px-8">
      <span className="rounded-full bg-blue-50 px-3.5 py-1 text-xs font-bold tabular-nums text-blue-700 dark:bg-slate-800 dark:text-blue-300">
        404 — Page Not Found
      </span>
      <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">
        The college, course, or university URL may have moved or been updated. Explore Nepal&apos;s accredited higher education catalog below.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-600"
        >
          <Home className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          href="/programs"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <BookOpen className="h-4 w-4 text-blue-600" />
          Courses
        </Link>
        <Link
          href="/colleges"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Building2 className="h-4 w-4 text-blue-600" />
          Colleges
        </Link>
      </div>
    </div>
  );
}
