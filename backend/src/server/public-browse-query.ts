import {bad} from './http';
import {tagSnapshot} from './taxonomy-tags';
import {taxonomySnapshot} from './taxonomy';
const day=86400000,PKT=5*3600000;
function date(value:string,field:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw bad("Choose a valid date.",field);return Date.parse(value+"T00:00:00+05:00");}
function text(p:URLSearchParams,key:string,max:number){const value=(p.get(key)||"").trim();if(value.length>max)throw bad(`Use ${max} characters or fewer.`,key);return value;}
/** Multi-select filters arrive as repeated parameters; one value may also carry "|"-separated choices. */
function many(p:URLSearchParams,key:string,max:number){const values=[...new Set(p.getAll(key).flatMap(v=>v.split("|")).map(v=>v.trim()).filter(Boolean))];if(values.length>30)throw bad("Choose 30 options or fewer.",key);if(values.some(v=>v.length>max))throw bad(`Use ${max} characters or fewer.`,key);return values;}
export async function browseQuery(p:URLSearchParams,search=false){
 const now=new Date(),q=text(p,"q",120).toLowerCase(),range=text(p,"range",10)||(p.has("from")||p.has("to")?"custom":"all");
 const kinds=many(p,"kind",20),rawTypes=many(p,"type",60),institutions=many(p,"institution",200),countries=many(p,"country",2).map(v=>v.toUpperCase()),years=many(p,"year",4),authors=many(p,"author",100);
 const tags=await tagSnapshot(),rawTag=text(p,"tag",80),tag=rawTag?tags.resolve(rawTag):null;
 const sort=p.get("sort")|| (search&&q?"relevance":"latest");
 if(kinds.some(kind=>!["article","report","research","newsroom"].includes(kind)))throw bad("Choose a valid content type.","kind");
 if(countries.some(country=>!/^[A-Z]{2}$/.test(country)))throw bad("Choose a valid country.","country");
 if(years.some(year=>!/^\d{4}$/.test(year)||Number(year)<1000))throw bad("Choose a valid publication year.","year");
 if(!["all","1","7","30","90","365","custom"].includes(range))throw bad("Choose a valid date range.","range");
 if(!(search?["latest","newest","oldest","relevance","most-read"]:["latest","oldest","most-read","most-read-30","most-downloaded"]).includes(sort))throw bad("Choose a valid sort order.","sort");
 const from=range==="custom"?date(p.get("from")||"","from"):range==="all"?null:Date.parse(new Date(now.getTime()+PKT).toISOString().slice(0,10)+"T00:00:00+05:00")-(Number(range)-1)*day;
 const to=range==="custom"?date(p.get("to")||"","to")+day:null;
 if(from!==null&&to!==null&&from>=to)throw bad("The end date must be on or after the start date.","to");
 const taxonomy=await taxonomySnapshot(),rawTopics=many(p,"topic",80),rawSubs=many(p,"subtopic",80),rawCategories=many(p,"category",180);
 if(rawTopics.some(topic=>!taxonomy.resolve("/topics/"+topic)))throw bad("Choose a valid topic.","topic");
 if(rawSubs.length&&(rawTopics.length!==1||rawSubs.some(sub=>!taxonomy.resolve("/topics/"+rawTopics[0]+"/"+sub))))throw bad("Choose a subtopic within the selected topic.","subtopic");
 const topics=[...new Set(rawTopics.map(topic=>taxonomy.classification(topic,"").slug))];
 const subtopics=[...new Set(rawSubs.map(sub=>taxonomy.classification(rawTopics[0],sub).subtopic?.slug||""))];
 const collection=kinds.length===1&&(kinds[0]==="report"||kinds[0]==="research")?kinds[0]:null;
 const targets=rawCategories.map(category=>{const target=collection?taxonomy.section(collection,category):null;if(!target)throw bad("Choose a category for this collection.","category");return target;});
 return {now,q,kinds,types:rawTypes.map(type=>taxonomy.labelName(type)),institutions,countries,years:years.map(Number),range,tags,rawTag,tag,authors,sort,from,to,taxonomy,topics,subtopics,targets};
}
