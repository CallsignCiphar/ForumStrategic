/** Gallery desk publishing: gallery.write_direct holders upload and publish under a PSF credit, in the owned disposable database only. */
import assert from 'node:assert/strict';
import {assertIsolatedPlatformTarget} from './isolated-platform-target.mts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve('package.json'));
const {Pool}=require('pg'),sharp=require('sharp');
assertIsolatedPlatformTarget(process.env.DATABASE_URL);
const db=new Pool({connectionString:process.env.DATABASE_URL}),users:string[]=[],roles:string[]=[];
const marker='gal-desk-'+Date.now(),testIp='127.68.'+Math.floor(Math.random()*250)+'.'+Math.floor(Math.random()*250);let checks=0;
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const {processGalleryPublications}=await import('../backend/src/server/gallery-publisher');
async function request(p:string,status:number,token='',method='GET',data?:unknown){
 const multi=data instanceof FormData;
 const response=await fetch('http://localhost:4000/v1'+p,{method,headers:{Origin:'http://www.localhost:3001','x-forwarded-for':testIp,...token?{Authorization:'Bearer '+token}:{},...data&&!multi?{'Content-Type':'application/json'}:{}},body:data?multi?data:JSON.stringify(data):undefined,signal:AbortSignal.timeout(60000)});
 const value=await response.json().catch(()=>null);assert.equal(response.status,status,`${method} ${p}: ${value?.error?.message||response.status}`);checks++;return value;
}
async function fixture(permissions:string[],withProfile=false){
 const id=randomUUID(),roleId=randomUUID(),email=marker+'-'+users.length+'@example.invalid',token=randomBytes(32).toString('base64url'),slug=marker+'-p'+users.length;users.push(id);roles.push(roleId);
 await db.query('insert into users(id,email,password_hash,name,email_verified_at,mfa_enabled) values($1,$2,$3,$4,now(),true)',[id,email,'!','Gallery desk tester '+users.length]);
 if(withProfile)await db.query('insert into profiles(user_id,slug,display_name,is_public) values($1,$2,$3,false)',[id,slug,'Desk Tester Profile']);
 await db.query('insert into platform_roles(id,key,name,permissions,rank) values($1,$2,$2,$3,2)',[roleId,marker+'-'+users.length,permissions]);
 await db.query('insert into platform_role_grants(user_id,role_id) values($1,$2)',[id,roleId]);
 await db.query("insert into sessions(user_id,token_hash,expires_at,idle_expires_at,mfa_passed) values($1,$2,now()+interval '1 hour',now()+interval '1 hour',true)",[id,sha(token)]);
 return {id,email,token,slug,roleId};
}
const image=(colour:string)=>sharp({create:{width:1400,height:900,channels:3,background:colour}}).jpeg({quality:85}).toBuffer();
const category=(await db.query("select id from taxonomy_categories where kind='gallery_category' and active and deleted_at is null and merged_into_id is null order by name limit 1")).rows[0]?.id;
assert.ok(category,'The disposable database needs one gallery category.');
const details=(title:string,extra:Record<string,unknown>={})=>({title,caption:'A desk photograph for the isolated gallery check.',categoryId:category,location:'Islamabad, Pakistan',takenOn:'2026-11-01',tags:[marker],alt:'A plain colour field used only in a gallery desk test',metaTitle:'',metaDescription:'',...extra});
async function form(colour:string,metadata:unknown){const data=new FormData();data.set('file',new Blob([await image(colour)],{type:'image/jpeg'}),'photograph.jpg');data.set('kind','gallery-photo');data.set('uploadId',randomUUID());data.set('alt','Private gallery draft');data.set('credit','PSF');data.set('metadata',JSON.stringify(metadata));return data;}
try{
 const desk=await fixture(['gallery.write_direct','gallery.view_all','gallery.edit_any','gallery.publish'],true);
 const photographer=await fixture(['gallery.submit']);
 const peer=await fixture(['gallery.view_all','gallery.decide','gallery.publish']);

 // Only a write_direct holder reaches the desk route.
 await request('/admin/gallery/desk',401,'','POST',await form('#135e3c',details('Desk denied anonymous '+marker)));
 await request('/admin/gallery/desk',403,photographer.token,'POST',await form('#145e3c',details('Desk denied photographer '+marker)));
 await request('/admin/gallery/desk',403,peer.token,'POST',await form('#155e3c',details('Desk denied peer '+marker)));

 // A desk upload is approved by its own uploader, with no declarations, and credited to PSF by default.
 const one=await request('/admin/gallery/desk',201,desk.token,'POST',await form('#165e3c',details('Desk photograph '+marker+' one')));
 const row=(await db.query('select * from gallery_photos where id=$1',[one.id])).rows[0];
 assert.equal(row.status,'approved');assert.equal(row.desk_credit,'PSF');assert.equal(row.decided_by,desk.id);assert.equal(row.owner_id,desk.id);assert.equal(row.approved_version,row.version);assert.ok(row.declarations.desk);assert.equal(row.declarations.agreementVersion,undefined);checks++;
 assert.equal((await db.query("select count(*)::int n from gallery_reviews where photo_id=$1 and action='desk_publish'",[row.id])).rows[0].n,1);
 assert.equal((await db.query("select count(*)::int n from gallery_monthly_quota where user_id=$1",[desk.id])).rows[0].n,0);checks++;

 // The publisher publishes it with the PSF credit and no photographer profile link.
 await processGalleryPublications();
 const live=(await db.query('select * from gallery_photos where id=$1',[row.id])).rows[0];
 assert.equal(live.status,'published',String(live.last_error));assert.equal(live.credit_name,'PSF');assert.ok(live.published_at);checks++;
 const card=await request('/gallery/photos/'+live.slug,200);const photo=card.photo;
 assert.equal(photo.photographer.slug,null);assert.equal(photo.photographer.name,'PSF');checks++;
 const directory=await request('/gallery/photographers',200);
 assert.ok(!directory.items.some((item:{slug:string})=>item.slug===desk.slug),'A desk photograph must not create a photographer entry.');checks++;
 await request('/photographers/'+desk.slug,404);

 // A custom credit is kept after whitespace is tidied.
 const two=await request('/admin/gallery/desk',201,desk.token,'POST',await form('#c0392b',details('Desk photograph '+marker+' two',{deskCredit:'  Pakistan   Strategic Forum Desk '})));
 const twoId=two.id;
 assert.equal((await db.query('select desk_credit from gallery_photos where id=$1',[twoId])).rows[0].desk_credit,'Pakistan Strategic Forum Desk');checks++;
 await processGalleryPublications();
 assert.equal((await db.query('select credit_name from gallery_photos where id=$1',[twoId])).rows[0].credit_name,'Pakistan Strategic Forum Desk');checks++;

 // Owner decision of 10 December 2026: a desk publisher can correct the credit after publishing. The photograph is re-framed and published again.
 const credited=(await db.query('select version from gallery_photos where id=$1',[row.id])).rows[0].version;
 await request('/admin/gallery/'+row.id+'/actions',403,peer.token,'POST',{action:'edit_credit',version:credited,credit:'Someone Else'});
 await request('/admin/gallery/'+row.id+'/actions',403,photographer.token,'POST',{action:'edit_credit',version:credited,credit:'Someone Else'});
 await request('/admin/gallery/'+row.id+'/actions',400,desk.token,'POST',{action:'edit_credit',version:credited,credit:'PSF'});
 await request('/admin/gallery/'+row.id+'/actions',400,desk.token,'POST',{action:'edit_credit',version:credited,credit:'A'});
 await request('/admin/gallery/'+row.id+'/actions',200,desk.token,'POST',{action:'edit_credit',version:credited,credit:'PSF Photo Desk'});
 const recredit=(await db.query('select status,desk_credit,decided_by from gallery_photos where id=$1',[row.id])).rows[0];
 assert.equal(recredit.status,'approved');assert.equal(recredit.desk_credit,'PSF Photo Desk');assert.equal(recredit.decided_by,desk.id);checks++;
 await processGalleryPublications();
 const recredited=(await db.query('select status,credit_name,last_error from gallery_photos where id=$1',[row.id])).rows[0];
 assert.equal(recredited.status,'published',String(recredited.last_error));assert.equal(recredited.credit_name,'PSF Photo Desk');checks++;
 assert.equal((await request('/gallery/photos/'+live.slug,200)).photo.photographer.name,'PSF Photo Desk');checks++;

 // Owner decision of 10 December 2026: an admin who holds the decision permissions decides their own photograph.
 const legalVersions=await request('/platform/legal-versions',200),declarations={ownWork:true,noSensitiveContent:true,licenceToPublish:true,contributorAgreement:true};
 const own=await fixture(['gallery.submit','gallery.view_all','gallery.decide','gallery.publish','gallery.deactivate'],true);
 async function ownPhoto(colour:string,title:string){
  const made=await request('/me/photos',201,own.token,'POST',await form(colour,details(title)));
  const draft=(await request('/me/photos/'+made.id,200,own.token)).photo;
  await request('/me/photos/'+made.id+'/actions',200,own.token,'POST',{action:'submit',version:draft.version,declarations,legalVersions});
  return {id:made.id,version:(await request('/admin/gallery/'+made.id,200,own.token)).photo.version};
 }
 const mine=await ownPhoto('#7a3e9d','Own photograph approved '+marker);
 await request('/admin/gallery/'+mine.id+'/actions',403,photographer.token,'POST',{action:'approve',version:mine.version});
 await request('/admin/gallery/'+mine.id+'/actions',200,own.token,'POST',{action:'approve',version:mine.version});
 await processGalleryPublications();
 const mineLive=(await db.query('select status,last_error,decided_by,owner_id from gallery_photos where id=$1',[mine.id])).rows[0];
 assert.equal(mineLive.status,'published',String(mineLive.last_error));assert.equal(mineLive.decided_by,own.id);assert.equal(mineLive.owner_id,own.id);checks++;
 const rejected=await ownPhoto('#3e9d7a','Own photograph rejected '+marker);
 await request('/admin/gallery/'+rejected.id+'/actions',200,own.token,'POST',{action:'reject',version:rejected.version,note:'Not suitable for publication.',reasonCode:'quality'});
 assert.equal((await db.query('select status from gallery_photos where id=$1',[rejected.id])).rows[0].status,'rejected');checks++;

 // Details are still validated, and the contributor route never accepts a desk credit.
 await request('/admin/gallery/desk',400,desk.token,'POST',await form('#185e3c',details('Desk no caption '+marker,{caption:''})));
 await request('/admin/gallery/desk',400,desk.token,'POST',await form('#195e3c',details('Desk submit flag '+marker,{submit:true})));
 await request('/admin/gallery/desk',400,desk.token,'POST',await form('#1a5e3c',details('Desk short credit '+marker,{deskCredit:'A'})));
 await request('/me/photos',400,photographer.token,'POST',await form('#1b5e3c',details('Contributor credit '+marker,{deskCredit:'PSF'})));checks++;

 // The same image cannot be desk-published twice by the same uploader.
 await request('/admin/gallery/desk',409,desk.token,'POST',await form('#165e3c',details('Desk photograph '+marker+' repeat')));

 // The permission is rechecked at publication time: without it the photograph stays approved.
 const three=await request('/admin/gallery/desk',201,desk.token,'POST',await form('#2b5fc0',details('Desk photograph '+marker+' three')));
 const threeId=three.id;
 await db.query("update platform_roles set permissions=array_remove(permissions,'gallery.write_direct') where id=$1",[desk.roleId]);
 await processGalleryPublications();
 const held=(await db.query('select status from gallery_photos where id=$1',[threeId])).rows[0];
 assert.notEqual(held.status,'published');checks++;

 console.log(JSON.stringify({passed:true,checks}));
}finally{
 for(const id of users){
  await db.query('delete from gallery_reviews where photo_id in(select id from gallery_photos where owner_id=$1)',[id]);
  await db.query('delete from gallery_photos where owner_id=$1',[id]);
  await db.query('delete from gallery_monthly_quota where user_id=$1',[id]);
  await db.query('delete from notifications where user_id=$1',[id]);
  await db.query('delete from profiles where user_id=$1',[id]);
  await db.query('delete from sessions where user_id=$1',[id]);await db.query('delete from platform_role_grants where user_id=$1',[id]);await db.query('delete from users where id=$1',[id]);
 }
 for(const id of roles)await db.query('delete from platform_roles where id=$1',[id]);
 await db.end();
}
