import Link from 'next/link';

const groups = [
  { title: 'Student resources', links: [
    ['Course directory', '/programs'], ['Compare colleges', '/compare/colleges'],
    ['Campus map', '/map'],
    ['Compare courses', '/compare'], ['Scholarships', '/scholarships'], ['Course matcher', '/matcher'],
  ] },
  { title: 'Accounts', links: [
    ['Create a student account', '/register'], ['College login', '/login/college'],
    ['University login', '/login/university'], ['Admin login', '/login/admin'],
  ] },
];

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto grid max-w-7xl gap-7 px-5 py-9 sm:grid-cols-3 sm:px-8">
        <div><Link href="/" className="text-xl font-bold">EduPool</Link><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">College and course discovery in Nepal.</p></div>
        {groups.map(group => (
          <div key={group.title}>
            <h2 className="font-semibold">{group.title}</h2>
            <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
              {group.links.map(([label, href]) => <li key={href}><Link href={href} className="inline-block py-1 hover:underline">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
