'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Columns3 } from 'lucide-react';
import { useApp } from './AppProvider';
import { API_BASE_URL } from '@/lib/api-data';

type College = { id: string; name: string; slug: string };
type Activity = { collegeId: string; name: string; slug: string; saved: boolean; interested: boolean; lastViewedAt: string | null };
type Change = { saved?: boolean; interested?: boolean; viewed?: true };
type Library = {
  selected: string[]; select: (slug: string) => void; rows: Activity[]; signedIn: boolean;
  update: (college: College, change: Change) => Promise<void>; error: string;
};
const Context = createContext<Library | null>(null);
export const useCollegeLibrary = () => useContext(Context)!;

export function CollegeLibrary({ children }: { children: React.ReactNode }) {
  const { session } = useApp();
  const token = session?.user.role === 'USER' ? session.accessToken : '';
  const auth = useRef(token);
  auth.current = token;
  const [selected, setSelected] = useState<string[]>([]);
  const [records, setRecords] = useState<{ owner: string; rows: Activity[] }>({ owner: '', rows: [] });
  const [error, setError] = useState('');
  const revision = useRef(0);
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem('edupool_compare') || '[]');
      if (Array.isArray(list)) setSelected([...new Set<string>(list.filter(v => typeof v === 'string'))].slice(0, 4));
    } catch {}
  }, []);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const before = revision.current;
    fetch(API_BASE_URL + '/student/colleges', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: controller.signal })
      .then(async r => { if (!r.ok) throw Error(); return await r.json() as Activity[]; })
      .then(rows => {
        if (!controller.signal.aborted) setRecords(current => ({
          owner: token, rows: before === revision.current || current.owner !== token ? rows :
            [...current.rows, ...rows.filter(r => !current.rows.some(c => c.collegeId === r.collegeId))],
        }));
      }).catch(() => { if (!controller.signal.aborted) setError('Your college list could not be loaded.'); });
    return () => controller.abort();
  }, [token]);

  function select(slug: string) {
    if (!selected.includes(slug) && selected.length >= 4) { setError('Remove a college before adding another.'); return; }
    const next = selected.includes(slug) ? selected.filter(v => v !== slug) : [...selected, slug];
    setSelected(next);
    try { localStorage.setItem('edupool_compare', JSON.stringify(next)); } catch {}
    setError('');
  }
  async function update(college: College, change: Change) {
    if (!token) return;
    try {
      const r = await fetch(API_BASE_URL + '/student/colleges/' + encodeURIComponent(college.id), {
        method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(change),
      });
      if (!r.ok) throw Error();
      const row = await r.json();
      if (token !== auth.current) return;
      revision.current++;
      setRecords(old => ({ owner: token, rows: [{ ...row, name: college.name, slug: college.slug },
        ...(old.owner === token ? old.rows.filter(v => v.collegeId !== college.id) : [])] }));
      setError('');
    } catch { if (token === auth.current) setError('Could not update your college list. Please try again.'); }
  }
  return <Context.Provider value={{ selected, select, update, error, signedIn: !!token, rows: records.owner === token ? records.rows : [] }}>
    {children}
    {error && <div role="alert" className="fixed bottom-24 left-4 z-50 rounded-xl bg-slate-900 p-4 text-sm text-white shadow-xl">{error} <button onClick={() => setError('')} aria-label="Dismiss message">×</button></div>}
  </Context.Provider>;
}

export function CollegeActions({ college, profile = false }: { college: College; profile?: boolean }) {
  const { selected, select, rows, update, signedIn } = useCollegeLibrary();
  const { session } = useApp();
  const tracked = useRef('');
  const row = rows.find(r => r.collegeId === college.id);
  const checked = selected.includes(college.slug);
  useEffect(() => {
    const key = session?.user.id + ':' + college.id;
    if (profile && signedIn && tracked.current !== key) { tracked.current = key; void update(college, { viewed: true }); }
  }, [profile, signedIn, session?.user.id, college, update]);
  return <div className="flex flex-wrap gap-2">
    <button className="action-chip" aria-pressed={checked} onClick={() => select(college.slug)}><Columns3 size={15}/>{checked ? 'Selected' : 'Compare'}</button>
    {signedIn ? <button className="action-chip" aria-pressed={!!row?.saved} onClick={() => update(college, { saved: !row?.saved })}><Bookmark size={15}/>{row?.saved ? 'Saved' : 'Save'}</button>
      : <Link className="action-chip" href="/login/student">Sign in to save</Link>}
    {profile && signedIn && <button className="action-chip" aria-pressed={!!row?.interested} onClick={() => update(college, { interested: !row?.interested })}>{row?.interested ? 'Interest recorded' : 'Track admission interest'}</button>}
    {selected.length >= 2 && <Link className="action-chip" href="/compare/colleges">Compare {selected.length} colleges →</Link>}
  </div>;
}

export function StudentCollegeLists() {
  const { rows } = useCollegeLibrary();
  const groups: [string, Activity[]][] = [['Saved colleges', rows.filter(r => r.saved)], ['Admission interests', rows.filter(r => r.interested)],
    ['Recently viewed', rows.filter(r => r.lastViewedAt).sort((a,b) => b.lastViewedAt!.localeCompare(a.lastViewedAt!)).slice(0, 8)]];
  return <section className="grid gap-4 sm:grid-cols-3">{groups.map(([label, items]) => <div key={label} className="panel">
    <h2 className="font-bold">{label}</h2>{items.length ? <ul className="mt-3 space-y-2">{items.map(r => <li key={r.collegeId}><Link className="text-sm text-blue-700 dark:text-blue-300" href={'/colleges/'+r.slug}>{r.name}</Link></li>)}</ul> :
      <Link href="/colleges" className="mt-2 block text-sm text-blue-700 dark:text-blue-300">Browse colleges →</Link>}</div>)}</section>;
}
