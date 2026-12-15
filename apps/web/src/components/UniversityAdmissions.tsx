'use client';

import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api-data';

type Application = {
  id: string;
  fullName: string;
  status: string;
  offering?: { program?: { name: string } };
  documents: { id: string; signedDownloadUrl: string; originalName?: string }[];
};

export function UniversityAdmissions({ collegeId, token }: { collegeId: string; token: string }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<Application[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setItems(null);
    setError('');
    fetch(`${API_BASE_URL}/applications/college/${collegeId}?page=${page}&limit=10`, {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: abort.signal,
    }).then(async res => {
      if (!res.ok) throw new Error('Could not load applications.');
      const data = await res.json();
      if (!abort.signal.aborted) {
        setItems(data.data);
        setPages(data.meta.totalPages);
      }
    }).catch(err => { if (!abort.signal.aborted) setError(err.message); });
    return () => abort.abort();
  }, [collegeId, token, page]);

  async function decide(item: Application, status: 'ACCEPTED' | 'REJECTED') {
    if (!window.confirm(`${status === 'ACCEPTED' ? 'Accept' : 'Reject'} the application from ${item.fullName}?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_BASE_URL}/applications/${item.id}/status`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not save the decision.');
      setItems(current => current?.map(row => row.id === item.id ? data : row) ?? null);
      setMessage('Decision saved. The student can see the update in EduPool.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the decision.');
    } finally { setBusy(false); }
  }

  return <section className="w-full space-y-3 border-t pt-3" aria-label="Admission applications">
    <h3 className="font-semibold">Admission applications</h3>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!items && !error && <p>Loading applications…</p>}
    {items?.length === 0 && <p>No applications received.</p>}
    {items?.map(item => <article key={item.id} className="space-y-2 rounded-lg border p-3">
      <strong>{item.fullName}</strong> · {item.offering?.program?.name} · {item.status.replace('_',' ')}
      {item.documents.map((doc, index) => <a key={doc.id} href={doc.signedDownloadUrl} className="block text-blue-700 underline">{doc.originalName || `Document ${index + 1}`}</a>)}
      {['SUBMITTED','UNDER_REVIEW'].includes(item.status) && <div className="flex gap-4">
        <button type="button" disabled={busy} className="font-semibold text-blue-700" onClick={() => void decide(item,'ACCEPTED')}>Accept admission</button>
        <button type="button" disabled={busy} onClick={() => void decide(item,'REJECTED')}>Reject admission</button>
      </div>}
    </article>)}
    {items && pages > 1 && <div className="flex gap-4">
      <button type="button" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" disabled={busy || page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
  </section>;
}
