"use client";

import { useState } from "react";
import { CheckIcon } from "./Icons";

/** Demo follow toggle — alerts will be delivered once reader accounts exist. */
export function FollowButton({ label = "Follow" }: { label?: string }) {
  const [on, setOn] = useState(false);
  return (
    <button type="button" className={`btn btn-sm ${on ? "btn-light" : "btn-gold"}`} aria-pressed={on} onClick={() => setOn((v) => !v)}>
      {on ? <><CheckIcon size={16} /> Following</> : label}
    </button>
  );
}
