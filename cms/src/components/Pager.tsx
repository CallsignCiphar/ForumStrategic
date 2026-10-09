"use client";
export function Pager({ page, pageCount, total, pageSize, busy, onPage }: { page: number; pageCount: number; total: number; pageSize: number; busy?: boolean; onPage: (page: number) => void }) {
  return <nav className="list-pager" aria-label="Pagination">
    <span role="status">{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "No results"}</span>
    <div><button type="button" className="btn btn-ghost btn-sm" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>← Previous</button>
    <span>Page {page} of {pageCount}</span><button type="button" className="btn btn-ghost btn-sm" disabled={busy || page >= pageCount} onClick={() => onPage(page + 1)}>Next →</button></div>
  </nav>;
}
