/** Preserve the existing consented ticker-click metric on the current static newsroom links. */
export function newsroomClickValue(href:string,slug:string,origin:string,contextPath:string){
 if(!['/','/newsroom'].includes(contextPath)||!/^[a-z0-9][a-z0-9-]{0,99}$/.test(slug))return null;
 try{const url=new URL(href,origin);return url.origin===origin&&!url.username&&!url.password&&url.pathname==='/newsroom/'+slug&&!url.search&&!url.hash?slug:null;}catch{return null;}
}
