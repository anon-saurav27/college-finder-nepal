'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, Compass, ExternalLink, GraduationCap, Search } from 'lucide-react';
import { API_BASE_URL, formatNpr } from '@/lib/api-data';
import { PaginationBar } from '@/components/PaginationBar';

export default function EntranceExamsPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [examStatus, setExamStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [examSearch, setExamSearch] = useState('');
  const [examStream, setExamStream] = useState('');
  const [examPage, setExamPage] = useState(1);
  const [examLimit, setExamLimit] = useState(4);

  useEffect(() => {
    fetch(`${API_BASE_URL}/hub/exams`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then((data) => {
        setExams(data);
        setExamStatus('ready');
      })
      .catch(() => setExamStatus('error'));

  }, []);

  const filteredExams = useMemo(() => {
    const needle = examSearch.trim().toLowerCase();
    return exams.filter((exam) => {
      if (
        examStream &&
        !(exam.applicableStreams || []).some(
          (s: string) => s.toLowerCase() === examStream.toLowerCase(),
        )
      ) {
        return false;
      }
      if (needle) {
        const hay = `${exam.name || ''} ${exam.shortCode || ''} ${exam.conductingBody || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [exams, examSearch, examStream]);

  const examTotalPages = Math.max(1, Math.ceil(filteredExams.length / examLimit));
  const safeExamPage = Math.min(examPage, examTotalPages);
  const pagedExams = filteredExams.slice(
    (safeExamPage - 1) * examLimit,
    safeExamPage * examLimit,
  );

  const scrollToEl = (id: string) => {
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <section id="entrance-exams" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-blue-700 dark:text-blue-400" />
            <h1 className="font-serif text-2xl font-semibold text-slate-900 dark:text-white">
              University Entrance Exam Announcements ({filteredExams.length})
            </h1>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={examSearch}
                onChange={(e) => {
                  setExamSearch(e.target.value);
                  setExamPage(1);
                }}
                placeholder="Search by exam or university"
                aria-label="Filter entrance exams"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <select
              value={examStream}
              onChange={(e) => {
                setExamStream(e.target.value);
                setExamPage(1);
              }}
              aria-label="Filter entrance exams by stream"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Streams</option>
              <option value="Science">Science</option>
              <option value="Management">Management</option>
              <option value="Humanities">Humanities</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {!pagedExams.length && <p role="status">{examStatus === 'error' ? 'Could not load university exam announcements.' :
            examStatus === 'loading' ? 'Loading exams?' : exams.length ? 'No exams match these filters.' : 'No university has published an entrance exam yet.'}</p>}
          {pagedExams.map((exam) => (
            <article
              key={exam.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                    {exam.shortCode}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Calendar className="h-3.5 w-3.5" />
                    Exam {String(exam.examDate).slice(0, 10)}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                  {exam.name}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Conducted by {exam.conductingBody}
                  {exam.sampleSchedule && <strong className="block">Sample schedule ? Confirm dates with the university</strong>}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/60">
                  <div>
                    <div className="text-slate-500">Form Deadline</div>
                    <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {String(exam.formDeadline).slice(0, 10)} ({exam.daysUntilDeadline}d left)
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Exam Fee</div>
                    <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatNpr(exam.examFeeNpr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Min +2 GPA</div>
                    <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {Number(exam.minGpa).toFixed(1)} GPA
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Eligible Streams</div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {(exam.applicableStreams || []).join(', ')}
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong>Announcement:</strong> {exam.syllabusSummary}
                </p>
                {exam.cutoffNotes && <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{exam.cutoffNotes}</p>}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <Link
                  href={`/search?q=${encodeURIComponent(exam.shortCode.split(' ')[0])}`}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-300"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  Find Accepting Colleges
                </Link>
                {exam.officialUrl && (
                  <a
                    href={exam.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Official Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>

        <PaginationBar
          page={safeExamPage}
          totalPages={examTotalPages}
          total={filteredExams.length}
          limit={examLimit}
          pageSizeOptions={[4, 6, 12]}
          onPageChange={(next) => {
            setExamPage(next);
            scrollToEl('entrance-exams');
          }}
          onLimitChange={(nextLim) => {
            setExamLimit(nextLim);
            setExamPage(1);
            scrollToEl('entrance-exams');
          }}
        />
      </section>
    </div>
  );
}
