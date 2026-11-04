"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi } from "@/lib/auth-client";
const Features = createContext({ research: false });
/** Server flags control presentation; endpoint authorization always stays on the server. */
export function FeaturesProvider({ initial, children }: { initial: { research: boolean }; children: React.ReactNode }) {
  const router = useRouter(), confirmedResearch = useRef(initial.research);
  const [value, setValue] = useState(initial);
  useEffect(() => {
    confirmedResearch.current = initial.research;
    setValue(previous => previous.research === initial.research ? previous : { research: initial.research });
  }, [initial.research]);
  useEffect(() => {
    let live = true, request: AbortController | null = null;
    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      request?.abort(); const current = new AbortController(); request = current;
      try {
        const config = await accountApi<{ modules: { research: { enabled: boolean } } }>("/platform/config", "GET", undefined, current.signal);
        if (live && !current.signal.aborted) {
          const research = config.modules?.research?.enabled === true;
          setValue(previous => previous.research === research ? previous : { research });
          if (confirmedResearch.current !== research) {
            confirmedResearch.current = research;
            // Header/footer server components must follow the same module change.
            // Refresh preserves the current form, filters, camera and scroll state.
            router.refresh();
          }
        }
      } catch { if (live && !current.signal.aborted) setValue({ research: false }); }
    };
    const timer = setInterval(() => void refresh(), 30000), focus = () => void refresh();
    window.addEventListener("focus", focus); document.addEventListener("visibilitychange", focus);
    return () => { live = false; request?.abort(); clearInterval(timer); window.removeEventListener("focus", focus); document.removeEventListener("visibilitychange", focus); };
  }, [router]);
  return <Features.Provider value={value}>{children}</Features.Provider>;
}
export const useFeatures = () => useContext(Features);
