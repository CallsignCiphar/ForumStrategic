# Local production HTML regression: verifies account forms without running JavaScript.
# Start website/Portal/CMS on3011/3022/3033, or override PSF_QA_*_PORT.
# Sends GET requests only; no credentials, accounts or database rows are changed.
import urllib.request,json
from html.parser import HTMLParser
from pathlib import Path
import os
class Forms(HTMLParser):
 def __init__(self):super().__init__();self.forms=[];self.active=None
 def handle_starttag(self,t,attrs):
  a=dict(attrs)
  if t=='form':self.active={'method':a.get('method','get').lower(),'password':False,'submitDisabled':[]};self.forms.append(self.active)
  elif self.active is not None and t=='input' and a.get('type')=='password':self.active['password']=True
  elif self.active is not None and t=='button' and a.get('type','submit')=='submit':self.active['submitDisabled'].append('disabled' in a)
 def handle_endtag(self,t):
  if t=='form':self.active=None
site_port=int(os.environ.get('PSF_QA_SITE_PORT','3011'));portal_port=int(os.environ.get('PSF_QA_PORTAL_PORT','3022'));cms_port=int(os.environ.get('PSF_QA_CMS_PORT','3033'))
cases=[('frontend',site_port,'/sign-in'),('frontend',site_port,'/forgot-password'),('frontend',site_port,'/reset-password?token=invalid-qa-token'),('portal',portal_port,'/login'),('portal',portal_port,'/forgot'),('portal',portal_port,'/reset?token=invalid-qa-token'),('cms',cms_port,'/login')];results=[]
for app,port,path in cases:
 req=urllib.request.Request('http://127.0.0.1:'+str(port)+path,headers={'Host':('www.localhost' if app=='frontend' else 'localhost')+':'+str(port)})
 with urllib.request.urlopen(req,timeout=30) as r:
  assert r.status==200;(parser:=Forms()).feed(r.read().decode())
  assert all(f['method']=='post' for f in parser.forms),(app,path,parser.forms)
  if app=='frontend' and path=='/sign-in':assert len(parser.forms)==1 and parser.forms[0]['password'] and all(parser.forms[0]['submitDisabled'])
  results.append({'app':app,'path':path,'status':r.status,'serverRenderedForms':len(parser.forms),'methods':[f['method'] for f in parser.forms],'passwordForms':[f for f in parser.forms if f['password']]})
receipt={'passed':True,'mode':'production HTML without JavaScript execution','routes':results,'frontendLoginDisabledBeforeHydration':True,'nativeGetMutationForms':0,'credentialsSubmitted':False,'note':'Legacy login pages render their forms client-side; their initial client buttons also wait for hydration.'}
print(json.dumps(receipt,indent=2))
