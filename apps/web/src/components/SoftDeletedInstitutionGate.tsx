'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';

interface SoftDeletedInstitutionGateProps {
  institutionType: 'UNIVERSITY' | 'COLLEGE';
  institutionName?: string | null;
  deletedAt?: string | null;
  initialRequested?: boolean;
  initialRequestedAt?: string | null;
  initialReason?: string | null;
  token: string;
  onRecheck: () => Promise<boolean> | boolean;
  onLogout: () => Promise<void> | void;
}

export function SoftDeletedInstitutionGate({
  institutionType,
  institutionName,
  deletedAt,
  initialRequested = false,
  initialRequestedAt = null,
  initialReason = null,
  token,
  onRecheck,
  onLogout,
}: SoftDeletedInstitutionGateProps) {
  const [reason, setReason] = useState(initialReason || '');
  const [requested, setRequested] = useState(initialRequested);
  const [requestedAt, setRequestedAt] = useState<string | null>(initialRequestedAt);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (initialRequested) setRequested(true);
    if (initialRequestedAt) setRequestedAt(initialRequestedAt);
    if (initialReason && !reason) setReason(initialReason);
  }, [initialRequested, initialRequestedAt, initialReason]);

  const label = institutionType === 'UNIVERSITY' ? 'University' : 'College';
  const endpoint =
    institutionType === 'UNIVERSITY'
      ? `${API_BASE_URL}/universities/me/restore-request`
      : `${API_BASE_URL}/colleges/me/restore-request`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data?.message || `Unable to submit restore request (${res.status}).`);
        return;
      }
      setRequested(true);
      setRequestedAt(data?.requestedAt || new Date().toISOString());
      setMsg(
        data?.message ||
          'Your restore and approval request has been submitted to the administrator.',
      );
    } catch {
      setErr('Network error contacting the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    setErr(null);
    try {
      const stillDeleted = await onRecheck();
      if (!stillDeleted && typeof window !== 'undefined') {
        window.location.reload();
      } else if (stillDeleted) {
        setMsg('Your institution is still awaiting administrator restoration and approval.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-lg dark:border-amber-900/50 dark:bg-slate-900">
        <div className="border-b border-amber-200/80 bg-amber-50/90 px-6 py-6 dark:border-amber-900/40 dark:bg-amber-950/40">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-700 dark:bg-red-950/70 dark:text-red-300">
                <AlertTriangle className="h-3 w-3" /> Soft-Deleted • Portal Locked
              </span>
              <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {institutionName || label} Account Soft-Deleted — Administrator Approval Required
              </h1>
              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                All {label.toLowerCase()} dashboard features are disabled while this institution is soft-deleted. Contact the administrator or submit a restore &amp; approval request below to regain access.
              </p>
              {deletedAt && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Removed on: {new Date(deletedAt).toLocaleString()}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-blue-600" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Contact System Administrator
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  admin@collegenepal.edu.np
                </div>
              </div>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-slate-800 dark:text-blue-300">
              Admin Approval Required
            </span>
          </div>

          {msg && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
              {msg}
            </div>
          )}

          {err && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {err}
            </div>
          )}

          {requested ? (
            <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/50 dark:bg-blue-950/30">
              <div className="flex items-center gap-2 font-bold text-blue-900 dark:text-blue-200">
                <CheckCircle2 className="h-5 w-5 text-blue-600" />
                <span>Restore &amp; Approval Request Pending</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                Your restore request has been sent to the System Administrator
                {requestedAt ? ` on ${new Date(requestedAt).toLocaleString()}` : ''}. Once the administrator approves and restores your {label.toLowerCase()}, you will regain full access to your dashboard.
              </p>
              {reason.trim() && (
                <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                  <strong>Submitted message:</strong> {reason}
                </p>
              )}
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void handleCheckStatus()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                  {checking ? 'Checking...' : 'Check Restoration Status'}
                </button>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="restore-request-reason"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  Message / Reason for Administrator Approval (Optional)
                </label>
                <textarea
                  id="restore-request-reason"
                  rows={3}
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={`Explain why ${institutionName || `this ${label.toLowerCase()}`} should be restored and re-approved...`}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Submitting Request...' : 'Submit Restore & Approval Request'}
                </button>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
