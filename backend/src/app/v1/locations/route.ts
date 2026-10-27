import { and,asc,desc,eq,ilike,inArray,sql,type SQL } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { json,preflight } from "@/lib/http";
import { bad,errorResponse } from "@/server/http";
export const dynamic="force-dynamic";
export function OPTIONS(req:Request){return preflight(req);}
export async function GET(req:Request){try{
 const p=new URL(req.url).searchParams,l=schema.locations,conditions:SQL[]=[eq(l.active,true)],ids=p.get("ids")?.split(",").slice(0,5),country=p.get("country")?.toUpperCase(),q=(p.get("q")||"").trim().slice(0,100).replace(/[\%_]/g,"\\$&");
 if(ids){if(ids.some(id=>! /^[a-z0-9-]{2,100}$/.test(id)))throw bad("Invalid location identifier.");conditions.push(inArray(l.id,ids));}
 else if(p.get("kind")==="city"){if(!country||! /^[A-Z]{2}$/.test(country))throw bad("Choose a country before searching for cities.");conditions.push(eq(l.countryCode,country),ilike(l.id,"geonames-%"));if(q)conditions.push(ilike(l.name,`%${q}%`));}
 else conditions.push(ilike(l.id,"country-%"));
 if(p.get("region"))conditions.push(eq(l.region,p.get("region")!));
 const items=await db.select({id:l.id,name:l.name,region:l.region,countryName:l.countryName,countryCode:l.countryCode,lon:l.lon,lat:l.lat,administrativeArea:l.administrativeArea,district:l.district}).from(l).where(and(...conditions)).orderBy(...(p.get("kind")==="city"?[desc(sql`lower(${l.name}) = lower(${(p.get("q")||"").trim()})`),desc(l.population)]:[]),asc(l.name),asc(l.id)).limit(ids?5:p.get("kind")==="city"?50:300);
 return json(req,{items,attribution:"Countries: mledoze/countries (ODbL). Cities: GeoNames (CC BY 4.0).",datasetUrl:"/v1/locations/dataset"},{maxAge:300});
 }catch(e){return errorResponse(e);}}
