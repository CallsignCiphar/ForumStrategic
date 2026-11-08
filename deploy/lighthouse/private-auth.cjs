const assert=require('node:assert/strict');
const {access}=require('./private-access.cjs');
module.exports=async(browser,{url})=>{
 const origin='https://staging.forumstrategic.com';assert.equal(new URL(url).origin,origin);
 const credentials=access(origin);assert.ok(credentials,'Private access file required');
 // Native HTTP auth cache is origin-scoped. This temporary page cannot request
 // another origin. Lighthouse retains its normal cache/storage clearing.
 const page=await browser.newPage();
 try{
  await page.setRequestInterception(true);
  page.on('request',request=>new URL(request.url()).origin===origin?request.continue():request.abort());
  await page.authenticate(credentials);
  const response=await page.goto(origin+'/robots.txt',{waitUntil:'networkidle0',timeout:30000});
  assert.equal(response.status(),200);assert.equal(new URL(response.url()).origin,origin);
  assert.match(await response.text(),/^Disallow:\s*\/\s*$/m);
 }finally{await page.close();}
};
