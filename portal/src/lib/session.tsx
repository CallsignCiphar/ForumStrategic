"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api";

export type Me = {
  id: string; email: string; name: string; emailVerified: boolean; mfaEnabled: boolean; mfaPending?: boolean;
  roles: string[]; permissions: string[];
};
type Ctx = { me: Me | null; loading: boolean; refresh: () => Promise<void>; can: (p: string) => boolean; signOut: () => Promise<void> };
const SessionCtx = createContext<Ctx>({ me: null, loading: true, refresh: async () => {}, can: () => false, signOut: async () => {} });

const PUBLIC = ["/login", "/signup", "/forgot", "/reset", "/verify"];

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const path = usePathname() ?? "/";
  const refresh = useCallback(async () => {
    try { setMe((await api<{ user: Me | null }>("/auth/me")).user); } catch { setMe(null); }
    setLoading(false);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!loading && !me && !PUBLIC.some((p) => path.startsWith(p))) router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [loading, me, path, router]);
  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST", body: {} }).catch(() => undefined);
    setMe(null);
    router.replace("/login");
  }, [router]);
  const can = useCallback((p: string) => !!me?.permissions.includes(p), [me]);
  return <SessionCtx.Provider value={{ me, loading, refresh, can, signOut }}>{children}</SessionCtx.Provider>;
}
export const useSession = () => useContext(SessionCtx);

/** Small data hook: loads on mount, exposes reload. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const request = useRef(0);
  const load = useCallback(async () => {
    const seq = ++request.current;
    if (!path) { setData(null); setError(null); setLoading(false); return; }
    setLoading(true);
    try { const result = await api<T>(path); if (seq === request.current) { setData(result); setError(null); } } catch (e) { if (seq === request.current) setError((e as Error).message); }
    if (seq === request.current) setLoading(false);
  }, [path]);
  useEffect(() => { load(); return () => { request.current++; }; }, [load]);
  return { data, error, loading, reload: load, setData };
}

export function useDebounced<T>(value: T, delay = 250) {
  const [result, setResult] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setResult(value), delay); return () => clearTimeout(timer); }, [value, delay]);
  return result;
}
