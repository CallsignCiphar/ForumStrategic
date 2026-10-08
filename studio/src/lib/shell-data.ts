"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
export { initials, SITE_URL } from "./api";

export type Stats = { users: number; newUsers: number; pendingApps: number; openReports: number; hidden: number; awaiting: number; inReview: number; submitted: number; published: number };

/** Counts for sidebar badges (staff only), refreshed every minute. */
export function useApiStats(enabled: boolean) {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => api<Stats>("/admin/stats").then((d) => alive && setS(d)).catch(() => undefined);
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [enabled]);
  return s;
}
