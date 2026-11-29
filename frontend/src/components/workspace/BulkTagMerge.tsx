"use client";

import { useEffect, useRef, useState } from 'react';
import type { TaxonomyBulkTagPlan, TaxonomyTag, TaxonomyTags } from '@psf/contracts';
import { accountApi } from '@/lib/auth-client';
import { useTableSelection, type SelectableRecord } from './TableSelection';
import { WorkspaceDialog } from './WorkspaceDialog';

export function BulkTagMerge({ onOpening, onSaved }: { onOpening: () => void; onSaved: (count: number) => Promise<void> }) {
  const selection = useTableSelection();
  const [sources, setSources] = useState<SelectableRecord[] | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const count = selection?.selected.size ?? 0;
  return <>
    <button ref={trigger} type="button" className="btn btn-outline" disabled={count < 2} onClick={() => {
      if (!selection) return;
      onOpening();
      setSources(selection.records.filter(record => selection.selected.has(record.key)));
    }}>Merge selected tags{count >= 2 && ` (${count})`}</button>
    {sources && <BulkTagDialog sources={sources} trigger={trigger.current} onClose={() => setSources(null)} onSaved={() => {
      setSources(null);
      selection?.clear();
      void onSaved(sources.length).catch(() => {});
    }} />}
  </>;
}

function BulkTagDialog({ sources, trigger, onClose, onSaved }: { sources: SelectableRecord[]; trigger: HTMLElement | null; onClose: () => void; onSaved: () => void }) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<TaxonomyTag[]>([]);
  const [target, setTarget] = useState('');
  const [plan, setPlan] = useState<TaxonomyBulkTagPlan | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = useRef<HTMLDivElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const completed = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const tags = await accountApi<TaxonomyTags>('/admin/taxonomy/tags?' + new URLSearchParams({ q: query, sort: 'name', pageSize: '50' }), 'GET', undefined, controller.signal);
        if (!controller.signal.aborted) setOptions(tags.items.filter(tag => !sources.some(source => source.key === tag.id)));
      } catch (cause) {
        if (!controller.signal.aborted) setError((cause as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, sources]);

  useEffect(() => { if (plan) preview.current?.focus(); }, [plan]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);

  async function run(action: 'review' | 'merge') {
    if (busy || !target || (action === 'merge' && (!plan || !confirmed))) return;
    setBusy(true);
    setError('');
    try {
      const body = { sourceIds: sources.map(source => source.key), targetId: target };
      if (action === 'review') {
        setConfirmed(false);
        setPlan(await accountApi<TaxonomyBulkTagPlan>('/admin/taxonomy/tags/bulk-merge', 'POST', { ...body, action }));
      } else {
        await accountApi('/admin/taxonomy/tags/bulk-merge', 'POST', { ...body, action, token: plan!.token });
        completed.current = true;
        onSaved();
      }
    } catch (cause) {
      setPlan(null);
      setConfirmed(false);
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <WorkspaceDialog title="Merge selected tags" trigger={trigger} restoreFocus={() => !completed.current} onClose={() => { if (!busy) onClose(); }}>
    <form method="post" className="taxonomy-form" onSubmit={event => { event.preventDefault(); void run(plan ? 'merge' : 'review'); }}>
      <div className="workspace-modal-body auth-form">
        <p>{sources.length} selected tags will resolve to one destination. Saved editorial versions and the original archive stay intact.</p>
        <details><summary>Selected tags</summary><ul className="mt-2 list-disc pl-5">{sources.map(source => <li key={source.key}>{source.label}</li>)}</ul></details>
        {error && <p role="alert" ref={alert} tabIndex={-1} className="auth-error">{error}</p>}
        <label>Find destination tag<input type="search" value={query} maxLength={80} data-dialog-initial-focus disabled={busy} onChange={event => {
          setLoading(true);setError('');setQuery(event.target.value);setTarget('');setPlan(null);setConfirmed(false);
        }} /></label>
        <label>Destination tag<select value={target} disabled={busy || loading} onChange={event => {
          setTarget(event.target.value);setPlan(null);setConfirmed(false);
        }}>
          <option value="">{loading ? 'Searching…' : 'Choose a destination'}</option>
          {options.map(tag => <option key={tag.id} value={tag.id}>{tag.name} ({tag.contentCount})</option>)}
        </select></label>
        {plan && <div className="taxonomy-merge-preview" ref={preview} tabIndex={-1}>
          <h3>Review the merge into {plan.target.name}</h3>
          <ul className="my-3 list-disc pl-5">{plan.sources.map(tag => <li key={tag.id}>{tag.name} · {tag.contentCount} content {tag.contentCount===1?'item':'items'} · {tag.publishedCount} published</li>)}</ul>
          <p className="taxonomy-help">Counts are per tag. A publication can appear under more than one selected tag.</p>
          <label className="auth-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />I have reviewed the selected tags and their common destination.</label>
        </div>}
      </div>
      <footer className="workspace-modal-actions">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose} data-dialog-cancel>Cancel</button>
        <button className="btn btn-primary" disabled={busy || loading || !target || (!!plan && !confirmed)}>{busy ? 'Working…' : plan ? 'Merge tags' : 'Review merge'}</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}
