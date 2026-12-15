'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { registerUserSchema } from '@collegenepal/shared';
import { CheckCircle2, UserPlus } from 'lucide-react';
import {
  API_BASE_URL,
  UniversityItem,
  normalizeUniversity,
} from '@/lib/api-data';

export default function RegisterPage() {
  const passwordRulesId = useId();
  const [role, setRole] = useState<'USER' | 'COLLEGE' | 'UNIVERSITY'>('USER');
  const loginPath = role === 'USER' ? '/login/student' : role === 'COLLEGE' ? '/login/college' : '/login/university';
  const [universities, setUniversities] = useState<UniversityItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [affiliatedUniversityId, setAffiliatedUniversityId] = useState(
    '' ,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/universities?limit=100`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          const list = res.data.map(normalizeUniversity);
          setUniversities(list);
          setAffiliatedUniversityId((prev) =>
            list.some((u: UniversityItem) => u.id === prev) ? prev : list[0].id,
          );
        }
      })
      .catch(() => {});
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const input = registerUserSchema.safeParse({
      role, fullName, email, password,
      ...(role === 'UNIVERSITY' ? { universityName } : {}),
      ...(role === 'COLLEGE' ? { collegeName, affiliatedUniversityId } : {}),
    });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }

    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.data),
    }).catch(() => null);

    if (!res) {
      setError('API server is unreachable. Please ensure the backend server is running.');
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = Array.isArray(data?.errors)
        ? data.errors.map((x: any) => x.message).join('; ')
        : '';
      setError(detail || data?.message || 'Registration failed');
      return;
    }


    setMessage(
      data?.message ||
        (role === 'USER'
          ? 'Student account created. You can sign in.'
          : `Institution registration submitted! Your ${role} account is PENDING administrator approval before publishing.`),
    );
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-2xl border border-blue-100 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Create your EduPool account
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Register with your email and password. An administrator reviews university and college registrations before publication.
        </p>

        {message ? (
          <div className="mt-6 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div>
              <CheckCircle2 className="inline h-4 w-4 mr-1.5 text-emerald-600" />
              {message}
            </div>
            <Link className="inline-block font-semibold underline" href={loginPath}>Go to sign in</Link>
          </div>
        ) : (
          <form method="POST" action="/api/v1/auth/register" onSubmit={handleRegister} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                ❌ {error}
              </div>
            )}

            <fieldset>
              <legend className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Select Account Type
              </legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['USER', 'COLLEGE', 'UNIVERSITY'] as const).map((r) => (
                  <label
                    key={r}
                    className={`flex cursor-pointer items-center justify-center rounded-xl border py-2.5 text-xs font-bold ${
                      role === r
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={r}
                      checked={role === r}
                      onChange={() => setRole(r)}
                      className="sr-only"
                    />
                    {r === 'USER' ? 'Student' : r === 'COLLEGE' ? 'College' : 'University'}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                Full Name / Contact Person
              </label>
              <input
                id="reg-name"
                name="fullName"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            {role === 'UNIVERSITY' && (
              <div>
                <label htmlFor="reg-uni-name" className="block text-xs font-semibold text-slate-700">
                  Official University Name
                </label>
                <input
                  id="reg-uni-name"
                  name="universityName"
                  type="text"
                  required
                  value={universityName}
                  onChange={(e) => setUniversityName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            {role === 'COLLEGE' && (
              <>
                <div>
                  <label htmlFor="reg-col-name" className="block text-xs font-semibold text-slate-700">
                    Official College Name
                  </label>
                  <input
                    id="reg-col-name"
                    name="collegeName"
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="reg-aff-uni" className="block text-xs font-semibold text-slate-700">
                    Affiliated University (Required &amp; Immutable after registration)
                  </label>
                  <select
                    id="reg-aff-uni"
                    name="affiliatedUniversityId"
                    required
                    value={affiliatedUniversityId}
                    onChange={(e) => setAffiliatedUniversityId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  >
                    {universities.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                Strong Password
              </label>
              <ul id={passwordRulesId} className="mt-0.5 text-xs text-slate-500 list-disc pl-4">
                <li>Minimum 10 characters, 1 uppercase, 1 lowercase, 1 digit, and 1 special character</li>
              </ul>
              <input
                id="reg-password"
                name="password"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                aria-describedby={passwordRulesId}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <UserPlus className="h-4 w-4" />
              <span>Register Account</span>
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          Already registered? <Link href={loginPath} className="font-semibold text-blue-600 hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

