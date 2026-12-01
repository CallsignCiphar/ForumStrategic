import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../frontend/package.json', import.meta.url));
const { parse } = require('next/dist/compiled/node-html-parser');
type Request = (endpoint: string, expected: number, token?: string, method?: string, data?: unknown) => Promise<Response>;

/** Run only with the fresh CI database. Exercise the editor API and the public Next.js renderer. */
export async function verifyHomeCmsPublishing(request: Request, web: string, token: string) {
  assert.ok(['localhost', '127.0.0.1', 'www.localhost'].includes(new URL(web).hostname));
  const marker = randomUUID().slice(0, 8);
  const links = {
    newsroomLink: { label: 'Newsroom ' + marker, href: '/newsroom?edition=' + marker },
    latestLink: { label: 'Latest ' + marker, href: '/latest?edition=' + marker },
    writerLink: { label: 'Apply ' + marker, href: '/join/article?edition=' + marker },
  };
  const writerTitle = 'Join our writers ' + marker;
  const writerLede = 'Our contributor invitation ' + marker;
  const endpoint = '/admin/cms/pages/home';
  const reason = 'Verify the published homepage uses editorial settings.';
  const page = await (await request(endpoint, 200, token)).json();
  const content = structuredClone(page.content);
  Object.assign(content.fields, links, { writerTitle, writerLede });
  const saved = await (await request(endpoint, 200, token, 'PUT', { version: page.version, content, reason })).json();
  const { url } = await (await request(endpoint + '/preview', 200, token, 'POST', { version: saved.version })).json();
  assert.ok(url.startsWith('/?cmsPreview='));

  async function checkPage(path: string, expectChanges: boolean, staff = false) {
    const headers = new Headers({ Accept: 'text/html' });
    if (staff) headers.set('Cookie', '__Host-psf_session=' + token);
    const response = await fetch(web + path, { headers, signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/);
    if (staff) assert.match(response.headers.get('cache-control') || '', /no-store/);
    const main = parse(await response.text()).querySelector('main');
    assert.ok(main, 'Homepage body must render');
    for (const annotation of main.querySelectorAll('.sr-only, [aria-hidden="true"]')) annotation.remove();
    const anchors: { textContent: string; getAttribute: (name: string) => string | undefined }[] = main.querySelectorAll('a');
    for (const link of Object.values(links)) {
      const anchor = anchors.find(element => element.getAttribute('href') === link.href);
      if (expectChanges) {
        assert.equal(anchor?.textContent.trim(), link.label, 'Published label and destination must belong to the same link');
      } else {
        assert.equal(anchor, undefined, 'Draft link destination leaked onto the public page');
        assert.ok(!anchors.some(element => element.textContent.trim() === link.label), 'Draft link label leaked onto the public page');
      }
    }
    for (const [selector, text] of [['h2', writerTitle], ['p', writerLede]]) {
      const found = main.querySelectorAll(selector).some((element: { textContent: string }) => element.textContent.trim() === text);
      assert.equal(found, expectChanges, text);
    }
  }

  await checkPage('/', false);
  await checkPage(url, true, true);
  await request(endpoint + '/publish', 200, token, 'POST', { version: saved.version, reason });
  await checkPage('/', true);
}
