import {notFound,redirect} from 'next/navigation';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {api} from '@/lib/api';
import {contentFamily} from '@/lib/workspace';
import {families,submissionReceiptAvailable,type Family,type Submission} from '@/lib/submissions';
import {SubmissionReceived} from '@/components/workspace/SubmissionReceived';
export default async function Received({params}:{params:Promise<{family:string;id:string}>}){
 const user=await requireWorkspaceUser(),{family,id}=await params;
 if(!families.includes(family as Family)||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
 const {submission}=await privateApi<{submission:Submission}>('/submissions/'+id);
 if(submission.access!=='author'||contentFamily(submission.type)!==family)notFound();
 if(!submissionReceiptAvailable(submission))redirect('/portal/'+family+'/'+id);
 const taxonomy=await api.taxonomy(),topic=taxonomy.topics.find(item=>item.slug===submission.areaTopic),categorySlug=family==='reports'?submission.details.reportCategory:submission.details.researchCategory,categories=family==='reports'?taxonomy.reportCategories:taxonomy.researchCategories,category=categories.find(item=>item.path.split('/category/')[1]===categorySlug)?.name||null;
 const receipt={reviewModel:submission.reviewModel,id:submission.id,code:submission.code,type:submission.type,title:submission.title,status:submission.status,createdAt:submission.createdAt,submittedAt:submission.submittedAt,details:{paperType:submission.details.paperType},events:submission.events.filter(event=>["submitted","resubmitted"].includes(event.kind)).map(event=>({kind:event.kind,at:event.at}))};
 return <SubmissionReceived item={receipt} family={family as Family} canWrite={user.permissions.includes(family+'.submit')} topic={[topic?.name||submission.areaTopic,topic?.subtopics.find(item=>item.slug===submission.areaSub)?.name||submission.areaSub].filter(Boolean).join(' / ')} category={category}/>;
}
