import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import type { SocialChannel, SocialConfiguration } from '../backend/contracts/src/index.ts';

const require = createRequire(new URL('../frontend/package.json', import.meta.url));
const { parse } = require('next/dist/compiled/node-html-parser');
type Request = (endpoint: string, expected: number, token?: string, method?: string, data?: unknown) => Promise<Response>;

async function verifySocialPlacements(request: Request, web: string, token: string) {
  const endpoint = '/admin/cms/social';
  const original: SocialConfiguration = await (await request(endpoint, 200, token)).json();
  const publicBefore = await (await request('/social', 200)).json();
  const handle = 'psf' + randomUUID().slice(0, 8);
  const marker = 'Directory metadata ' + handle;
  const profile = {handle, description: marker, followers: 12345, utility: false, postUrls: []};
  const homeOnly: SocialChannel = {...profile, platform: 'x', url: 'https://x.com/' + handle, directory: true, footer: false};
  const footerOnly: SocialChannel = {...profile, platform: 'facebook', url: 'https://facebook.com/' + handle, directory: false, footer: true};
  let version = original.version;
  async function save(channels: SocialChannel[]) {
    const saved = await (await request(endpoint, 200, token, 'PUT', {channels, version, reason:'Exercise the homepage and footer social placements in CI.'})).json();
    version = saved.version;
  }
  async function renderedHome() {
    const page = await fetch(web + '/', {headers:{Accept:'text/html'},signal:AbortSignal.timeout(30000)});
    assert.equal(page.status,200);
    return parse(await page.text());
  }
  try {
    await save([homeOnly, footerOnly]);
    const doc = await renderedHome();
    const section = doc.querySelector('section[aria-labelledby="home-social-heading"]');
    assert.ok(section,'Configured social directory must be visible on Home');
    const cards = section.querySelectorAll('ul > li > a');
    assert.equal(cards.length,1);
    assert.equal(cards[0].getAttribute('href'),homeOnly.url);
    assert.ok(cards[0].textContent.includes(handle));
    assert.ok(cards[0].querySelector('svg'),'The whole profile card includes the platform icon');
    assert.ok(!section.textContent.includes(marker));
    assert.doesNotMatch(section.textContent,/12,345|followers|Follow on X/i);
    assert.equal(section.querySelector('a[href="'+footerOnly.url+'"]'),null);
    const footer = doc.querySelector('footer[data-public-footer]');
    assert.ok(footer,'The public homepage includes the footer');
    const icon = footer.querySelector('a[href="'+footerOnly.url+'"]');
    assert.ok(icon?.querySelector('svg'));
    assert.match(icon.getAttribute('aria-label'),/Facebook/);
    assert.equal(icon.textContent.trim(),'');
    assert.equal(footer.querySelector('a[href="'+homeOnly.url+'"]'),null);

    await save([footerOnly]);
    const footerOnlyPage = await renderedHome();
    assert.equal(footerOnlyPage.querySelector('#home-social-heading'),null,'Hide empty homepage sections');
    assert.ok(footerOnlyPage.querySelector('footer a[href="'+footerOnly.url+'"]'));
  } finally {
    // The fresh database can have an implicit official channel before the first save.
    await save(original.updatedAt ? original.channels : publicBefore.channels);
  }
}

async function verifyLogoPublishing(request:Request, web:string, token:string, reader:string, mediaId:string) {
  const endpoint = '/admin/cms/pages/collaborators';
  const reason = 'Verify reversible framing on a disposable collaborator logo.';
  const original = await (await request(endpoint,200,token)).json();
  const content = structuredClone(original.content);
  const href = 'https://example.invalid/ci-partner';
  const logo = {mediaId,alt:'Square partner logo',frame:{zoom:200,x:100,y:0}};
  content.fields.items = [{name:'CI partner',href,visible:true,logo}];
  const edit = {version:original.version,reason,content};
  await request(endpoint,401,undefined,'PUT',edit);
  await request(endpoint,403,reader,'PUT',edit);
  const invalid = structuredClone(edit);
  invalid.content.fields.items[0].logo.frame.zoom = 301;
  await request(endpoint,400,token,'PUT',invalid);
  const saved = await (await request(endpoint,200,token,'PUT',edit)).json();
  assert.deepEqual((await (await request(endpoint,200,token)).json()).content.fields.items[0].logo.frame,logo.frame);
  assert.ok(!(await (await request('/pages/collaborators',200)).json()).content.fields.items.some((r:{href:string})=>r.href===href));
  const preview = await (await request(endpoint+'/preview',200,token,'POST',{version:saved.version})).json();
  async function rendered(path:string,staff=false) {
    const response = await fetch(new URL(path,web),{headers:staff?{Cookie:'__Host-psf_session='+token}:{},signal:AbortSignal.timeout(30000)});
    assert.equal(response.status,200);
    return parse(await response.text()).querySelector('a[href="'+href+'"] img')?.parentNode.getAttribute('style');
  }
  const draftStyle = await rendered(preview.url,true);
  assert.match(draftStyle ?? '',/height:200%/);
  assert.equal(await rendered('/'),undefined);
  const published = await (await request(endpoint+'/publish',200,token,'POST',{version:saved.version,reason})).json();
  assert.equal(await rendered('/'),draftStyle);
  assert.deepEqual((await (await request('/pages/collaborators',200)).json()).content.fields.items[0].logo.frame,logo.frame);
  delete content.fields.items[0].logo.frame;
  const reset = await (await request(endpoint,200,token,'PUT',{version:published.version,content,reason})).json();
  await request(endpoint+'/publish',200,token,'POST',{version:reset.version,reason});
  const fullStyle = await rendered('/');
  assert.match(fullStyle ?? '',/height:100%/);
  assert.notEqual(fullStyle,draftStyle);
}

/** Run only with the fresh CI database. Exercise the editor API and the public Next.js renderer. */
export async function verifyHomeCmsPublishing(request: Request, web: string, token: string, reader: string, logoId: string) {
  assert.ok(['localhost', '127.0.0.1', 'www.localhost'].includes(new URL(web).hostname));
  await verifySocialPlacements(request,web,token);
  await verifyLogoPublishing(request,web,token,reader,logoId);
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
