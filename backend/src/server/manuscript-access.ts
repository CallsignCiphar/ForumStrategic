import type {AuthUser} from './session';
import type {schema} from '@/db/client';
import {contentFamily,isCoauthor} from './submission-access';
export function canEditManuscript(u:AuthUser,s:typeof schema.submissions.$inferSelect){
 const family=contentFamily(s.type);
 return family!=='research'&&u.mfaEnabled&&!u.permissions.has('research.review')&&u.permissions.has(`${family}.view_all`)&&u.permissions.has(`${family}.edit_any`)&&s.authorId!==u.id&&!isCoauthor(s.details,u.email,u.id)&&!s.publishedPostId&&['draft','submitted','desk_review','in_review','editor_decision','awaiting_approval','approved','revisions_requested','returned_formatting','minor_edits'].includes(s.status);
}
