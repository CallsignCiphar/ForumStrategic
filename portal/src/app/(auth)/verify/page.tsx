"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AuthFrame } from "../AuthFrame";

function Verify() {
  const token = useSearchParams().get("token") ?? "";
  const { refresh } = useSession();
  const [state, setState] = useState<"working" | "ok" | string>("working");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    api("/auth/verify-email", { body: { token } }).then(() => { setState("ok"); refresh(); }).catch((e) => setState((e as ApiError).message));
  }, [token, refresh]);
  return (
    <>
      <h2>Email confirmation</h2>
      {state === "working" ? <p className="muted">Confirming…</p> : state === "ok" ? <p className="alert alert-ok">Your email address is confirmed. Thank you.</p> : <p className="alert alert-error">{state}</p>}
      <Link href="/dashboard" className="btn btn-primary btn-block">Go to your dashboard</Link>
    </>
  );
}
export default function VerifyPage() { return <AuthFrame><Suspense><Verify /></Suspense></AuthFrame>; }
