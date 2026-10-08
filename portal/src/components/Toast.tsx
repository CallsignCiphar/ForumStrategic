"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { I } from "./Icons";

type Toast = { id: number; title: string; text?: string };
const Ctx = createContext<(title: string, text?: string) => void>(() => {});

const KEY = "psf-portal-flash";

/** Show a toast now, or after the next navigation with `flash`. */
export function flash(title: string, text?: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ title, text }));
  } catch {}
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((title: string, text?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, title, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) {
        sessionStorage.removeItem(KEY);
        const { title, text } = JSON.parse(raw);
        setTimeout(() => push(title, text), 250);
      }
    } catch {}
  });
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span className="toast-icon"><I.CheckCircle size={20} /></span>
            <div><strong>{t.title}</strong>{t.text && <p>{t.text}</p>}</div>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
