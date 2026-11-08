// Only the isolated staging release may run this gate. No credentials or optional consent.
const config=JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}');
if(config.environment!=='staging')throw Error('Lighthouse gate requires staging');
// Reuse the approved exact-resource/custom-host guard; this never accepts production.
const {planRelease}=require('../coolify/release.mjs');
const plan=planRelease(config,process.env.RELEASE_SHA,process.env.RELEASE_BRANCH);
const origin=new URL(plan.apps.find(app=>app.kind==='website').url);
const privateTransport=process.env.PSF_STAGING_ACCESS_FILE?{
 puppeteerScript:require('node:path').relative(process.cwd(),require.resolve('./private-auth.cjs')),
 puppeteerLaunchOptions:{args:['--headless','--disable-dev-shm-usage']},
}:{};
if(process.env.PSF_STAGING_ACCESS_FILE)require('./private-access.cjs').access(origin.origin);
module.exports={ci:{
 collect:{...privateTransport,numberOfRuns:3,url:['/','/articles/the-story-of-the-blown-up-generation-2','/topics/defence','/global-watch'].map(path=>origin.origin+path),settings:{formFactor:'mobile',throttlingMethod:'simulate',onlyCategories:['performance','accessibility','best-practices','seo'],chromeFlags:'--headless --disable-dev-shm-usage'}},
 assert:{assertions:{
  'categories:performance':['error',{minScore:0.9,aggregationMethod:'median'}],
  'categories:accessibility':['error',{minScore:1,aggregationMethod:'pessimistic'}],
  'first-contentful-paint':['error',{maxNumericValue:1800,aggregationMethod:'median'}],
  'largest-contentful-paint':['error',{maxNumericValue:2500,aggregationMethod:'median'}],
  'cumulative-layout-shift':['error',{maxNumericValue:0.1,aggregationMethod:'pessimistic'}],
  'total-blocking-time':['error',{maxNumericValue:200,aggregationMethod:'median'}],
  'errors-in-console':['error',{minScore:1,aggregationMethod:'pessimistic'}],
  // Indexability intentionally fails before launch. Gate the independently fixable SEO audits.
  ...Object.fromEntries(['document-title','meta-description','http-status-code','link-text','crawlable-anchors','robots-txt','canonical','hreflang','image-alt'].map(id=>[id,['error',{minScore:1,aggregationMethod:'pessimistic'}]])),
 }},
 upload:{target:'filesystem',outputDir:'.lighthouseci/reports'},
}};
