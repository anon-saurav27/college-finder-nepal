'use client';

import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api-data';

export type ExportDatasetId =
  | 'courses'
  | 'offerings'
  | 'colleges'
  | 'universities'
  | 'applications'
  | 'users'
  | 'all';

export type ExportFormatType = 'csv' | 'xlsx' | 'pdf';

export interface ExportDatasetOption {
  id: ExportDatasetId;
  label: string;
  description: string;
}

interface DataExportPanelProps {
  token: string;
  roleLabel: string;
  datasets: ExportDatasetOption[];
  showIncludeDeleted?: boolean;
  onFeedback?: (msg: { type: 'ok' | 'err'; text: string }) => void;
}

function parseFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = header.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  return match?.[1]?.trim() || fallback;
}

export function DataExportPanel({
  token,
  roleLabel,
  datasets,
  showIncludeDeleted = false,
  onFeedback,
}: DataExportPanelProps) {
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const handleDownload = async (datasetId: ExportDatasetId, format: ExportFormatType) => {
    if (!token) return;
    const key = `${datasetId}:${format}`;
    setBusyKey(key);
    try {
      const qs = new URLSearchParams({ format });
      if (showIncludeDeleted && includeDeleted) {
        qs.set('includeDeleted', 'true');
      }
      const res = await fetch(`${API_BASE_URL}/exports/${datasetId}?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        onFeedback?.({
          type: 'err',
          text: errBody?.message || `Failed to export ${datasetId} (${format.toUpperCase()}).`,
        });
        return;
      }

      const blob = await res.blob();
      const fallback = `collegenepal-${roleLabel.toLowerCase()}-${datasetId}.${format}`;
      const filename = parseFilename(res.headers.get('Content-Disposition'), fallback);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      onFeedback?.({
        type: 'ok',
        text: `Downloaded ${filename} (${format.toUpperCase()}).`,
      });
    } catch {
      onFeedback?.({
        type: 'err',
        text: `Network error exporting ${datasetId} (${format.toUpperCase()}).`,
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section
      aria-label={`${roleLabel} Export Data Center`}
      className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Export Data Center — CSV, Excel (.xlsx) &amp; PDF
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Download verified {roleLabel.toLowerCase()}-scoped records ready for spreadsheets, reporting, or printing.
          </p>
        </div>

        {showIncludeDeleted && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => setIncludeDeleted(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Include soft-deleted records
          </label>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {datasets.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.label}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(
                [
                  { format: 'csv', label: 'CSV', icon: Download, cls: 'bg-slate-800 hover:bg-slate-900 text-white dark:bg-slate-700 dark:hover:bg-slate-600' },
                  { format: 'xlsx', label: 'Excel', icon: FileSpreadsheet, cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
                  { format: 'pdf', label: 'PDF', icon: FileText, cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
                ] as const
              ).map(({ format, label, icon: Icon, cls }) => {
                const key = `${item.id}:${format}`;
                const isBusy = busyKey === key;
                return (
                  <button
                    key={format}
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleDownload(item.id, format)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-60 ${cls}`}
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
