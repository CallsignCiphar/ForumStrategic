// Only the isolated staging release may run this gate. No credentials or optional consent.
const config=JSON.parse(process.env.PSF_RELEASE_CONFIG||'{}');
if(config.environment!=='staging')throw Error('Lighthouse gate requires staging');
const origin=new URL(config.apps?.website?.url||'');
if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||origin.hostname==='forumstrategic.com'||origin.hostname.endsWith('.forumstrategic.com'))throw Error('An isolated HTTPS staging origin is required');
module.exports={ci:{
 collect:{numberOfRuns:3,url:['/','/articles/the-story-of-the-blown-up-generation-2','/topics/defence','/global-watch'].map(path=>origin.origin+path),settings:{formFactor:'mobile',throttlingMethod:'simulate',onlyCategories:['performance','accessibility','best-practices','seo'],chromeFlags:'--headless --disable-dev-shm-usage'}},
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
