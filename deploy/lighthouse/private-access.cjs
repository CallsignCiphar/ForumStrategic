// Optional private audit transport; credentials never enter config/reports/URLs.
const fs=require('node:fs');
exports.access=origin=>{
 if(!process.env.PSF_STAGING_ACCESS_FILE)return null;
 if(origin!=='https://staging.forumstrategic.com')throw Error('private_audit_origin_forbidden');
 let fd;
 try{
  fd=fs.openSync(process.env.PSF_STAGING_ACCESS_FILE,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  const stat=fs.fstatSync(fd);
  if(!stat.isFile()||stat.uid!==process.getuid()||(stat.mode&0o077)||stat.size>65536)throw Error('private_audit_file_permissions');
  const source=fs.readFileSync(fd,'utf8'),value=label=>{
   const match=source.match(new RegExp('^'+label+':\\s*(.+)$','m'));
   if(!match)throw Error('private_audit_credentials_unavailable');
   return match[1].trim().replace(/^`|`$/g,'');
  };
  return{username:value('Username'),password:value('Password')};
 }catch{throw Error('private_audit_access_unavailable');}finally{if(fd!==undefined)fs.closeSync(fd);}
};
