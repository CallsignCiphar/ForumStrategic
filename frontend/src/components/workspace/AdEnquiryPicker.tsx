"use client";

import { useEffect, useState } from 'react';
import { accountApi } from '@/lib/auth-client';
import { WorkspaceDialog } from './WorkspaceDialog';

type Enquiry = { id: string; code: string; subject: string };

export function AdEnquiryPicker({ current, trigger, onClose, onSelect }: {
  current: string | null;
  trigger: HTMLElement;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const next = await accountApi<Enquiry[]>('/admin/ads/enquiries?' + new URLSearchParams({ q: query }), 'GET', undefined, controller.signal);
        if (!controller.signal.aborted) setResults(next);
      } catch (cause) {
        if (!controller.signal.aborted) setError((cause as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return <WorkspaceDialog title="Link an advertising enquiry" trigger={trigger} onClose={onClose}>
    <div className="workspace-modal-body auth-form">
      <label>Search by enquiry reference or subject
        <input type="search" maxLength={120} value={query} data-dialog-initial-focus onChange={event => {
          setLoading(true);
          setError('');
          setQuery(event.target.value);
        }} />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {!error && <p className="ad-help" role="status">{loading ? 'Loading enquiries…' : results.length ? `Showing ${results.length} recent matching enquiries.` : 'No matching advertising enquiries.'}</p>}
      {!loading && !error && results.length > 0 && <ul role="list" className="grid gap-2" aria-label="Matching enquiries">
        {results.map(enquiry => <li key={enquiry.id}>
          <button type="button" className="btn btn-outline w-full justify-start whitespace-normal text-left" disabled={enquiry.id === current} onClick={() => onSelect(enquiry.id)}>
            <span className="min-w-0 break-words">{enquiry.code} · {enquiry.subject}{enquiry.id === current && ' (linked)'}</span>
          </button>
        </li>)}
      </ul>}
    </div>
    <footer className="workspace-modal-actions">
      <button type="button" className="btn btn-outline" onClick={onClose} data-dialog-cancel>Cancel</button>
    </footer>
  </WorkspaceDialog>;
}
