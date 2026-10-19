"""Read-only crawl of the local production build and every original article URL."""
import concurrent.futures
import datetime
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('QA_WEB_BASE', 'http://www.localhost:3011')
parsed = urllib.parse.urlsplit(BASE)
assert parsed.scheme == 'http' and parsed.hostname in ('www.localhost', 'localhost', '127.0.0.1') and parsed.port in (3001, 3011)
API = 'http://localhost:4000'

def read_json(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)

articles = []
page = 1
while True:
    data = read_json(f'{API}/v1/articles?pageSize=50&page={page}')
    articles.extend(data['items'])
    if page >= data['pageCount']:
        break
    page += 1

with urllib.request.urlopen(BASE + '/sitemap.xml', timeout=60) as response:
    sitemap = ET.fromstring(response.read())
paths = {urllib.parse.urlsplit(node.text).path for node in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
# Keep the old /articles URL for every publication as well as its canonical family URL.
original_paths = {'/articles/' + article['slug'] for article in articles}
paths.update(original_paths)
paths.update('/' + slug for slug in re.findall(r'slug: "([a-z-]+)"', (ROOT / 'frontend/src/lib/pages.ts').read_text()))
paths.update(('/search', '/sign-in', '/forgot-password', '/join', '/join/article', '/join/research'))

class Structure(HTMLParser):
    def __init__(self):
        super().__init__()
        self.h1 = 0
        self.main = 0
        self.noindex = False
    def handle_starttag(self, tag, attributes):
        if tag == 'h1': self.h1 += 1
        if tag == 'main': self.main += 1
        attrs = dict(attributes)
        if tag == 'meta' and attrs.get('name', '').lower() == 'robots':
            self.noindex = 'noindex' in attrs.get('content', '')

def check(path):
    started = time.monotonic()
    result = {'path': path}
    failures = []
    try:
        with urllib.request.urlopen(BASE + path, timeout=60) as response:
            body = response.read().decode('utf-8')
            structure = Structure()
            structure.feed(body)
            noindex = 'noindex' in response.headers.get('X-Robots-Tag', '') or structure.noindex
            result.update(status=response.status, finalPath=urllib.parse.urlsplit(response.url).path, h1=structure.h1, main=structure.main, noindex=noindex)
            if response.status != 200: failures.append('unexpected status')
            if structure.main != 1: failures.append('main landmark count')
            client_heading = path in ('/join/article', '/join/research')
            result['clientHeading'] = client_heading
            if structure.h1 != 1 and not (client_heading and structure.h1 == 0): failures.append('heading count')
            if not noindex: failures.append('missing noindex')
    except Exception as error:
        failures.append(str(error))
    result.update(seconds=round(time.monotonic() - started, 2), failures=failures)
    return result

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
    results = list(executor.map(check, sorted(paths)))
failures = [result for result in results if result['failures']]
receipt = {
    'checkedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'mode': 'local production build' if parsed.port == 3011 else 'local development website',
    'pages': len(results), 'originalArticleUrls': len(original_paths),
    'passed': not failures, 'failures': failures, 'results': results,
    'productionChanged': False,
}
(ROOT / 'docs/platform-v1/public-route-verification.json').write_text(json.dumps(receipt, indent=2) + '\n')
print(json.dumps({key:value for key,value in receipt.items() if key != 'results'}))
raise SystemExit(1 if failures else 0)
