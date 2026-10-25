"""Read-only: verify every asset currently exposed by the 421 original article APIs."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json, urllib.request, urllib.parse, datetime
ROOT=Path(__file__).resolve().parents[1]
API='http://localhost:4000'
plan=json.loads((ROOT/'docs/platform-v1/archive-redirect-import.json').read_text())
slugs=[row['toPath'].rstrip('/').split('/')[-1] for row in plan['mappings']]
assert len(slugs)==421

def article(slug):
    with urllib.request.urlopen(API+'/v1/articles/'+slug,timeout=60) as response:
        return json.load(response)

def urls(value):
    if isinstance(value,dict):
        for child in value.values(): yield from urls(child)
    elif isinstance(value,list):
        for child in value: yield from urls(child)
    elif isinstance(value,str) and value.startswith(API+'/media/'):
        yield value

with ThreadPoolExecutor(max_workers=4) as executor:
    assets=sorted({url for record in executor.map(article,slugs) for url in urls(record)})

def check(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url,method='HEAD'),timeout=60) as response:
            status=response.status;mime=response.headers.get('Content-Type','')
            if status!=200 or not (mime.startswith('image/') or mime=='application/pdf'):
                return {'path':urllib.parse.urlsplit(url).path,'status':status,'mime':mime}
    except Exception as error:
        return {'path':urllib.parse.urlsplit(url).path,'error':str(error)}

with ThreadPoolExecutor(max_workers=4) as executor:
    failures=[result for result in executor.map(check,assets) if result]
report={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':not failures,'originalArticles':len(slugs),'uniqueAssets':len(assets),'failures':failures,'productionChanged':False,'scope':'Every local image/PDF URL exposed by current public API responses for the421 original publications; read-only HEAD requests.'}
(ROOT/'docs/platform-v1/public-media-crawl.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report));assert not failures
