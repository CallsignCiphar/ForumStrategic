import {db} from '@/db/client';
import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireSettingsUser,lockedSettingsUser} from '@/server/platform-settings';
import {deliverySummary} from '@/server/mail-feedback';
export const GET=api(async req=>{const actor=await requireSettingsUser(req);return ok(await db.transaction(async tx=>{await lockedSettingsUser(tx,actor);return deliverySummary(tx);}));});
