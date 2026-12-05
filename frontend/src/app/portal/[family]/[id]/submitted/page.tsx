import {notFound,redirect} from 'next/navigation';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {contentFamily} from '@/lib/workspace';
import {families,submissionReceiptAvailable,type Family,type Submission} from '@/lib/submissions';
import {SubmissionReceived} from '@/components/workspace/SubmissionReceived';
export default async function Received({params}:{params:Promise<{family:string;id:string}>}){
 const user=await requireWorkspaceUser(),{family,id}=await params;
 if(!families.includes(family as Family)||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
 const {submission}=await privateApi<{submission:Submission}>('/submissions/'+id);
 if(submission.access!=='author'||contentFamily(submission.type)!==family)notFound();
 if(!submissionReceiptAvailable(submission))redirect('/portal/'+family+'/'+id);
 const receipt={reviewModel:submission.reviewModel,id:submission.id,code:submission.code,title:submission.title,events:submission.events.filter(event=>["submitted","resubmitted"].includes(event.kind)).map(event=>({kind:event.kind,at:event.at}))};
 return <SubmissionReceived item={receipt} family={family as Family} email={user.email}/>;
}
