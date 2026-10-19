import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {api} from '@/server/route';
import {ok,notFound} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
export const GET=api(async(req,{params})=>{await requireSettingsUser(req);const id=z.uuid().parse(params.id),[record]=await db.select().from(schema.siteRedirects).where(eq(schema.siteRedirects.id,id));await requireSettingsUser(req);if(!record)throw notFound();return ok(record);});
