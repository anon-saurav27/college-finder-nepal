'use client';

import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Layers } from 'lucide-react';
import { SyllabusTerm } from '@/lib/api-data';

export function SyllabusViewer({
  structureType,
  durationUnits,
  totalCreditHours,
  syllabus,
}: {
  structureType: 'YEARLY' | 'SEMESTER';
  durationUnits: number;
  totalCreditHours: number;
  syllabus: SyllabusTerm[];
}) {
  const [activeTermNumber, setActiveTermNumber] = useState<number>(
    syllabus[0]?.termNumber || 1,
  );

  const activeTerm =
    syllabus.find((t) => t.termNumber === activeTermNumber) || syllabus[0];

  return (
    <section
      aria-label="Program Syllabus Breakdown"
      className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Official University Curriculum &amp; Syllabus
            </h3>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Structure:{' '}
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              {structureType === 'YEARLY'
                ? `Yearly System (${durationUnits} Years)`
                : `Semester System (${durationUnits} Semesters / 6 months each)`}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 dark:bg-slate-800 dark:text-blue-300">
          <Layers className="h-4 w-4 text-blue-600" />
          <span>Total Program Credits: {totalCreditHours} Cr. Hrs</span>
        </div>
      </div>

      {/* Term Tabs */}
      {syllabus.length > 0 ? (
        <>
          <div
            role="tablist"
            aria-label="Syllabus Terms"
            className="mt-4 flex flex-wrap gap-2"
          >
            {syllabus.map((term) => {
              const isSelected = term.termNumber === activeTerm?.termNumber;
              return (
                <button
                  key={term.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setActiveTermNumber(term.termNumber)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-blue-100 bg-blue-50/60 text-slate-700 hover:bg-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {term.title} ({term.termCreditHours} Cr)
                </button>
              );
            })}
          </div>

          {activeTerm && (
            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                <span className="tabular-nums">
                  {activeTerm.title} — {activeTerm.subjects.length} Subjects
                </span>
                <span className="tabular-nums text-blue-700 dark:text-blue-400">
                  Term Total: {activeTerm.termCreditHours} Credit Hours
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Subject Name</th>
                      <th className="px-4 py-3">Type / Elective Group</th>
                      <th className="px-4 py-3">Marks (Th / Pr)</th>
                      <th className="px-4 py-3 text-right">Credit Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeTerm.subjects.map((sub) => (
                      <tr
                        key={sub.id}
                        className="hover:bg-blue-50/30 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {sub.code}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {sub.name}
                        </td>
                        <td className="px-4 py-3">
                          {sub.isElective ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                              Elective {sub.electiveGroup ? `(${sub.electiveGroup})` : ''}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                              <CheckCircle2 className="h-3 w-3" /> Core
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {sub.theoryMarks ?? 100}
                          {sub.practicalMarks ? ` / ${sub.practicalMarks}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {sub.creditHours} Cr
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="mt-4 text-sm text-slate-500">
          Detailed term-wise subjects are being updated by the university.
        </p>
      )}
    </section>
  );
}

