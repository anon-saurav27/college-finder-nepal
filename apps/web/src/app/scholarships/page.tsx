import Link from 'next/link';
import { API_BASE_URL } from '@/lib/api-data';
export const metadata = { title:'Scholarships in Nepal | EduPool', alternates:{canonical:'/scholarships'} };
type Scholarship = {id:string; title:string; college:string; program:string; criteria:string; benefit:number; deadline:string|null; expired:boolean; offeringId:string};
export default async function Scholarships({searchParams}:{searchParams:Promise<{q?:string;page?:string;includeExpired?:string}>}) {
  const params=await searchParams;
  const qs=new URLSearchParams({q:String(params.q || '').slice(0,200), page:String(Math.max(1,parseInt(params.page || '1',10)||1)), includeExpired:String(params.includeExpired === 'true')});
  const res=await fetch(API_BASE_URL+'/hub/scholarships?'+qs,{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if (!res.ok) throw new Error('Scholarships unavailable');
  const result:{data:Scholarship[];total:number;page:number;totalPages:number}=await res.json();
  function pageUrl(n:number) {const query=new URLSearchParams(qs);query.set('page',String(n));return '/scholarships?'+query;}
  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-12">
    <h1 className="font-serif text-4xl">Find a scholarship</h1>
    <form className="panel flex flex-wrap items-end gap-4">
      <label className="min-w-48 flex-1">Scholarship, college or program<input className="filter-input" type="search" name="q" maxLength={200} defaultValue={qs.get('q') || ''}/></label>
      <label><input name="includeExpired" type="checkbox" value="true" defaultChecked={params.includeExpired==='true'}/> Include expired</label>
      <button className="action-chip">Search</button>
    </form>
    <div className="grid gap-4 sm:grid-cols-2">{result.data.map(s => <article className="panel" key={s.id}>
      <p className="text-xs font-bold text-blue-700 dark:text-blue-300">{s.college}</p><h2 className="mt-2 text-xl font-bold">{s.title}</h2>
      <p className="my-2">{s.program}</p><p>{s.criteria}</p><p className="mt-2 text-sm">{s.benefit}% award · {s.deadline ? (s.expired?'Closed ':'Apply by ')+new Date(s.deadline).toLocaleDateString('en-GB',{timeZone:'Asia/Kathmandu'}) : 'Confirm deadline with campus'}</p>
      <Link className="action-chip mt-4" href={'/offerings/'+s.offeringId}>Program and admission details</Link>
    </article>)}</div>
    {!result.data.length && <p>No matching scholarships. <Link className="underline" href="/scholarships">Clear filters</Link></p>}
    <nav className="flex items-center gap-3" aria-label="Scholarship pages">{result.page>1 && <Link className="action-chip" href={pageUrl(result.page-1)}>Previous</Link>}
      {result.total>0 && <span>Page {result.page} of {result.totalPages}</span>}{result.page<result.totalPages && <Link className="action-chip" href={pageUrl(result.page+1)}>Next</Link>}</nav>
  </div>;
}
