export function GET() {
  return Response.json({
    name: "Pakistan Strategic Forum API",
    version: "v1",
    endpoints: ["/v1/home", "/v1/articles", "/v1/articles/{slug}", "/v1/topics", "/v1/search?q=", "POST /v1/newsletter", "/v1/health"],
  });
}
