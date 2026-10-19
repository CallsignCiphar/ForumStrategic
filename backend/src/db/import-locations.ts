import { gunzipSync } from "node:zlib";
import fs from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db,pool,schema } from "./client";
type Row={id:string;name:string;region:string;countryCode:string;countryName:string;administrativeArea:string|null;district:string|null;population:number;lon:number;lat:number};
const url=new URL(process.env.DATABASE_URL||"");
if(!process.argv.includes("--apply"))throw new Error("Pass --apply to import the standard geography dataset.");
if(!["127.0.0.1","localhost"].includes(url.hostname)&&!process.argv.includes("--allow-remote"))throw new Error("A remote import also requires --allow-remote. Check the deployment guide first.");
const data=JSON.parse(gunzipSync(await fs.readFile(path.join(process.cwd(),"data/geography/locations.json.gz"))).toString("utf8")) as Row[];
if(data.length<1000||new Set(data.map(r=>r.id)).size!==data.length||data.some(r=>!Number.isFinite(r.lat)||!Number.isFinite(r.lon)||Math.abs(r.lat)>90||Math.abs(r.lon)>180))throw new Error("Invalid geography input.");
try{await db.transaction(async tx=>{for(let i=0;i<data.length;i+=500)await tx.insert(schema.locations).values(data.slice(i,i+500)).onConflictDoUpdate({target:schema.locations.id,set:{name:sql`excluded.name`,region:sql`excluded.region`,countryName:sql`excluded.country_name`,countryCode:sql`excluded.country_code`,lon:sql`excluded.lon`,lat:sql`excluded.lat`,administrativeArea:sql`excluded.administrative_area`,district:sql`excluded.district`,population:sql`excluded.population`,updatedAt:new Date()}});});console.log(JSON.stringify({imported:data.length,countries:data.filter(r=>r.id.startsWith("country-")).length,mode:"upsert; no deletion; no article changes"}));}finally{await pool.end();}
