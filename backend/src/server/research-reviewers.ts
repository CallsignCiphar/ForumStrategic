import {reviewerRole,type ReviewerSlot} from './research-review-model';
import {and,eq} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {accountIsAvailable} from './account-state';
import {accessFor} from './access';
import {isCoauthor} from './submission-access';
type Reader=Pick<typeof db,'select'>;
type Submission=typeof schema.submissions.$inferSelect;
/** One eligibility rule for new assignments, repeat rounds and deadline reminders. */
export async function eligibleResearchReviewer(reader:Reader,id:string,s:Submission,version=s.currentVersion,slot?:ReviewerSlot|null){
 const [user]=await reader.select().from(schema.users).where(eq(schema.users.id,id));
 if(!user||!accountIsAvailable(user)||!user.emailVerifiedAt||user.id===s.authorId||isCoauthor(s.details,user.email,user.id))return null;
 const [snapshot]=await reader.select({metadata:schema.submissionVersions.metadata}).from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,version)));
 if(!snapshot||isCoauthor(snapshot.metadata?.details as Record<string,unknown>,user.email,user.id))return null;
 const roles=await reader.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,id));
 const access=await accessFor(id,['reader',...roles.map(r=>r.role)],reader);
 if(s.reviewModel==='academic_psf'&&(!slot||!access.platformRoles.some(role=>role.key===reviewerRole[slot])))return null;
 return access.permissions.has('research.review')?user:null;
}
