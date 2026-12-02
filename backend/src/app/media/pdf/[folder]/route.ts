/** Original recovery PDFs are stored privately with the archive source records. */
export function GET() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}
