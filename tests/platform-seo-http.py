"""Read-only SEO regression against the isolated local production build. No accounts or writes."""
import concurrent.futures
import datetime
import html
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('QA_WEB_BASE','http://www.localhost:3001').rstrip('/')
u=urllib.parse.urlsplit(BASE)
assert u.scheme=='http' and u.hostname in ('www.localhost','localhost','127.0.0.1') and u.port==3001
API='http://localhost:4000'
class Document(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.meta={};self.canonicals=[];self.title='';self.in_title=False;self.script=None;self.ld=[];self.h1=0;self.main=0;self.lang=None;self.images_without_alt=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='html':self.lang=a.get('lang')
  if tag=='title':self.in_title=True
  if tag=='meta':self.meta.setdefault(a.get('name',a.get('property','')),[]).append(a.get('content',''))
  if tag=='link' and a.get('rel')=='canonical':self.canonicals.append(a.get('href',''))
  if tag=='script' and a.get('type')=='application/ld+json':self.script=''
  if tag=='h1':self.h1+=1
  if tag=='main':self.main+=1
  if tag=='img' and 'alt' not in a:self.images_without_alt+=1
 def handle_endtag(self,tag):
  if tag=='title':self.in_title=False
  if tag=='script' and self.script is not None:
   self.ld.append(json.loads(self.script));self.script=None
 def handle_data(self,data):
  if self.in_title:self.title+=data
  if self.script is not None:self.script+=data
 def value(self,key):return self.meta.get(key,[''])[0]
 def nodes(self):return [n for graph in self.ld for n in graph.get('@graph',[graph])]

def read(url):
 try:response=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 PSF-SEO-local-QA'}),timeout=60)
 except urllib.error.HTTPError as error:response=error
 return response,response.read().decode('utf-8')

def json_read(path):
 response,body=read(API+path);assert response.status==200,path;return json.loads(body)
articles=[];page=1
while True:
 data=json_read('/v1/articles?'+urllib.parse.urlencode({'pageSize':50,'page':page}));articles.extend(data['items'])
 if page>=data['pageCount']:break
 page+=1
original={ '/articles/'+a['slug']:a for a in articles }
assert len(original)==421,'The original archive inventory changed'
paths={row['path'] for row in json.loads((ROOT/'docs/platform-v1/public-route-verification.json').read_text())['results']}
paths.update(original)
paths.update(['/latest?page=2','/topics/defence?page=2','/latest?tag=pakistan','/latest?tag=pakistan&sort=oldest','/research/papers?page=2','/reports?page=2','/videos?page=2','/does-not-exist-seo','/articles/does-not-exist-seo','/portal','/admin','/account','/maintenance','/cms-state/gone'])
checks=0
failures=[]
def check(path):
 local_checks=0;errors=[]
 def require(value,message):
  nonlocal local_checks
  local_checks+=1
  if not value:errors.append(message)
 try:
  response,body=read(BASE+path);doc=Document();doc.feed(body)
  require('noindex' in response.headers.get('X-Robots-Tag',''),'launch noindex response header')
  require(any('noindex' in value for value in doc.meta.get('robots',[])),'noindex document metadata')
  expected=404 if path in ('/does-not-exist-seo','/articles/does-not-exist-seo','/maintenance','/cms-state/gone') else 200
  require(response.status==expected,'HTTP status '+str(response.status))
  require(doc.lang=='en-GB','document language');require(doc.main==1,'single main landmark');require(doc.images_without_alt==0,'image alternatives')
  require(doc.h1==1 or path in ('/join/article','/join/research') and doc.h1==0,'single server-rendered primary heading')
  if response.status==200:
   require(bool(doc.title.strip()),'document title');require(bool(doc.value('description').strip()),'meta description')
   require(len(doc.meta.get('description',[]))==1,'single description');require(len(doc.canonicals)==1,'single canonical URL')
   if doc.canonicals:
    canonical=urllib.parse.urlsplit(doc.canonicals[0]);final=urllib.parse.urlsplit(response.url)
    require(canonical.scheme==u.scheme and canonical.netloc==u.netloc,'same-site absolute canonical')
    require(not canonical.fragment,'canonical excludes fragment')
    require(not canonical.query or bool(re.fullmatch('page=(?:[2-9]|[1-9][0-9]+)',canonical.query)),'canonical excludes tracking/token/filter parameters')
   require(not any(node.get('invalid') for node in doc.nodes()),'valid structured JSON')
   if path in original:
    article=original[path];record=next((node for node in doc.nodes() if node.get('@id','').endswith('#article')),None)
    require(bool(record),'publication structured data')
    if record:
     require(record.get('headline')==article['title'],'complete original headline')
     require(record.get('datePublished')==article['publishedAt'],'original publication timestamp')
     require(bool(record.get('description','').strip()),'structured description')
     require(record.get('url')==BASE+path,'publication canonical identity')
   if path in ('/latest','/latest?page=2','/topics/defence/air','/research/papers','/research/papers?page=2','/reports','/reports?page=2','/videos','/search'):
    require(doc.value('og:url')==doc.canonicals[0],'social/canonical agreement')
    require(doc.value('og:description')==doc.value('description'),'social description agreement')
    require(bool(doc.value('og:title')) and doc.value('og:title')!='Pakistan Strategic Forum','page-specific social title')
    require(bool(doc.value('twitter:title')),'page-specific Twitter title')
   if path in ('/latest?page=2','/topics/defence?page=2','/research/papers?page=2','/reports?page=2'):
    require('— page 2' in doc.title,'distinct pagination title');require('— page 2' in doc.value('og:title'),'distinct social pagination title')
   if path in ('/latest?page=2','/topics/defence?page=2','/research/papers?page=2','/reports?page=2'):
    collection=next((node for node in doc.nodes() if node.get('@type')=='CollectionPage'),None)
    require(bool(collection),'collection structured data')
    if collection:require(collection.get('url')==BASE+path,'paginated collection identity')
   if path=='/':require(not doc.title.startswith('Home'),'descriptive home title')
  return local_checks,{'path':path,'status':response.status,'title':doc.title,'errors':errors}
 except Exception as error:
  return local_checks,{'path':path,'errors':[str(error)]}
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:results=list(executor.map(check,sorted(paths)))
checks=sum(result[0] for result in results);failures=[result[1] for result in results if result[1]['errors']]
# The twelve previously blank descriptions must agree between HTML and the approved public share API.
fixed=['571','chinas-military-reforms-and-troops-reduction','deciding-wise-from-unwise','drone-warfare','fifth-generation-war-reality-or-propaganda','pakistan-air-force-locked-its-horns-with-iaf','pakistans-indigenously-manufactured-pof-eye','radar-warning-receiver-it-is-working-purpose-rwr-systems-in-use-with-paf','raytheons-lockheed-martins-atgm-the-fgm-148-javelin','the-afghan-proxy-war-on-pakistan','the-godfather-of-pakistans-missiles-rockets-space-program','uas-global-developing-zf-1-v1-stealth-ucav']
for slug in fixed:
 card=json_read('/v1/share/article/'+slug);_,body=read(BASE+'/articles/'+slug);doc=Document();doc.feed(body);checks+=2
 if not card['description'] or card['description']!=doc.value('description'):failures.append({'path':'/articles/'+slug,'errors':['share/HTML description agreement']})
 if len(card['description'])>160:failures.append({'path':'/articles/'+slug,'errors':['description exceeds limit']})
response,robots=read(BASE+'/robots.txt');checks+=1
if response.status!=200 or not re.search(r'^Disallow: /\s*$',robots,re.M):failures.append({'path':'/robots.txt','errors':['launch crawl restriction']})
now=datetime.datetime.now(datetime.timezone.utc)
receipt={'schemaVersion':1,'authority':'executable read-only production HTTP crawl and current public API','observedAt':now.isoformat(),'freshUntil':(now+datetime.timedelta(days=1)).isoformat(),'confidence':'high for local HTTP scope; no Lighthouse or production/staging acceptance implied','environment':'isolated-local','base':BASE,'passed':not failures,'checks':checks,'pages':len(paths),'originalArticleUrls':len(original),'repairedDescriptions':len(fixed),'failures':failures,'coverage':['titles/descriptions/canonicals across the retained route inventory','all421 original headlines, timestamps and article structured data','collection/social metadata and pagination identity','all image alternatives and single main/primary heading','permanent auth metadata plus live launch noindex headers/robots'],'productionChanged':False,'indexingEnabled':False}
(ROOT/'docs/platform-v1/seo-http-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt,indent=2))
raise SystemExit(1 if failures else 0)
