'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GraduationCap, LogOut, MapPin, Menu, Moon, Sun, X } from 'lucide-react';
import { useApp } from './AppProvider';

const destinations = [
  { href: '/colleges', label: 'Colleges' },
  { href: '/map', label: 'Campus map' },
  { href: '/search', label: 'Find courses' },
  { href: '/universities', label: 'Universities' },
  { href: '/exams', label: 'Entrance exams' },
];

export function Navbar() {
  const pathname = usePathname();
  const { session, logout, darkMode, toggleDarkMode } = useApp();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [pathname]);

  const role = session?.user.role;
  const dashboard = role === 'ADMIN' ? 'admin' : role === 'COLLEGE' ? 'college' : role === 'UNIVERSITY' ? 'university' : 'student';
  const iconButton = 'h-11 w-11 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800';
  const links = destinations.map(({ href, label }) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return (
      <Link key={href} href={href} aria-current={active ? 'page' : undefined} onClick={() => setOpen(false)}
        className={`rounded-lg px-3 py-2 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${active ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}>
        {label}
      </Link>
    );
  });

  return (
    <header className="relative z-40 border-b border-slate-200 bg-white print:hidden dark:border-slate-800 dark:bg-slate-950"
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}>
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
        <Link href="/" aria-label="EduPool home" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <GraduationCap className="h-9 w-9 rounded-lg bg-blue-800 p-1.5 text-white" />
          <span>Edu<span className="text-blue-700 dark:text-blue-300">Pool</span></span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">{links}</nav>
        <div className="flex items-center gap-1">
          <Link href="/map" aria-label="Campus map" title="Campus map" aria-current={pathname === '/map' ? 'page' : undefined}
            className={`inline-flex lg:hidden ${iconButton} ${pathname === '/map' ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}>
            <MapPin size={21} />
          </Link>
          <button className={`hidden lg:inline-flex ${iconButton}`} onClick={toggleDarkMode} aria-label={darkMode ? 'Use light theme' : 'Use dark theme'}>{darkMode ? <Sun size={19} /> : <Moon size={19} />}</button>
          <Link href={session ? `/dashboard/${dashboard}` : '/login/student'} className="rounded-lg bg-blue-800 px-3 py-2 font-semibold text-white hover:bg-blue-900">{session ? 'Dashboard' : 'Sign in'}</Link>
          {session && <button className={`hidden lg:inline-flex ${iconButton}`} aria-label="Sign out" onClick={() => void logout()}><LogOut size={18} /></button>}
          <button ref={menuButton} className={`inline-flex ${iconButton} lg:hidden`} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <nav id="mobile-menu" aria-label="Mobile navigation" className={open ? 'grid border-t border-slate-200 px-4 py-2 lg:hidden dark:border-slate-700' : 'hidden'}>
        {links}
        <button className="rounded-lg px-3 py-2 text-left font-medium" onClick={toggleDarkMode}>{darkMode ? 'Use light theme' : 'Use dark theme'}</button>
        {session && <button className="rounded-lg px-3 py-2 text-left font-medium" onClick={() => { setOpen(false); void logout(); }}>Sign out</button>}
      </nav>
    </header>
  );
}
