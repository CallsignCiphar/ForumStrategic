/** Idempotent, explicit owner configuration; never overwrites another configured channel. */
import {readFile} from 'node:fs/promises';
import {eq,sql} from 'drizzle-orm';
import {db,pool,schema} from './client';
import {readConfig,CONFIG_DEFAULTS} from '../server/platform-config';
import {socialConfiguration,SocialChannels} from '../server/social';
import {appendAudit} from '../server/audit';
const source=JSON.parse(await readFile(new URL('./official-channels.json',import.meta.url),'utf8')) as {verifiedAt:string;source:string;youtube:{id:string;url:string;handle:string};x?:{url:string;handle:string;verifiedAt:string;source:string}};
if(!/^UC[A-Za-z0-9_-]{22}$/.test(source.youtube.id))throw Error('Invalid verified channel ID.');
if(!process.argv.includes('--apply')){console.log('Verified channels:',source.youtube.url,source.x?.url||'','Use --apply to add it without replacing existing settings.');await pool.end();process.exit(0);}
try{const changes=await db.transaction(async tx=>{
 await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-role-management'))`);
 const config=await readConfig('integrations',tx),social=await socialConfiguration(tx),existing=social.channels.find(c=>c.platform==='youtube');
 if(config.value.youtubeChannelId&&config.value.youtubeChannelId!==source.youtube.id)throw Error('Another YouTube channel is already configured; review in Settings before changing it.');
 if(existing&&existing.url!==source.youtube.url)throw Error('Another YouTube profile is already configured; review in CMS before changing it.');
 const changed:string[]=[];
 if(!config.value.youtubeChannelId){const value={...config.value,youtubeChannelId:source.youtube.id};await tx.insert(schema.platformSettings).values({key:'integrations',value,version:config.version+1}).onConflictDoUpdate({target:schema.platformSettings.key,set:{value,version:config.version+1,updatedAt:new Date()}});changed.push('integrations');}
 const existingX=social.channels.find(c=>c.platform==='x');
 if(source.x&&existingX&&existingX.url!==source.x.url)throw Error('Another X profile is already configured; review in CMS before changing it.');
 const additions:Record<string,unknown>[]=[];
 if(!existing)additions.push({platform:'youtube',url:source.youtube.url,handle:source.youtube.handle,description:'Watch videos from Pakistan Strategic Forum’s official YouTube channel.',followers:null,footer:true,utility:true,directory:true,postUrls:[]});
 if(source.x&&!existingX)additions.push({platform:'x',url:source.x.url,handle:source.x.handle,description:'Follow Pakistan Strategic Forum’s official account on X.',followers:null,footer:true,utility:true,directory:true,postUrls:[]});
 if(additions.length){const channels=SocialChannels.parse([...social.channels,...additions]);await tx.insert(schema.platformSettings).values({key:'social_channels',value:channels,version:social.version+1}).onConflictDoUpdate({target:schema.platformSettings.key,set:{value:channels,version:social.version+1,updatedAt:new Date()}});changed.push('social_channels');}
 if(changed.length)await appendAudit(null,{action:'cms.official_channel_configured',targetType:'setting',targetId:'official_channels',after:{channel:source.youtube,source:source.source,verifiedAt:source.verifiedAt,changed}},tx);
 return changed;
});console.log(changes.length?'Configured: '+changes.join(', '):'Already configured; no changes.');}finally{await pool.end();}
