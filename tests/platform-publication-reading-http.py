"""Read-only acceptance of the owned local public presentation fixtures and real rendered anchors."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import datetime, json, re, urllib.request, urllib.parse
ROOT=Path(__file__).resolve().parents[1]
BASE='http://www.localhost:3001'
text=(ROOT/'backend/dev-accounts.local.md').read_text()
state=json.loads(text.split('<!-- PSF-RESEARCH-BROWSER-START -->')[1].split('<!-- PSF-RESEARCH-BROWSER-END -->')[0].strip()[8:-3].strip())
assert state['marker'].startswith('research-browser-') and len(state['publicPosts'])==3
class Document(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=Counter();self.fragments=[];self.stack=[];self.dek=[];self.h1=0;self.noindex=False;self.classes=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split();self.classes+=classes
  if a.get('id'):self.ids[a['id']]+=1
  if tag=='h1':self.h1+=1
  if tag=='a' and a.get('href','').startswith('#'):self.fragments.append(a['href'][1:])
  if tag=='meta' and a.get('name')=='robots' and 'noindex' in a.get('content',''):self.noindex=True
  if tag not in ['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']:self.stack.append((tag,classes))
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,-1,-1):
   if self.stack[i][0]==tag:self.stack=self.stack[:i];break
 def handle_data(self,data):
  if any('article-dek' in classes for _,classes in self.stack):self.dek.append(data)
checks=0
results=[]
def check(value,label):
 global checks
 assert value,label
 checks+=1

def get(path):
 url=urllib.parse.urlsplit(BASE+path);assert url.hostname=='www.localhost' and url.port==3001
 with urllib.request.urlopen(BASE+path,timeout=30) as r:
  data=r.read().decode();p=Document();p.feed(data);check(r.status==200,'Public route status');check(p.h1==1,'One actual h1');check(p.noindex or 'noindex' in r.headers.get('X-Robots-Tag',''),'Indexing remains disabled')
 return data,p
for post in state['publicPosts']:
 route='/'+post['family']+'/'+post['slug'];body,p=get(route)
 for actor in state['users'].values():
  check(actor['token'] not in body,'No fixture session in public output');check(actor['email'] not in body,'No private account email in public output')
 check('PRIVATE_REVIEWER_NOTE_DO_NOT_SHOW_AUTHOR' not in body,'No confidential reviewer comment')
 check(not any(n>1 for n in p.ids.values()),'No duplicate rendered IDs')
 if post['family']!='articles':
  for fragment in set(p.fragments):
   if fragment.startswith('publication-') or fragment=='references':check(p.ids[fragment]==1,'Every publication contents target exists once')
  for name in ['publication-intro','publication-authors','references','publication-about-author']:check(p.ids[name]==1,'Required reading section '+name)
  check('toc' in p.classes and 'mobile-toc' in p.classes,'Desktop and mobile contents')
 if post['family']=='research':
  check(len(''.join(p.dek))<=221,'Research standfirst is bounded; full abstract remains below')
  check('research-record' in p.classes,'Full abstract retained')
  check('article-hero' not in p.classes,'Absent optional research cover does not acquire listing artwork')
  for name in ['publication-keywords','publication-statements','publication-peer-review']:check(p.ids[name]==1,'Research metadata target '+name)
  check('Cite this paper' in body,'Specific paper citation label');check('Received' in body and 'Accepted' in body,'Real review chronology')
 if post['family']=='reports':
  check('report-meta-strip' in p.classes,'Report metadata');check(p.ids['publication-takeaways']==1,'Findings target');check('Cite this report' in body,'Specific report citation label')
 results.append({'path':route,'renderedIds':len(p.ids),'publicationTargets':len(set(f for f in p.fragments if f.startswith('publication-') or f=='references'))})
for path in ['/reports','/research/papers']:
 body,p=get(path);check('Featured' in body,'Featured heading');check('card-grid' in p.classes,'Latest list remains present with a single featured item')
 if path=='/reports':check('Latest reports' in body and 'Filter reports' in body and 'Report category' in body,'Report-specific labels');check('Read featured report' in body,'Contextual report hero action')
 else:check('browse-coverage-map' in p.classes,'Research coverage link');check('Most read in research' in body,'Measured research ranking')
news_slug=state['marker']+'-evidence'
body,p=get('/newsroom/'+news_slug)
check('Most active regions this week' in body and 'South Asia' in body and 'No published updates in this period.' not in body,'Detail uses the actual weekly region summary, including its current update')
check('newsroom-related-kind\">Research</span>' in body,'Related research retains its publication family label')
receipt={'schemaVersion':1,'passed':True,'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'checks':checks,'environment':'isolated local production website/API with owned synthetic publication fixtures','results':results,'coverage':['actual rendered IDs and every publication contents target','desktop and mobile contents for structured papers/reports','bounded research standfirst and full abstract','optional research cover absent without listing-image substitution','specific citation controls, real review chronology, keywords/statements/peer-review','report hero/labels and complete latest list','family-scoped measured research ranking and coverage link','anonymous output excludes private account/session/reviewer data','noindex retained'],'productionChanged':False,'fixtureCleanup':'pending exact owned fixture cleanup'}
(ROOT/'docs/platform-v1/publication-reading-http-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({k:v for k,v in receipt.items() if k!='results'}))
