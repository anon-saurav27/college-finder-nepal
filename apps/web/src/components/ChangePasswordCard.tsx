'use client';

import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';

interface ChangePasswordCardProps {
  token?: string;
}

export function ChangePasswordCard({ token }: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [okMsg, setOkMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOkMsg('');
    setErrMsg('');

    if (!currentPassword) {
      setErrMsg('Please enter your current password.');
      return;
    }
    if (newPassword.length < 10) {
      setErrMsg('New password must be at least 10 characters long.');
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      setErrMsg('New password must include uppercase, lowercase, number, and symbol.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrMsg('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrMsg('New password and confirmation do not match.');
      return;
    }

    if (!token || token === 'demo-jwt-token') {
      setErrMsg('Sign in with a live account to update your password.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          res.status === 401 || String(body?.message || '').toLowerCase().includes('incorrect')
            ? 'Your current password is incorrect.'
            : typeof body?.message === 'string' && body.message.length < 120
              ? body.message
              : 'Could not update your password right now.';
        setErrMsg(msg);
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOkMsg('Password updated successfully.');
    } catch {
      setErrMsg('Unable to reach server. Please check your connection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
        <KeyRound className="h-4 w-4 text-blue-600" />
        <span>Change password</span>
      </summary>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Use at least 10 characters with uppercase, lowercase, a number, and a symbol.
      </p>

      {okMsg && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          {okMsg}
        </p>
      )}
      {errMsg && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {errMsg}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Current password</span>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="block text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">New password</span>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="block text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Confirm new password</span>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </details>
  );
}
