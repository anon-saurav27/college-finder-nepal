'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';
import { useApp } from './AppProvider';

interface RoleLoginPortalProps {
  role: 'USER' | 'COLLEGE' | 'UNIVERSITY' | 'ADMIN';
  title: string;
  subtitle: string;
  defaultEmail: string;
  defaultPassword: string;
  endpointPath: string;
  dashboardHref: string;
}

export function RoleLoginPortal({
  role,
  title,
  subtitle,
  defaultEmail,
  defaultPassword,
  endpointPath,
  dashboardHref,
}: RoleLoginPortalProps) {
  const router = useRouter();
  const { setSession } = useApp();
  const warningId = useId();
  const emailHintId = useId();

  const [email, setEmail] = useState(process.env.NODE_ENV === 'development' ? defaultEmail : '');
  const [password, setPassword] = useState(process.env.NODE_ENV === 'development' ? defaultPassword : '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}${endpointPath}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': document.cookie.split('; ').find(c => c.startsWith('cn_csrf_token='))?.split('=')[1] || '' },
        body: JSON.stringify({
          email,
          password,
          expectedRole: role,
        }),
      }).catch(() => null);

      if (res && res.ok) {
        const data = await res.json();
        setSession({ user: data.user, accessToken: data.accessToken });
        router.push(dashboardHref);
        return;
      }

      if (res && !res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setError(errBody?.message || 'Invalid credentials or role mismatch.');
        return;
      }

      setError('Sign-in is unavailable. Please try again.');
    } catch {
      setError('Sign-in could not be completed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-blue-100 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
          <ShieldCheck className="h-4 w-4" />
          <span>Dedicated {role} Auth Portal</span>
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
          {title}
        </h1>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>

        <form method="POST" action={`/api/v1${endpointPath}`} onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              ❌ {error}
            </div>
          )}

          <div>
            <label htmlFor={`login-email-${role}`} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Email Address
            </label>
            <span id={emailHintId} className="block text-xs text-slate-500">
              {process.env.NODE_ENV === 'development' ? defaultEmail : 'Use your registered email address.'}
            </span>
            <input
              id={`login-email-${role}`}
              name="email"
              type="email"
              required
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby={emailHintId}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor={`login-password-${role}`} className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-describedby={warningId}
                onClick={() => setShowPassword((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPassword ? 'Hide' : 'Show'}</span>
              </button>
              <span id={warningId} className="sr-only">
                Warning: this will display your password on the screen.
              </span>
            </div>
            <input
              id={`login-password-${role}`}
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? 'Signing in...' : `Sign In as ${role}`}</span>
          </button>
        </form>

        {role !== 'ADMIN' && <p className="mt-4 text-xs text-slate-500">Forgot your password? Contact the project administrator to reset it.</p>}

        <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          Need another role portal?{' '}
          <Link href="/login/student" className="text-blue-600 hover:underline">Student</Link> •{' '}
          <Link href="/login/college" className="text-blue-600 hover:underline">College</Link> •{' '}
          <Link href="/login/university" className="text-blue-600 hover:underline">University</Link> •{' '}
          <Link href="/login/admin" className="text-blue-600 hover:underline">Admin</Link>
        </div>
      </div>
    </div>
  );
}

