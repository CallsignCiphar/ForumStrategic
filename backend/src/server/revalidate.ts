/** Tell the public website to drop cached article data right away (after publish/moderation). */
export async function revalidateSite(tags: string[] = ["articles", "home"]) {
  const url = process.env.FRONTEND_INTERNAL_URL, secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) return;
  try {
    await fetch(`${url.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (e) {
    console.warn("[revalidate] website not reachable:", (e as Error).message);
  }
}
