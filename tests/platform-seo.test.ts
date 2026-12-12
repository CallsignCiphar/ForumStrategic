import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import type {ArticleDetail} from '../backend/contracts/src/index';
import {plainSummary,publicationDescription} from '../shared/publication-seo';
import {publicPageMetadata} from '../frontend/src/lib/public-metadata';
import {listingMetadata,listingCanonicalPath} from '../frontend/src/lib/listing-metadata';
import {articleSchema} from '../frontend/src/lib/schema';
import {metadata as authMetadata} from '../frontend/src/app/(auth)/layout';

const origin=(process.env.SITE_URL||'http://localhost:3001').replace(/\/$/,'');
const base={title:'Latest coverage',description:'Recent reporting and research from PSF.'};
const article={title:'An original publication title '.repeat(6).trim(),summary:'',blocks:[{type:'heading',level:2,text:'Related links'},{type:'image',image:{url:'/image.png'}},{type:'paragraph',text:'Original public reporting about regional security and its implications. This passage belongs to the published article.',html:'Original public reporting.'}],publishedAt:'2020-06-01T08:00:00.000Z',modifiedAt:'2020-06-01T08:00:00.000Z',slug:'original-publication',format:'Analysis',topic:{slug:'defence',name:'Defence'},tags:[],wordCount:500,author:{kind:'desk',slug:'psf-desk',name:'PSF Desk'},image:null} as ArticleDetail;

test('list metadata describes the current collection rather than the parent homepage',()=>{
 const value=listingMetadata('/latest',{},base);
 assert.equal(value.description,base.description);assert.equal(value.openGraph?.title,base.title);assert.equal(value.openGraph?.description,base.description);assert.equal(value.openGraph?.url,origin+'/latest');
 assert.equal(value.twitter?.title,base.title);assert.equal(value.twitter?.description,base.description);assert.ok(value.openGraph?.images);assert.ok(value.twitter?.images);
});
test('pagination has its own title, social metadata and canonical URL',()=>{
 const value=listingMetadata('/latest',{page:'2',utm_source:'newsletter'},base);
 assert.equal(value.title,'Latest coverage | page 2');assert.equal(value.openGraph?.title,value.title);assert.equal(value.twitter?.title,value.title);
 assert.equal(value.alternates?.canonical,origin+'/latest?page=2');assert.equal(value.openGraph?.url,value.alternates?.canonical);
 assert.equal(listingCanonicalPath('/latest',{page:'2',utm_source:'newsletter'}),'/latest?page=2');
 assert.equal(listingMetadata('/latest',{page:'2'},{...base,title:'Latest coverage | page 2'}).title,'Latest coverage | page 2');
});
test('pagination preserves absolute title semantics and editorial SEO overrides',()=>{
 const base={title:{absolute:'Research library'},description:'An editorial search description.',openGraph:{title:'Inherited title',description:'Inherited description'}};
 assert.deepEqual(listingMetadata('/research/papers',{},base).title,{absolute:'Research library'});
 const next=listingMetadata('/research/papers',{page:'2'},base);
 assert.deepEqual(next.title,{absolute:'Research library | page 2'});assert.equal(next.openGraph?.title,'Research library | page 2');assert.equal(next.openGraph?.description,base.description);
});
test('filter, locked-category and invalid-parameter canonical policies stay intact',()=>{
 assert.equal(listingCanonicalPath('/latest',{page:'2',topic:'defence'}),'/latest');
 assert.equal(listingCanonicalPath('/topics/defence',{page:'2',topic:'defence'},{topic:'defence'}),'/topics/defence?page=2');
 assert.equal(listingCanonicalPath('/latest',{page:'1',sort:'newest'}),'/latest');
 for(const params of [{page:'0'},{page:'-1'},{page:'2x'},{page:'0002'},{page:['2','3']},{topic:'defence',country:'PK'}]){
  const value=listingMetadata('/latest',params,base);assert.equal((value.robots as {index:boolean}).index,false);assert.equal(value.alternates?.canonical,origin+'/latest');
 }
});
test('explicit branding, share artwork and private/preview robots are preserved',()=>{
 const value=publicPageMetadata('/research',{title:{absolute:'PSF Research'},description:'Original scholarship.',robots:{index:false,follow:false},openGraph:{siteName:'PSF Research',images:[{url:origin+'/own-image.jpg'}]},twitter:{site:'@confirmed'}});
 assert.deepEqual(value.title,{absolute:'PSF Research'});assert.equal(value.openGraph?.siteName,'PSF Research');assert.deepEqual(value.openGraph?.images,[{url:origin+'/own-image.jpg'}]);
 assert.equal(value.twitter?.title,'PSF Research');assert.deepEqual(value.twitter?.images,value.openGraph?.images);assert.deepEqual(value.robots,{index:false,follow:false});
});
test('authentication pages stay noindex regardless of future public launch configuration',()=>{
 const before=process.env.ALLOW_INDEXING;
 try{for(const flag of ['false','true']){process.env.ALLOW_INDEXING=flag;assert.deepEqual(authMetadata.robots,{index:false,follow:false});}}
 finally{if(before===undefined)delete process.env.ALLOW_INDEXING;else process.env.ALLOW_INDEXING=before;}
});
test('missing descriptions use the existing article body without headings or invented copy',()=>{
 assert.match(publicationDescription(article),/^Original public reporting about regional security/);
 assert.ok(!publicationDescription(article).includes('Related links'));
 assert.equal(publicationDescription({...article,seo:{description:'An editorial search description.'}}),'An editorial search description.');
 assert.equal(publicationDescription({...article,summary:'A retained original summary.'}),'A retained original summary.');
 assert.equal(publicationDescription({...article,title:'A retained publication title',blocks:[]}), 'A retained publication title');
 assert.equal(publicationDescription({...article,seo:{description:'   '},summary:'   '}),publicationDescription(article));
});
test('descriptions normalize entities/markup and do not split Unicode characters',()=>{
 assert.equal(plainSummary('<p>Defence &amp; security&nbsp; &#x1F1F5;&#x1F1F0;</p>'),'Defence & security 🇵🇰');
 assert.equal(publicationDescription({...article,summary:'<p>Defence &amp; security.</p>'}),'Defence & security.');
 const value=publicationDescription({...article,summary:'😀'.repeat(200)});assert.equal(Array.from(value).length,158);assert.ok(!value.includes('\ufffd'));assert.ok(value.endsWith('…'));
 const words=publicationDescription({...article,summary:'Existing published article text '.repeat(20)});assert.ok(Array.from(words).length<=160);assert.ok(words.endsWith('…'));assert.ok(!words.includes('<'));
});
test('article structured data retains the complete headline and original publication date',()=>{
 const value=articleSchema(article);assert.equal(value.headline,article.title);assert.equal(value.datePublished,'2020-06-01T08:00:00.000Z');assert.equal(value.dateModified,article.modifiedAt);
 assert.equal(value.description,publicationDescription(article));assert.equal(value.url,origin+'/articles/original-publication');assert.equal(value.publisher['@id'],origin+'/#organization');
});

test('staging collects SEO and gates actionable audits while retaining the noindex exception',()=>{
 const keys=['PSF_RELEASE_CONFIG','RELEASE_SHA','RELEASE_BRANCH'],saved=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 const require=createRequire(import.meta.url),path=require.resolve('../deploy/lighthouse/lighthouserc.cjs');
 try{
  process.env.PSF_RELEASE_CONFIG=JSON.stringify({environment:'staging',environmentId:7,database:'psf_staging',databaseResourceUuid:'unitstagingdb',volumes:['psf-staging-articles','psf-staging-media'],archiveRows:421,coolifyApi:'https://coolify.example.invalid/api/v1',apps:Object.fromEntries(['api','portal','cms','website'].map((kind,i)=>[kind,{uuid:'unitapplication'+i,url:'https://'+kind+'.psf-staging.example.invalid'}]))});
  process.env.RELEASE_SHA='a'.repeat(40);process.env.RELEASE_BRANCH='staging';delete require.cache[path];
  const config=require(path).ci;
  assert.equal(config.collect.numberOfRuns,3);assert.ok(config.collect.settings.onlyCategories.includes('seo'));
  for(const id of ['document-title','meta-description','http-status-code','link-text','crawlable-anchors','robots-txt','canonical','hreflang','image-alt'])assert.deepEqual(config.assert.assertions[id],['error',{minScore:1,aggregationMethod:'pessimistic'}]);
  assert.equal(config.assert.assertions['categories:seo'],undefined);assert.equal(config.assert.assertions['is-crawlable'],undefined);
 }finally{delete require.cache[path];for(const key of keys){if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key];}}
});
