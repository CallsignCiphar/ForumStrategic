import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationSummary} from '../shared/public-navigation';
import {primaryNav} from '../frontend/src/lib/nav';
import type {ArticleSummary,Topic} from '../backend/contracts/src/index';
import {canResolveExpiredMail,mailFailureRevision} from '../backend/src/server/mail-failure-state';
const item=(slug:string,topic='defence',sub='air',date='2020-01-01T00:00:00Z')=>({slug,title:slug,format:'Analysis',publishedAt:date,topic:{slug:topic,name:topic,subtopic:sub?{slug:sub,name:sub}:null},image:{url:'/fixture.png'}} as ArticleSummary);
const topics=[{slug:'defence',name:'Defence',subtopics:[{slug:'air',name:'Air'},{slug:'land',name:'Land'},{slug:'hidden',name:'Hidden',showInNav:false}]},{slug:'history',name:'History',subtopics:[]},{slug:'hidden',name:'Hidden',showInNav:false,subtopics:[]}] as Topic[];
test('compact navigation preserves menu links, counts, feature overrides and hidden taxonomy',()=>{
 const articles=[item('new','defence','air','2024-01-01T00:00:00Z'),item('old','defence','land'),item('hidden','hidden',''),item('older','defence','air','2019-01-01T00:00:00Z')];
 for(const featured of [{},{'topic_featured:defence':[articles[1]]}]){const menu=primaryNav(topics,navigationSummary(articles,featured))[0];assert.equal(menu.count,4);assert.deepEqual(menu.columns?.map(c=>[c.label,c.count,c.children?.map(x=>x.count)]),[['Defence',3,[2,1]],['History',0,[]]]);assert.equal(menu.columns?.[0].featured?.title,featured['topic_featured:defence']?.[0].title||'new');}
 const compact=navigationSummary(articles);assert.equal(compact.total,4);assert.equal(compact.topics.defence.count,3);assert.deepEqual(compact.topics.defence.subtopics,{air:2,land:1});assert.equal(compact.topics.defence.featured?.slug,'new');assert.equal(primaryNav(topics,compact)[0].columns?.length,2);
 assert.deepEqual(navigationSummary(articles,{},true).topics.defence.recent?.map(a=>a.slug),['new','old','older']);assert.equal(navigationSummary(articles).topics.defence.recent,undefined);assert.equal(articles.length,4);assert.equal(articles[0].slug,'new');
});
test('compact navigation handles empty topics, absent artwork and stable same-date ordering',()=>{
 const a=item('z'),b=item('a');a.image=null;
 assert.equal(navigationSummary([a,b]).topics.defence.featured?.slug,'a');
 assert.equal(primaryNav(topics,navigationSummary([]))[0].columns?.[0].count,0);
 assert.deepEqual(navigationSummary([]),{total:0,topics:{}});
});
const now=Date.parse('2026-10-28T12:00:00Z');
const expired={id:'id',createdAt:new Date(now-86400001),attempts:8,nextAttemptAt:new Date(now),sentAt:null,deliveryState:'failed',lastError:'expired before delivery',providerId:null};
test('only terminal expired, unsent, unaccepted mail can be reviewed',()=>{
 assert.equal(canResolveExpiredMail(expired,now),true);
 for(const patch of [{attempts:7},{lastError:'provider rejected'},{deliveryState:'bounced'},{sentAt:new Date(now)},{providerId:'accepted'},{createdAt:new Date(now-86400000)},{createdAt:new Date(now+1)}])assert.equal(canResolveExpiredMail({...expired,...patch},now),false,JSON.stringify(patch));
});
test('mail review revision detects delivery and lease changes without carrying private message content',()=>{
 const revision=mailFailureRevision(expired);assert.match(revision,/^[a-f0-9]{64}$/);
 for(const patch of [{attempts:9},{deliveryState:'delivered'},{lastError:'another failure'},{sentAt:new Date(now)},{providerId:'accepted'},{nextAttemptAt:new Date(now+1)},{createdAt:new Date(now)},{id:'other'}])assert.notEqual(mailFailureRevision({...expired,...patch}),revision);
 assert.equal(mailFailureRevision({...expired,body:'private link'} as typeof expired),revision);
});
