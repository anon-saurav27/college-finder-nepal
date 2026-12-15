'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Star,
  MessageSquare,
  Send,
  HelpCircle,
  UserCheck,
} from 'lucide-react';
import { API_BASE_URL, OfferingItem } from '@/lib/api-data';
import { useApp } from './AppProvider';

type EngagementTab = 'reviews' | 'qa' | 'chat';

export function CollegeEngagementHub({
  collegeId,
  collegeName,
  offerings,
}: {
  collegeId: string;
  collegeName: string;
  offerings: OfferingItem[];
}) {
  const { session } = useApp();
  const [tab, setTab] = useState<EngagementTab>('reviews');

  // Reviews
  const [summary, setSummary] = useState({
    count: 0,
    averageOverall: 0,
    academics: 0,
    infrastructure: 0,
    placements: 0,
    value: 0,
    campusLife: 0,
  });
  const [allowFeature,setAllowFeature] = useState(false);
  const [reviews, setReviews] = useState<any[]>([]);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revProg, setRevProg] = useState(offerings[0]?.program?.name || '');
  const [academicsRating, setAcademicsRating] = useState(5);
  const [infrastructureRating, setInfrastructureRating] = useState(4);
  const [placementsRating, setPlacementsRating] = useState(5);
  const [valueRating, setValueRating] = useState(5);
  const [campusLifeRating, setCampusLifeRating] = useState(4);

  // Q&A
  const [questions, setQuestions] = useState<any[]>([]);
  const [newQuestion, setNewQuestion] = useState('');

  // Inquiry Chat
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const token = session?.accessToken;
  const hasLiveToken = Boolean(token && token !== 'demo-jwt-token');
  const isStudentOrAdmin =
    hasLiveToken && (session?.user.role === 'USER' || session?.user.role === 'ADMIN');


  const loadEngagement = useCallback(async () => {
    try {
      const [revRes, qaRes] = await Promise.all([
        fetch(`${API_BASE_URL}/community/colleges/${collegeId}/reviews`, { cache: 'no-store' }),
        fetch(`${API_BASE_URL}/community/colleges/${collegeId}/questions`, { cache: 'no-store' }),
      ]);
      if (revRes.ok) {
        const revJson = await revRes.json();
        if (revJson?.summary) setSummary(revJson.summary);
        if (Array.isArray(revJson?.reviews)) setReviews(revJson.reviews);
      }
      if (qaRes.ok) {
        const qaJson = await qaRes.json();
        if (Array.isArray(qaJson)) setQuestions(qaJson);
      }
    } catch {
      // Offline / API restarting
    }
  }, [collegeId]);

  const loadChat = useCallback(async () => {
    if (!hasLiveToken || !token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/community/inquiries/college/${collegeId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const msgs = data?.threads?.[0]?.messages || [];
        setChatMessages(msgs);
      }
    } catch {
      // Ignore
    }
  }, [collegeId, hasLiveToken, token]);

  useEffect(() => {
    void loadEngagement();
  }, [loadEngagement]);

  useEffect(() => {
    if (tab === 'chat') {
      void loadChat();
    }
  }, [tab, loadChat]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isStudentOrAdmin || !token) {
      setFeedback({ type: 'err', text: 'Sign in with a Student account to submit a review.' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/community/colleges/${collegeId}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          academicsRating,
          infrastructureRating,
          placementsRating,
          valueRating,
          campusLifeRating,
          title: revTitle,
          comment: revComment, allowFeature,
          programAttended: revProg || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Failed to publish review.');
      setRevTitle('');
      setRevComment('');
      setFeedback({ type: 'ok', text: 'Review published to student ratings.' });
      await loadEngagement();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Unable to submit review.' });
    }
  };

  const submitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isStudentOrAdmin || !token) {
      setFeedback({ type: 'err', text: 'Sign in with a Student account to ask a question.' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/community/colleges/${collegeId}/questions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: newQuestion }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Failed to post question.');
      setNewQuestion('');
      setFeedback({ type: 'ok', text: 'Question submitted. Admissions representatives can reply here.' });
      await loadEngagement();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Unable to post question.' });
    }
  };

  const submitChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!hasLiveToken || !token) {
      setFeedback({ type: 'err', text: 'Sign in with a Student account to message admissions.' });
      return;
    }
    if (session?.user.role !== 'USER' && session?.user.role !== 'ADMIN') {
      setFeedback({
        type: 'err',
        text: 'Please use the College Dashboard to reply directly to student threads.',
      });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/community/inquiries/college/${collegeId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: chatText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Failed to send inquiry.');
      setChatText('');
      await loadChat();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Unable to send message.' });
    }
  };

  const axisBars = [
    { label: 'Academics & Faculty', score: summary.academics },
    { label: 'Labs & Infrastructure', score: summary.infrastructure },
    { label: 'Placements & Internships', score: summary.placements },
    { label: 'Fee Value', score: summary.value },
    { label: 'Campus Life', score: summary.campusLife },
  ];

  return (
    <section
      id="college-engagement"
      className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2 className="font-serif text-xl font-semibold text-slate-900 sm:text-2xl dark:text-white">
            Student Community &amp; Admissions Counseling
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Student ratings, moderated Q&amp;A and direct counseling chat.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {[
            { id: 'reviews', label: `Reviews (${summary.count})`, icon: Star },
            { id: 'qa', label: `Q&A (${questions.length})`, icon: HelpCircle },
            { id: 'chat', label: 'Counseling Chat', icon: MessageSquare },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id as EngagementTab);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: REVIEWS & RATINGS */}
      {tab === 'reviews' && (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60">
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {summary.averageOverall ? summary.averageOverall.toFixed(1) : '—'}
                </span>
                <div>
                  <div className="text-xs font-semibold text-amber-600">Out of 5.0</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Based on {summary.count} review{summary.count === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {axisBars.map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>{bar.label}</span>
                      <span className="font-semibold tabular-nums">
                        {bar.score ? bar.score.toFixed(1) : '0.0'}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-blue-700"
                        style={{ width: `${Math.min(100, (bar.score / 5) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={submitReview}
              className="space-y-3 rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Write a Student Review
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'Academics', val: academicsRating, set: setAcademicsRating },
                  { label: 'Infrastructure', val: infrastructureRating, set: setInfrastructureRating },
                  { label: 'Placements', val: placementsRating, set: setPlacementsRating },
                  { label: 'Fee Value', val: valueRating, set: setValueRating },
                  { label: 'Campus Life', val: campusLifeRating, set: setCampusLifeRating },
                ].map((axis) => (
                  <label key={axis.label} className="block">
                    <span className="text-slate-500">{axis.label}</span>
                    <select
                      value={axis.val}
                      onChange={(e) => axis.set(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <input
                value={revProg}
                onChange={(e) => setRevProg(e.target.value)}
                placeholder="Program (e.g. BSc CSIT)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                required
                minLength={3}
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Summary headline"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <textarea
                required
                minLength={10}
                rows={3}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share academics, labs, faculty support, and campus culture..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={allowFeature} onChange={e => setAllowFeature(e.target.checked)}/>Allow EduPool to feature my review and name on its homepage</label>
              <button
                type="submit"
                className="w-full rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
              >
                Publish Review
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {reviews.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-sm text-slate-500 dark:bg-slate-800">
                No reviews published yet for {collegeName}. Be the first student to share insights.
              </p>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-slate-200/80 p-5 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {rev.title}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {rev.authorName}
                        {rev.programAttended ? ` • ${rev.programAttended}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold tabular-nums text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      {Number(rev.overallRating).toFixed(1)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {rev.comment}
                  </p>
                  {session?.user.role === 'USER' && <button className="text-xs underline" onClick={async () => {
                    const res = await fetch(API_BASE_URL + '/community/reviews/'+rev.id+'/report',{method:'POST',headers:{Authorization:'Bearer '+session.accessToken}}).catch(() => null);
                    setFeedback(res?.ok ? {type:'ok',text:'Review reported for moderation.'} : {type:'err',text:'Report could not be submitted.'});
                  }}>Report review</button>}
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Q&A */}
      {tab === 'qa' && (
        <div className="mt-6 space-y-6">
          <form onSubmit={submitQuestion} className="flex flex-col gap-2 sm:flex-row">
            <input
              required
              minLength={8}
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder={`Ask ${collegeName} about scholarships, shift timings, or cutoff ranks...`}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-600"
            >
              Ask Question
            </button>
          </form>

          <div className="space-y-4">
            {questions.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-sm text-slate-500 dark:bg-slate-800">
                No questions posted yet. Ask admissions a question above.
              </p>
            ) : (
              questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200/80 p-5 dark:border-slate-800"
                >
                  <div className="text-xs font-semibold text-slate-500">
                    Asked by {q.authorName}
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {q.question}
                  </p>
                  {q.answer ? (
                    <div className="mt-3 rounded-xl bg-blue-50/70 p-3.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <div className="mb-1 inline-flex items-center gap-1 font-bold text-blue-700 dark:text-blue-400">
                        <UserCheck className="h-3.5 w-3.5" />
                        Official Reply — {q.answeredByName}
                      </div>
                      <p>{q.answer}</p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs italic text-slate-400">
                      Awaiting official answer from admissions.
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DIRECT STUDENT-COLLEGE COUNSELING CHAT */}
      {tab === 'chat' && (
        <div className="mt-6 space-y-4">
          {!hasLiveToken ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <p>Sign in with your Student account to start a private inquiry thread with {collegeName}.</p>
              <Link
                href="/login/student"
                className="mt-3 inline-block rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-600"
              >
                Student Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                {chatMessages.length === 0 ? (
                  <p className="text-center text-xs text-slate-500">
                    Start a private conversation with {collegeName} admissions counselors below.
                  </p>
                ) : (
                  chatMessages.map((msg) => {
                    const isMine = msg.senderUserId === session?.user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs ${
                            isMine
                              ? 'bg-blue-700 text-white'
                              : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <div className="mb-0.5 text-xs font-semibold opacity-80">
                            {msg.senderName} ({msg.senderRole})
                          </div>
                          <p>{msg.body}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={submitChatMessage} className="flex gap-2">
                <input
                  required
                  minLength={2}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={`Message ${collegeName} admissions counselor...`}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </section>
  );
}
