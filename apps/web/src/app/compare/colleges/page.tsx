'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCollegeLibrary } from '@/components/CollegeLibrary';
import { API_BASE_URL } from '@/lib/api-data';

type Offering = { name: string; duration: number; fee: number | null; source: string | null; admission: string | null; scholarships: string[] };
type College = { slug: string; name: string; location?: string; university?: string; institutionType?: string; facilities: string[]; offerings: Offering[] };
const fields: [string, (c: College) => React.ReactNode][] = [
  ['Location', c => c.location], ['University affiliation', c => c.university], ['Institution type', c => c.institutionType],
  ['Programs', c => c.offerings.map(o => o.name + (o.duration ? ' · '+o.duration+' years' : '')).join('; ')],
  ['Published fees', c => c.offerings.filter(o => o.fee !== null && o.source?.startsWith('https://')).map(o =>
    <a key={o.name} className="block underline" href={o.source!}>{o.name} · NPR {o.fee!.toLocaleString('en-IN')}</a>)],
  ['Admission requirements', c => [...new Set(c.offerings.map(o => o.admission).filter(Boolean))].join('; ')],
  ['Facilities', c => c.facilities.join(', ')], ['Scholarships', c => [...new Set(c.offerings.flatMap(o => o.scholarships))].join(', ')],
];
export default function CompareColleges() {
  const { selected, select } = useCollegeLibrary();
  const [data,setData] = useState<College[]>([]);
  const [error,setError] = useState('');
  const [attempt,retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData([]); setError('');
    if (selected.length >= 2) fetch(API_BASE_URL + '/colleges/compare?' + new URLSearchParams({ slugs: selected.join(',') }), {signal:controller.signal})
      .then(async r => { if (!r.ok) throw Error(); return await r.json(); }).then(rows => { if (!controller.signal.aborted) setData(rows); })
      .catch(() => { if (!controller.signal.aborted) setError('One or more college profiles could not be loaded.'); });
    return () => controller.abort();
  }, [selected,attempt]);
  return <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
    <Link href="/colleges" className="text-blue-700 dark:text-blue-300">← College directory</Link>
    <h1 className="font-serif text-4xl">Compare colleges</h1>
    <p>Select two to four institutions from the directory to compare their programs and admission information.</p>
    <div className="flex flex-wrap gap-2">{selected.map(s => <button className="action-chip" key={s} onClick={() => select(s)}>Remove {data.find(c => c.slug === s)?.name || s}</button>)}</div>
    {error ? <p role="alert">{error} <button className="underline" onClick={() => retry(attempt + 1)}>Retry</button></p> : selected.length >= 2 && !data.length ? <p role="status">Loading comparison…</p> : null}
    {!!data.length && <div tabIndex={0} role="region" aria-label="College comparison, scroll horizontally" className="overflow-x-auto rounded-2xl border dark:border-slate-700"><table className="w-full border-collapse text-left text-sm">
      <thead className="bg-blue-900 text-white"><tr><th className="p-4">Compare by</th>{data.map(c => <th className="min-w-52 p-4" key={c.slug}><Link href={'/colleges/'+c.slug}>{c.name}</Link></th>)}</tr></thead>
      <tbody>{fields.map(([label,value]) => <tr className="border-t even:bg-slate-50 dark:border-slate-700 dark:even:bg-slate-900" key={label}><th scope="row" className="p-4">{label}</th>{data.map(c => {
        const v=value(c); return <td className="p-4 align-top" key={c.slug}>{!v || (Array.isArray(v) && !v.length) ? 'Not listed' : v}</td>;
      })}</tr>)}</tbody></table></div>}
  </div>;
}
