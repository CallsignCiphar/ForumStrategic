"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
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
    if (!loading && !me && !PUBLIC.some((p) => path.startsWith(p))) router.replace(`/login?next=${encodeURIComponent(path)}`);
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
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(null); } catch (e) { setError((e as Error).message); }
    setLoading(false);
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}
