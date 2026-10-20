import {mostRead} from '@/server/readership';
import {error,json,preflight} from '@/lib/http';
export const dynamic='force-dynamic';
export const GET=async(req:Request)=>{
 const params=new URL(req.url).searchParams,topic=params.get('topic')||undefined,subtopic=params.get('subtopic')||undefined;
 for(const [name,value] of [['topic',topic],['subtopic',subtopic]] as const){
  if(params.getAll(name).length>1||value&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)||value.length>100))return error(req,400,'validation','Choose a valid '+name+'.',name);
 }
 if(subtopic&&!topic)return error(req,400,'validation','Choose a topic before a subtopic.','topic');
 return json(req,{items:await mostRead(5,{topic,subtopic})},{maxAge:0});
};
export function OPTIONS(req:Request){return preflight(req);}
