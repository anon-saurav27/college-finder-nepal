'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileUp, Lock, Send, ShieldCheck, X } from 'lucide-react';
import { API_BASE_URL, OfferingItem } from '@/lib/api-data';
import { mapApiApplication, useApp } from './AppProvider';

export function ApplyModal({ offering }: { offering: OfferingItem }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const phoneHintId = useId();
  const gpaHintId = useId();

  const { session, apiOnline, applications, refreshApplications, addApplication, t } = useApp();

  const existingApplication =
    session?.user.role === 'USER' || session?.user.role === 'ADMIN'
      ? applications.find(
          (a) => a.collegeProgramId === offering.id && a.status !== 'WITHDRAWN',
        )
      : undefined;

  const [fullName, setFullName] = useState(session?.user.fullName || '');
  const [email, setEmail] = useState(session?.user.email || '');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | 'Prefer not to say'>('Prefer not to say');
  const [address, setAddress] = useState('');
  const [gpaOrPercentage, setGpaOrPercentage] = useState('');
  const [previousInstitution, setPreviousInstitution] = useState('');
  const [passingYear, setPassingYear] = useState('');
  const [entranceScore, setEntranceScore] = useState('');
  const [preferredIntake, setPreferredIntake] = useState(
    offering.intakeMonths?.[0] || '',
  );
  const [statementOfPurpose, setStatementOfPurpose] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [saveCommonProfile, setSaveCommonProfile] = useState(true);
  const [autoFilledFromProfile, setAutoFilledFromProfile] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user) {
      setFullName(session.user.fullName);
      setEmail(session.user.email);
    }
  }, [session]);

  // Fallback for browsers without native <dialog closedby="any"> support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        dialog.close();
      };
      dialog.addEventListener('click', handleBackdropClick);
      return () => dialog.removeEventListener('click', handleBackdropClick);
    }
  }, []);

  const syncAriaInvalid = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> |
       React.FormEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const el = e.currentTarget;
    try {
      el.setAttribute('aria-invalid', el.matches(':user-invalid') ? 'true' : 'false');
    } catch {
      el.setAttribute('aria-invalid', !el.checkValidity() ? 'true' : 'false');
    }
  };

  const openModal = async () => {
    setErrorMsg(null);
    setSubmittedSuccess(null);
    setAutoFilledFromProfile(false);
    dialogRef.current?.showModal();

    if (session?.accessToken && session.accessToken !== 'demo-jwt-token' && session.user.role === 'USER') {
      try {
        const res = await fetch(`${API_BASE_URL}/hub/student-profile`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          cache: 'no-store',
        });
        if (res.ok) {
          const prof = await res.json();
          if (prof?.hasSavedProfile) {
            if (prof.phone) setPhone(prof.phone);
            if (prof.dateOfBirth) setDateOfBirth(prof.dateOfBirth);
            if (prof.gender) setGender(prof.gender);
            if (prof.address) setAddress(prof.address);
            if (prof.plusTwoGpa) setGpaOrPercentage(String(prof.plusTwoGpa));
            if (prof.previousInstitution) setPreviousInstitution(prof.previousInstitution);
            if (prof.passingYear) setPassingYear(String(prof.passingYear));
            if (prof.entranceScore) setEntranceScore(prof.entranceScore);
            setAutoFilledFromProfile(true);
          }
        }
      } catch {
        // Ignore optional prefill errors
      }
    }
  };

  const closeModal = () => {
    dialogRef.current?.close();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 6) {
      setErrorMsg('Maximum 6 files allowed (PDF, JPG, PNG up to 5 MB each).');
      return;
    }
    for (const f of files) {
      if (f.size > 5 * 1024 * 1024) {
        setErrorMsg(`File "${f.name}" exceeds the 5 MB maximum size limit.`);
        return;
      }
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(f.type)) {
        setErrorMsg(`File "${f.name}" must be a PDF, JPG, or PNG document.`);
        return;
      }
    }
    setErrorMsg(null);
    setSelectedFiles(files);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!/^(\+977[-\s]?)?(98|97|01)[0-9]{7,8}$/.test(phone.trim())) {
      setErrorMsg('Please enter a valid Nepal phone number (e.g. +977-9841234567).');
      return;
    }

    const gpaNum = Number(gpaOrPercentage);
    if (Number.isNaN(gpaNum) || gpaNum <= 0 || gpaNum > 100) {
      setErrorMsg('GPA or Percentage must be between 0.1 and 100.');
      return;
    }

    if (!consentGiven) {
      setErrorMsg('You must check the privacy and data processing consent box.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (existingApplication) {
        setErrorMsg(
          `You have already applied for this course (Status: ${existingApplication.status}). Multiple applications for the same course are not allowed.`,
        );
        return;
      }

      const hasLiveSession = Boolean(
        session?.accessToken && session.accessToken !== 'demo-jwt-token',
      );
      const isApplicantRole = session?.user.role === 'USER' || session?.user.role === 'ADMIN';

      if (!hasLiveSession || !isApplicantRole) {
        setErrorMsg(
          'Please sign in with a Student account before submitting your application.',
        );
        return;
      }

      if (hasLiveSession && session) {
        const formData = new FormData();
        formData.append('collegeProgramId', offering.id);
        formData.append('preferredIntake', preferredIntake);
        formData.append('fullName', fullName);
        formData.append('email', email);
        formData.append('phone', phone);
        formData.append('dateOfBirth', dateOfBirth);
        formData.append('gender', gender);
        formData.append('address', address);
        formData.append('gpaOrPercentage', String(gpaNum));
        formData.append('previousInstitution', previousInstitution);
        formData.append('passingYear', String(passingYear));
        if (entranceScore) formData.append('entranceScore', entranceScore);
        if (statementOfPurpose) formData.append('statementOfPurpose', statementOfPurpose);
        formData.append('consentGiven', 'true');
        selectedFiles.forEach((f) => formData.append('documents', f));

        const res = await fetch(`${API_BASE_URL}/applications`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.accessToken}` },
          body: formData,
        });

        if (!res.ok) {
          if (res.status === 409) {
            void refreshApplications();
          }
          const errBody = await res.json().catch(() => ({}));
          const detail = Array.isArray(errBody?.errors)
            ? errBody.errors.map((x: any) => x.message).join('; ')
            : '';
          setErrorMsg(
            detail || errBody?.message || `Application submission failed (${res.status}).`,
          );
          return;
        }

        const created = await res.json();
        const mapped = mapApiApplication(created);
        addApplication(mapped);

        if (saveCommonProfile && session.user.role === 'USER') {
          await fetch(`${API_BASE_URL}/hub/student-profile`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.accessToken}`,
            },
            body: JSON.stringify({
              phone,
              dateOfBirth,
              gender,
              address,
              plusTwoGpa: gpaNum <= 4 ? gpaNum : undefined,
              previousInstitution,
              passingYear: Number(passingYear),
              entranceScore: entranceScore || undefined,
            }),
          }).catch(() => undefined);
        }

        setSubmittedSuccess(
          `Application #${mapped.id.slice(0, 8)} received! Track updates in your student dashboard.`,
        );
        return;
      }

    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {existingApplication ? (
        <div className="inline-flex flex-wrap items-center gap-2">
          <span
            data-testid="already-applied-badge"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              Already Applied • {existingApplication.status.replace('_', ' ')}
            </span>
          </span>
          <Link
            href="/dashboard/student"
            className="inline-flex items-center justify-center rounded-xl border border-blue-200 bg-white px-4 py-3 text-xs font-bold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300"
          >
            View Application
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={openModal}
          data-testid="apply-here-btn"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-blue-700 transition"
        >
          <Send className="h-4 w-4" />
          <span>{t('applyHere')}</span>
        </button>
      )}

      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as any)}
        aria-labelledby={titleId}
        className="w-full max-w-2xl rounded-2xl border border-blue-100 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-blue-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-800">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-900 dark:text-white">
              Apply Online — {offering.program.name}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {offering.college.name} (Affiliated to {offering.university.name})
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close application dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-6">
          {!session?.accessToken || (session.user.role !== 'USER' && session.user.role !== 'ADMIN') ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <Lock className="h-5 w-5 text-amber-700" />
                <span>Student Sign-In Required</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-amber-900">
                Please sign in with a Student account before applying to submit documents and receive application updates in EduPool.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/login/student"
                  onClick={closeModal}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Go to Student Login
                </Link>
                <Link
                  href="/register"
                  onClick={closeModal}
                  className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50"
                >
                  Create Student Account
                </Link>
              </div>
            </div>
          ) : existingApplication && !submittedSuccess ? (
            <div
              role="status"
              data-testid="already-applied-dialog-panel"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Application Already Submitted</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed">
                Application #{existingApplication.id.slice(0, 8)} already submitted for{' '}
                <strong>{existingApplication.preferredIntake}</strong> intake — Status:{' '}
                <strong>{existingApplication.status.replace('_', ' ')}</strong>. You cannot submit multiple applications for the same course.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/dashboard/student"
                  onClick={closeModal}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  View Application
                </Link>
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Close
                </button>
              </div>
            </div>
          ) : submittedSuccess ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="application-success-banner"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900"
            >
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Application Submitted &amp; Queued to College</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">{submittedSuccess}</p>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form method="POST" action="/api/v1/applications" onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800"
                >
                  ❌ {errorMsg}
                </div>
              )}

              <fieldset className="space-y-4">
                <legend className="text-sm font-bold text-blue-700 dark:text-blue-400">
                  1. Applicant Personal Information
                </legend>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="apply-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Full Name (Required)
                    </label>
                    <input
                      id="apply-fullname"
                      name="fullName"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={syncAriaInvalid}
                      onInput={syncAriaInvalid}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Email Address (Required)
                    </label>
                    <input
                      id="apply-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={syncAriaInvalid}
                      onInput={syncAriaInvalid}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nepal Phone Number (Required)
                    </label>
                    <span id={phoneHintId} className="block text-xs text-slate-500">
                      Format: +977-98XXXXXXXX or 98XXXXXXXX
                    </span>
                    <input
                      id="apply-phone"
                      name="phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      aria-describedby={phoneHintId}
                      pattern="(\+977[-\s]?)?(98|97|01)[0-9]{7,8}"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={syncAriaInvalid}
                      onInput={syncAriaInvalid}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-dob" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Date of Birth (Required)
                    </label>
                    <input
                      id="apply-dob"
                      name="dateOfBirth"
                      type="date"
                      required
                      autoComplete="bday"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="apply-address" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Permanent / Current Address (Required)
                  </label>
                  <textarea
                    id="apply-address"
                    name="address"
                    rows={2}
                    required
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    onBlur={syncAriaInvalid}
                    onInput={syncAriaInvalid}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="text-sm font-bold text-blue-700 dark:text-blue-400">
                  2. Academic Qualifications &amp; Intake
                </legend>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="apply-gpa" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      GPA / Percentage (Required)
                    </label>
                    <span id={gpaHintId} className="block text-xs text-slate-500">
                      Min required: {offering.minGpa} GPA
                    </span>
                    <input
                      id="apply-gpa"
                      name="gpaOrPercentage"
                      type="text"
                      inputMode="decimal"
                      required
                      aria-describedby={gpaHintId}
                      value={gpaOrPercentage}
                      onChange={(e) => setGpaOrPercentage(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-prev-school" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Previous School / College
                    </label>
                    <input
                      id="apply-prev-school"
                      name="previousInstitution"
                      type="text"
                      required
                      value={previousInstitution}
                      onChange={(e) => setPreviousInstitution(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-intake" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Preferred Intake
                    </label>
                    <input
                      id="apply-intake"
                      name="preferredIntake"
                      type="text"
                      required
                      value={preferredIntake}
                      onChange={(e) => setPreferredIntake(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="apply-pass-year" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Passing Year
                    </label>
                    <input
                      id="apply-pass-year"
                      name="passingYear"
                      type="text"
                      inputMode="numeric"
                      required
                      value={passingYear}
                      onChange={(e) => setPassingYear(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-entrance" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Entrance Score (Optional)
                    </label>
                    <input
                      id="apply-entrance"
                      name="entranceScore"
                      type="text"
                      value={entranceScore}
                      onChange={(e) => setEntranceScore(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label htmlFor="apply-gender" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Gender
                    </label>
                    <select
                      id="apply-gender"
                      name="gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as any)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="apply-sop" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Statement of Purpose (Optional)
                  </label>
                  <textarea
                    id="apply-sop"
                    name="statementOfPurpose"
                    rows={2}
                    value={statementOfPurpose}
                    onChange={(e) => setStatementOfPurpose(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="text-sm font-bold text-blue-700 dark:text-blue-400">
                  3. Document Uploads (Citizenship, Transcripts, Character Cert, Photo)
                </legend>
                <div className="rounded-xl border border-dashed border-blue-300 bg-blue-50/50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                  <label
                    htmlFor="apply-docs"
                    className="flex cursor-pointer items-center gap-3 text-xs font-medium text-blue-800 dark:text-blue-300"
                  >
                    <FileUp className="h-5 w-5 text-blue-600" />
                    <span>
                      Select up to 6 documents (PDF, JPG, PNG — Max 5 MB each; verified with server magic-byte check)
                    </span>
                  </label>
                  <input
                    id="apply-docs"
                    name="documents"
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={handleFileChange}
                    className="mt-2 block w-full text-xs text-slate-600"
                  />
                </div>
              </fieldset>

              {autoFilledFromProfile && (
                <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  Auto-filled from your saved Common Application Profile. Review and adjust anything needed below.
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <input
                  id="apply-save-profile"
                  type="checkbox"
                  checked={saveCommonProfile}
                  onChange={(e) => setSaveCommonProfile(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blue-600"
                />
                <label htmlFor="apply-save-profile" className="text-slate-600 dark:text-slate-300">
                  Save my details to my <strong>Common Application One-Profile</strong> to auto-fill future college applications.
                </label>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 text-xs">
                <input
                  id="apply-consent"
                  name="consentGiven"
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-blue-600"
                />
                <label htmlFor="apply-consent" className="text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">Privacy Notice &amp; Consent:</span> I consent to sharing my application details and time-limited signed document links with <strong>{offering.college.name}</strong> ({offering.college.contactEmail}). I understand I can withdraw or permanently delete my application data at any time.
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  data-testid="submit-application-btn"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit Application'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}

