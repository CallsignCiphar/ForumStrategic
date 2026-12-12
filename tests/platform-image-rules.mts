import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {writeFile} from 'node:fs/promises';
import {IMAGE_RULES,imageAccept,imageRuleHint,cropFromControls,isImageKind,type ImageKind,type ImageRule} from '../shared/image-rules.ts';
import {prepareImage,parseImageEdits,ImageEditInput} from '../backend/src/server/image-processing.ts';
import {HttpError} from '../backend/src/server/http.ts';
const require=createRequire(import.meta.url),sharp=require('../backend/node_modules/sharp');let checks=0;
const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;},yes=(v:unknown)=>{assert.ok(v);checks++;};
async function fail(task:()=>Promise<unknown>,status=400,part=''){try{await task();assert.fail('Expected rejection');}catch(e){assert.ok(e instanceof HttpError);eq(e.status,status);if(part)yes(e.message.includes(part));}}
const file=(data:Buffer,name='image.png',type='application/octet-stream')=>new File([new Uint8Array(data)],name,{type});
async function png(width:number,height:number){return sharp({create:{width,height,channels:4,background:'#387056'}}).png().toBuffer();}
assert.ok(process.env.CLAMD_HOST,'Use the local scanner for image acceptance');
for(const [key,spec] of Object.entries(IMAGE_RULES)){
 const rule:ImageRule=spec,kind=key as ImageKind;yes(isImageKind(key));yes(imageAccept(rule).startsWith('image/'));yes(imageRuleHint(rule).includes(rule.strict?'Minimum':'Any size is accepted'));yes(imageRuleHint(rule).includes('up to'));
 const width=rule.recommended.width,height=rule.recommended.height||Math.max(200,rule.minimum.height),image=await png(width,height),r=await prepareImage(file(image),kind);
 yes(r.width>=rule.minimum.width);yes(r.height>=rule.minimum.height);eq(r.mime,'image/png');const meta=await sharp(r.bytes).metadata();eq(meta.exif,undefined);eq(meta.icc,undefined);
 await fail(()=>prepareImage(file(Buffer.alloc(rule.maxBytes+1)),kind),400,'or smaller');
 if(!rule.vector)await fail(()=>prepareImage(file(awaitableSvg()),kind),400,'SVG');
}
function awaitableSvg(){return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#04411f"/></svg>');}
eq(isImageKind('__proto__'),false);eq(isImageKind('constructor'),false);eq(isImageKind('wrong'),false);
const square=await png(1200,1200);
const free=await prepareImage(file(square),'card');eq([free.width,free.height],[1200,1200]);const cropped=await prepareImage(file(square),'card',{crop:{x:0,y:200,width:1200,height:800},focalPoint:{x:0,y:1}});eq([cropped.width,cropped.height],[1200,800]);eq(cropped.edits.focalPoint,{x:0,y:1});
await fail(()=>prepareImage(file(square),'card',{crop:{x:1000,y:0,width:1200,height:800}}),400,'outside');const small=await prepareImage(file(square),'card',{crop:{x:0,y:0,width:600,height:400}});eq([small.width,small.height],[600,400]);const tiny=await prepareImage(file(await png(800,600)),'card');eq([tiny.width,tiny.height],[800,600]);
await fail(async()=>prepareImage(file(await png(1000,500)),'share'),400,'Minimum is 1200');await fail(()=>prepareImage(file(square),'share'),400,'1200:630');await fail(async()=>prepareImage(file(await png(300,300)),'favicon'),400,'Minimum is 512');
await fail(async()=>prepareImage(file(await png(20,20)),'card'),400,'Minimum is 48');
for(const bad of [{crop:{x:-1,y:0,width:1,height:1}},{rotation:45},{focalPoint:{x:1.1,y:.5}},{crop:{x:0,y:0,width:1.5,height:1}},{crop:{x:0,y:0,width:0,height:1}},{unknown:true}])eq(ImageEditInput.safeParse(bad).success,false);
for(const raw of ['{','x'.repeat(1001),JSON.stringify({rotation:45}),JSON.stringify({crop:{x:0,y:0,width:1,height:1,extra:true}})]){try{parseImageEdits(raw);assert.fail('Invalid edits accepted');}catch(e){yes(e instanceof HttpError);}}
eq(parseImageEdits(null),{});eq(parseImageEdits('{"rotation":90}'),{rotation:90});
await fail(()=>prepareImage(file(Buffer.from('not an image')),'body'));await fail(()=>prepareImage(file(Buffer.from('')),'body'));
const webp=await sharp(square).webp().toBuffer();await fail(()=>prepareImage(file(webp),'share'),400,'Use JPEG, PNG');
const svg=await prepareImage(file(awaitableSvg(),'logo.svg'),'logo');eq(svg.mime,'image/svg+xml');yes(svg.bytes.toString().includes('<svg'));const icon=await prepareImage(file(awaitableSvg(),'icon.svg'),'topic-icon');eq([icon.width,icon.height,icon.mime],[96,96,'image/png']);
for(const value of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>','<svg xmlns="http://www.w3.org/2000/svg"><image href="file:///etc/passwd"/></svg>','<!-- prefix --><svg xmlns="http://www.w3.org/2000/svg"><script>bad</script></svg>'])await fail(()=>prepareImage(file(Buffer.from(value)),'logo'));
await fail(()=>prepareImage(file(awaitableSvg()),'logo',{rotation:90}),400,'geometry');
// Collaborator logos: any size, optional round or rounded shape, SVG drawn to PNG only when cropped or shaped.
const wide=await png(600,200);const round=await prepareImage(file(wide,'logo.png'),'collaborator-logo',{crop:{x:200,y:0,width:200,height:200},shape:'circle'});eq(round.mime,'image/png');eq([round.width,round.height],[200,200]);
const rawRound=await sharp(round.bytes).ensureAlpha().raw().toBuffer();eq(rawRound[3],0);eq(rawRound[(100*200+100)*4+3],255);
const keepSvg=await prepareImage(file(awaitableSvg(),'logo.svg'),'collaborator-logo');eq(keepSvg.mime,'image/svg+xml');
const shapedSvg=await prepareImage(file(awaitableSvg(),'logo.svg'),'collaborator-logo',{crop:{x:0,y:0,width:256,height:256},shape:'rounded'});eq(shapedSvg.mime,'image/png');yes(shapedSvg.width>=256);
await fail(()=>prepareImage(file(wide),'card',{shape:'circle'}),400,'shaped');
// EXIF orientation and user rotation are both applied before source-pixel cropping.
const raw=Buffer.alloc(400*200*3);for(let y=0;y<200;y++)for(let x=0;x<400;x++){const n=(y*400+x)*3;raw[n]=x<200?240:0;raw[n+2]=x<200?0:240;}
const source=sharp(raw,{raw:{width:400,height:200,channels:3}}),oriented=await source.clone().jpeg().withMetadata({orientation:6}).toBuffer();
for(const [data,rotation] of [[oriented,0],[await source.png().toBuffer(),90]] as const){const result=await prepareImage(file(data),'profile',{rotation,crop:{x:0,y:0,width:200,height:200}});eq([result.sourceWidth,result.sourceHeight,result.width,result.height],[200,400,200,200]);const decoded=await sharp(result.bytes).raw().toBuffer();yes(decoded[0]>200&&decoded[2]<30);eq((await sharp(result.bytes).metadata()).exif,undefined);}
const tall=await prepareImage(file(await png(800,4000)),'body');eq([tall.width,tall.height],[800,4000]);
const frames=Buffer.alloc(800*800*3);for(let i=0;i<frames.length;i+=3){frames[i]=i<frames.length/2?220:0;frames[i+1]=i<frames.length/2?0:220;}
const animation=await sharp(frames,{raw:{width:800,height:800,channels:3,pageHeight:400}}).gif({delay:[100,200],loop:0}).toBuffer();eq((await sharp(animation,{animated:true}).metadata()).pages,2);const preserved=await prepareImage(file(animation),'body');eq(preserved.animated,true);eq((await sharp(preserved.bytes,{animated:true}).metadata()).pages,2);await fail(()=>prepareImage(file(animation),'body',{rotation:180}),400,'cannot be cropped or rotated');
const animatedWebp=await sharp(animation,{animated:true}).webp().toBuffer();await fail(()=>prepareImage(file(animatedWebp),'profile'),400,'still image');
for(const ratio of [1,3/2,16/9,12/5,620/877])for(const zoom of [1,1.5,3])for(const x of [0,50,100]){const c=cropFromControls(2400,1800,ratio,zoom,x,100-x);yes(c.x>=0&&c.y>=0&&c.x+c.width<=2400&&c.y+c.height<=1800);yes(Math.abs(c.width-c.height*ratio)<=Math.max(1,ratio));}
const prior=process.env.CLAMD_HOST;try{delete process.env.CLAMD_HOST;await fail(()=>prepareImage(file(square),'profile'),503,'scanning');}finally{process.env.CLAMD_HOST=prior;}
const result={passed:true,checks,checkedAt:new Date().toISOString(),scope:['all16 FRD field rules/format/size/minimums','fixed source-pixel crop bounds/ratio/rotation/focal validation','actual ClamAV scanning and fail-closed unavailable state','EXIF orientation before crop and metadata removal','plain inert SVG/logo versus raster-only fields','tall infographic-style image and bounded animation preservation','keyboard-crop coordinate geometry'],productionChanged:false,remaining:['Integrate shared processing into upload routes and frontend controls','Media version/reference lifecycle and all E02 acceptance gates']};await writeFile('/tmp/psf-image-rules-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
