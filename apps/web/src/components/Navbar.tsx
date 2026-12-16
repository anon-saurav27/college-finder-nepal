'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Building2,
  ChevronDown,
  GraduationCap,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from './AppProvider';

const beforeCompare = [
  { href: '/colleges', label: 'Colleges' },
  { href: '/map', label: 'Campus map' },
  { href: '/search', label: 'Find courses' },
];

const afterCompare = [
  { href: '/universities', label: 'Universities' },
  { href: '/exams', label: 'Entrance exams' },
];

const compareOptions = [
  {
    href: '/compare/colleges',
    label: 'Compare Colleges',
    hint: 'Campus, fees, hostel & facilities',
    Icon: Building2,
  },
  {
    href: '/compare',
    label: 'Compare Courses',
    hint: 'Credits, fees, seats & eligibility',
    Icon: BookOpen,
  },
];

export function Navbar() {
  const pathname = usePathname();
  const { session, logout, darkMode, toggleDarkMode } = useApp();
  const [open, setOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [mobileCompareOpen, setMobileCompareOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const compareMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setCompareOpen(false);
    setMobileCompareOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!compareOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (compareMenuRef.current && !compareMenuRef.current.contains(event.target as Node)) {
        setCompareOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [compareOpen]);

  const role = session?.user.role;
  const dashboard = role === 'ADMIN' ? 'admin' : role === 'COLLEGE' ? 'college' : role === 'UNIVERSITY' ? 'university' : 'student';
  const iconButton = 'h-11 w-11 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800';
  const isCompareActive = pathname === '/compare' || pathname.startsWith('/compare/');

  const renderNavLink = ({ href, label }: { href: string; label: string }) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          setOpen(false);
          setCompareOpen(false);
        }}
        className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${active ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header
      className="relative z-40 border-b border-slate-200 bg-white print:hidden dark:border-slate-800 dark:bg-slate-950"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          if (compareOpen) {
            setCompareOpen(false);
          } else if (open) {
            setOpen(false);
            menuButton.current?.focus();
          }
        }
      }}
    >
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
        <Link href="/" aria-label="EduPool home" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <GraduationCap className="h-9 w-9 rounded-lg bg-blue-800 p-1.5 text-white" />
          <span>Edu<span className="text-blue-700 dark:text-blue-300">Pool</span></span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {beforeCompare.map(renderNavLink)}

          <div ref={compareMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={compareOpen}
              onClick={() => setCompareOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${isCompareActive ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}
            >
              <span>Compare</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${compareOpen ? 'rotate-180' : ''}`} />
            </button>

            {compareOpen && (
              <div
                role="menu"
                aria-label="Compare options"
                className="absolute left-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {compareOptions.map(({ href, label, hint, Icon }) => {
                  const active =
                    href === '/compare/colleges'
                      ? pathname.startsWith('/compare/colleges')
                      : pathname === '/compare';
                  return (
                    <Link
                      key={href}
                      href={href}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        setCompareOpen(false);
                        setOpen(false);
                      }}
                      className={`flex items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${active ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : 'text-slate-800 dark:text-slate-100'}`}
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                      <div>
                        <div className="text-sm font-semibold leading-tight">{label}</div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {afterCompare.map(renderNavLink)}
        </nav>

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
        {beforeCompare.map(renderNavLink)}

        <div>
          <button
            type="button"
            aria-expanded={mobileCompareOpen}
            onClick={() => setMobileCompareOpen((prev) => !prev)}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${isCompareActive ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}
          >
            <span>Compare</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${mobileCompareOpen ? 'rotate-180' : ''}`} />
          </button>
          {mobileCompareOpen && (
            <div className="ml-3 mt-0.5 grid gap-0.5 border-l border-slate-200 pl-3 dark:border-slate-700">
              {compareOptions.map(({ href, label, Icon }) => {
                const active =
                  href === '/compare/colleges'
                    ? pathname.startsWith('/compare/colleges')
                    : pathname === '/compare';
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setOpen(false);
                      setMobileCompareOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${active ? 'bg-blue-50 text-blue-800 dark:bg-slate-800 dark:text-blue-300' : ''}`}
                  >
                    <Icon className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {afterCompare.map(renderNavLink)}
        <button className="rounded-lg px-2.5 py-2 text-left text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" onClick={toggleDarkMode}>{darkMode ? 'Use light theme' : 'Use dark theme'}</button>
        {session && <button className="rounded-lg px-2.5 py-2 text-left text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => { setOpen(false); void logout(); }}>Sign out</button>}
      </nav>
    </header>
  );
}
