import {mostRead} from '@/server/readership';
import {error,json,preflight} from '@/lib/http';
export const dynamic='force-dynamic';
export const GET=async(req:Request)=>{
 const params=new URL(req.url).searchParams,topic=params.get('topic')||undefined,subtopic=params.get('subtopic')||undefined,kind=params.get('kind')||undefined,category=params.get('category')||undefined;
 for(const [name,value] of [['topic',topic],['subtopic',subtopic]] as const){
  if(params.getAll(name).length>1||value&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)||value.length>100))return error(req,400,'validation','Choose a valid '+name+'.',name);
 }
 if(params.getAll('kind').length>1||kind&&!['article','report','research'].includes(kind))return error(req,400,'validation','Choose a valid publication kind.','kind');
 if(params.getAll('category').length>1||category&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(category)||category.length>201))return error(req,400,'validation','Choose a valid category.','category');
 if(category&&kind!=='report'&&kind!=='research')return error(req,400,'validation','Choose reports or research before a category.','kind');
 if(subtopic&&!topic)return error(req,400,'validation','Choose a topic before a subtopic.','topic');
 return json(req,{items:await mostRead(5,{topic,subtopic,kind:kind as 'article'|'report'|'research'|undefined,category})},{maxAge:0});
};
export function OPTIONS(req:Request){return preflight(req);}
