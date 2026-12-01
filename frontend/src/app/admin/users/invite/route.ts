/** Redirect before React streams the workspace and starts requests for a page that is being left. */
export function GET() {
  return new Response(null, {
    status: 308,
    headers: {
      Location: '/admin/users/new',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    },
  });
}

export const HEAD = GET;
