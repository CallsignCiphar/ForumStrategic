// Shared Docker/Coolify health check. The slim Node image needs no curl or wget.
const port = process.env.PORT || "4000";
const path = { "4000": "/v1/health", "3001": "/", "3002": "/login", "3003": "/login" }[port];
if (!path) process.exit(1);
try {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(4500) });
  process.exit(response.status === 200 ? 0 : 1);
} catch {
  process.exit(1);
}
