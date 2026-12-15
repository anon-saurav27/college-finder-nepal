'use client';

import React from 'react';
import { Heart } from 'lucide-react';
import { useApp } from './AppProvider';

export function SaveOfferingButton({ offeringId }: { offeringId: string }) {
  const { favorites, toggleFavorite } = useApp();
  const saved = favorites.includes(offeringId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => void toggleFavorite(offeringId)}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-sm transition ${
        saved
          ? 'border-blue-600 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
      }`}
    >
      <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
      <span>{saved ? 'Saved Course' : 'Save Course'}</span>
    </button>
  );
}
