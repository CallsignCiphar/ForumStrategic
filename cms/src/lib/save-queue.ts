export type QueueRefs<T> = { pending: { current: Partial<T> }; inflight: { current: Promise<void> | null }; blocked: { current: Error | null } };
export async function flushChanges<T>(refs: QueueRefs<T>, send: (patch: Partial<T>) => Promise<void>) {
  if (refs.inflight.current) await refs.inflight.current;
  if (refs.blocked.current) throw refs.blocked.current;
  if (!Object.keys(refs.pending.current).length) return;
  const work = (async () => {
    while (Object.keys(refs.pending.current).length) {
      const patch = refs.pending.current;
      refs.pending.current = {};
      try { await send(patch); }
      catch (error) {
        refs.pending.current = { ...patch, ...refs.pending.current };
        if ((error as { status?: number }).status === 409) refs.blocked.current = error as Error;
        throw error;
      }
    }
  })();
  refs.inflight.current = work;
  try { await work; } finally { if (refs.inflight.current === work) refs.inflight.current = null; }
}
export function localDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
