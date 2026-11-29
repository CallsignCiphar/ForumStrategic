import {bad} from './http';
import {tagSnapshot} from './taxonomy-tags';
import {taxonomySnapshot} from './taxonomy';
const day=86400000,PKT=5*3600000;
function date(value:string,field:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw bad("Choose a valid date.",field);return Date.parse(value+"T00:00:00+05:00");}
function text(p:URLSearchParams,key:string,max:number){const value=(p.get(key)||"").trim();if(value.length>max)throw bad(`Use ${max} characters or fewer.`,key);return value;}
export async function browseQuery(p:URLSearchParams,search=false){
 const now=new Date(),q=text(p,"q",120).toLowerCase(),kind=text(p,"kind",20),type=text(p,"type",60),institution=text(p,"institution",200),country=text(p,"country",2).toUpperCase(),year=text(p,"year",4),range=text(p,"range",10)||(p.has("from")||p.has("to")?"custom":"all");
 const tags=await tagSnapshot(),rawTag=text(p,"tag",80),tag=rawTag?tags.resolve(rawTag):null;
 const author=text(p,"author",100),sort=p.get("sort")|| (search&&q?"relevance":"latest");
 if(kind&&!["article","report","research","newsroom"].includes(kind))throw bad("Choose a valid content type.","kind");
 if(country&&!/^[A-Z]{2}$/.test(country))throw bad("Choose a valid country.","country");
 if(year&&(!/^\d{4}$/.test(year)||Number(year)<1000))throw bad("Choose a valid publication year.","year");
 if(!["all","1","7","30","90","365","custom"].includes(range))throw bad("Choose a valid date range.","range");
 if(!(search?["latest","newest","oldest","relevance","most-read"]:["latest"]).includes(sort))throw bad("Choose a valid sort order.","sort");
 let from=range==="custom"?date(p.get("from")||"","from"):range==="all"?null:Date.parse(new Date(now.getTime()+PKT).toISOString().slice(0,10)+"T00:00:00+05:00")-(Number(range)-1)*day;
 let to=range==="custom"?date(p.get("to")||"","to")+day:null;
 if(from!==null&&to!==null&&from>=to)throw bad("The end date must be on or after the start date.","to");
 if(year){const start=date(year+"-01-01","year"),end=start+(new Date(Number(year),1,29).getMonth()===1?366:365)*day;from=Math.max(from??start,start);to=Math.min(to??end,end);}
 const taxonomy=await taxonomySnapshot(),rawTopic=text(p,"topic",80),rawSub=text(p,"subtopic",80),category=text(p,"category",180);
 if(rawTopic&&!taxonomy.resolve("/topics/"+rawTopic))throw bad("Choose a valid topic.","topic");
 if(rawSub&&(!rawTopic||!taxonomy.resolve("/topics/"+rawTopic+"/"+rawSub)))throw bad("Choose a subtopic within the selected topic.","subtopic");
 const classified=taxonomy.classification(rawTopic,rawSub),topic=rawTopic?classified.slug:"",subtopic=rawSub?classified.subtopic?.slug||"":"";
 const target=category&&(kind==="report"||kind==="research")?taxonomy.section(kind,category):null;
 if(category&&!target)throw bad("Choose a category for this collection.","category");
 return {now,q,kind,type:taxonomy.labelName(type),institution,country,year,range,tags,rawTag,tag,author,sort,from,to,taxonomy,topic,subtopic,target,category};
}
