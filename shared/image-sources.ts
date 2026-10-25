/** The optimizer may fetch only explicitly configured PSF API origins. */
export function imageApiOrigins(){
 const configured=[process.env.NEXT_PUBLIC_API_URL,process.env.API_PUBLIC_URL,process.env.API_URL].filter(Boolean) as string[];
 return [...new Set((configured.length?configured:['http://localhost:4000']).map(value=>{
  const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Invalid image API origin');return url.origin;
 }))];
}
export function publicImageSource(value:string):{path:string;version?:string}|null{
 let url:URL;try{url=new URL(value);}catch{return null;}
 if(!imageApiOrigins().includes(url.origin)||url.username||url.password||url.hash)return null;
 if(/^\/media\/(?:posts\/[\w.-]+\/[\w.-]+|catalog\/[\w.-]+)$/.test(url.pathname))return url.search?null:{path:url.pathname};
 if(!/^\/media\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|svg)$/.test(url.pathname))return null;
 const keys=[...url.searchParams.keys()],version=url.searchParams.get('v');
 if(keys.some(key=>key!=='v')||keys.length>1||version!==null&&!/^[1-9][0-9]{0,8}$/.test(version))return null;
 return {path:url.pathname,...version?{version}:{}};
}
