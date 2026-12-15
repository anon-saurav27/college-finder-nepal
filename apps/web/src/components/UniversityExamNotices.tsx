'use client';

import { FormEvent, useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api-data';

type Exam = { id: string; name: string; examDate: string };
export function UniversityExamNotices({ token, universityId }: { token: string; universityId: string }) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/hub/exams?universityId=${encodeURIComponent(universityId)}`, { cache: 'no-store', signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(rows => { if (!controller.signal.aborted) setExams(rows); })
      .catch(() => { if (!controller.signal.aborted) setFeedback('Could not load published exams.'); });
    return () => controller.abort();
  }, [universityId, revision]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setFeedback('');
    try {
      const res = await fetch(`${API_BASE_URL}/hub/exams`, { method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, examFeeNpr: Number(values.examFeeNpr), minGpa: Number(values.minGpa),
          applicableStreams: String(values.applicableStreams).split(',').map(s => s.trim()).filter(Boolean),
          officialUrl: values.officialUrl || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.errors?.[0]?.message || data.message || 'Could not publish the exam.');
      form.reset();
      setRevision(value => value + 1);
      setFeedback('Exam announcement published.');
    } catch (err) { setFeedback(err instanceof Error ? err.message : 'Could not reach the server.'); }
    finally { setBusy(false); }
  }

  return <section className="panel space-y-5">
    <h2 className="text-xl font-bold">Publish an entrance exam announcement</h2>
    <form onSubmit={publish} className="grid gap-4 sm:grid-cols-2">
      {[
        ['name','Exam name','text'], ['shortCode','Exam abbreviation','text'],
        ['formOpenDate','Registration opens','date'], ['formDeadline','Registration deadline','date'],
        ['examDate','Exam date','date'], ['examFeeNpr','Exam fee (NPR)','number'],
        ['minGpa','Minimum GPA (0–4)','number'], ['applicableStreams','Eligible streams (comma-separated)','text'],
        ['officialUrl','Official information link (optional)','url'],
      ].map(([name,label,type]) => <label key={name} className="grid gap-1 text-sm font-medium">{label}
        <input name={name} type={type} required={name !== 'officialUrl'} min={type === 'number' ? 0 : undefined}
          step={name === 'minGpa' ? '0.01' : undefined} max={name === 'minGpa' ? 4 : undefined}
          className="rounded-lg border bg-transparent p-2" /></label>)}
      <label className="grid gap-1 text-sm font-medium sm:col-span-2">Exam announcement
        <textarea name="syllabusSummary" required minLength={5} maxLength={4000} className="rounded-lg border bg-transparent p-2" />
      </label>
      <button type="submit" disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">{busy ? 'Publishing…' : 'Publish exam announcement'}</button>
    </form>
    {feedback && <p role="status">{feedback}</p>}
    <h3 className="font-bold">Your published exams</h3>
    {exams.length ? <ul>{exams.map(exam => <li key={exam.id} className="border-t py-2">{exam.name} · {exam.examDate.slice(0,10)}</li>)}</ul> : <p>No published exams.</p>}
  </section>;
}
