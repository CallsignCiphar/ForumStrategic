/** Same-origin client for the PSF API (proxied at /api/v1 so the session cookie stays first-party). Shared shape with the Portal. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public field?: string) { super(message); }
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  // PATCH/DELETE without a body still send JSON headers only when there is a body.
  const res = await fetch(`/api/v1${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: { code: string; message: string; field?: string } }).error;
    throw new ApiError(res.status, e?.code ?? "error", e?.message ?? "Something went wrong.", e?.field);
  }
  return data as T;
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001").replace(/\/+$/, "");
export const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");

/** Multipart upload to the media library. */
export async function uploadImage(file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/v1/cms/media", { method: "POST", body: form, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? "Upload failed.");
  return (data as { media: Media }).media;
}

export type Media = { id: string; url: string; originalName: string; mime: string; bytes: number; width: number; height: number; alt: string; caption: string; credit: string; createdAt: string };
export const FORMATS = ["News", "Analysis", "Explainer", "Report", "Opinion", "Profile"] as const;

export const fmtDate = (d?: string | Date | null) => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d)) : "—");
export const fmtDateTime = (d?: string | Date | null) => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d)) : "—");
export const ago = (d?: string | Date | null) => {
  if (!d) return "—";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
export const initials = (name: string) => name.replace(/^(Dr\.|Prof\.)\s+/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft", submitted: "Submitted", desk_review: "Desk check", in_review: "In review", revisions_requested: "Revisions requested",
  awaiting_approval: "Final approval", approved: "Ready to publish", published: "Published", rejected: "Declined", withdrawn: "Withdrawn",
};
export const STATUS_TONE: Record<string, string> = {
  draft: "grey", submitted: "blue", desk_review: "violet", in_review: "navy", revisions_requested: "amber",
  awaiting_approval: "violet", approved: "gold", published: "green", rejected: "red", withdrawn: "grey",
  // posts
  in_review_post: "violet", under_review: "amber", archived: "grey", deleted: "red",
  // users
  active: "green", suspended: "amber", banned: "red",
  // reviews
  invited: "blue", accepted: "navy", declined: "red", cancelled: "grey",
  accept: "green", minor_revisions: "blue", major_revisions: "amber", reject: "red",
};
export const TOPICS = [
  { slug: "defence", name: "Defence", subs: [["land", "Land"], ["air", "Air"], ["sea", "Sea"], ["strategic-systems", "Strategic Systems"], ["cyber", "Cyber & Information"]] },
  { slug: "geopolitics", name: "Geopolitics", subs: [["south-asia", "South Asia"], ["afghanistan", "Afghanistan"], ["americas", "Americas"], ["middle-east", "Middle East"]] },
  { slug: "national-affairs", name: "National Affairs", subs: [["security", "Security"], ["economy", "Economy"], ["policy", "Policy"]] },
  { slug: "history", name: "History", subs: [["battles", "Battles & Operations"], ["profiles", "Profiles"]] },
] as const;
