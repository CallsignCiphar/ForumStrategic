/** Tell the public website to drop cached article data right away (after publish/moderation). */
export async function revalidateSite(tags: string[] = ["articles", "home"]) {
  if(tags.some(t=>t==="articles"||t==="newsroom"))tags=[...new Set([...tags,"coverage"])];
  const url = process.env.FRONTEND_INTERNAL_URL, secret = process.env.REVALIDATE_SECRET;
  if (!url || !secret) return;
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) console.warn("[revalidate] website rejected invalidation:", response.status);
  } catch (e) {
    console.warn("[revalidate] website not reachable; retry will reconcile");
  }
}
