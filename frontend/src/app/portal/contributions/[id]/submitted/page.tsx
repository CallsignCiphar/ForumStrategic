import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {ArrowLeft,Eye} from 'lucide-react';
import {btn} from '@/components/ui';
import {SubmissionReceiptPanel} from '@/components/workspace/SubmissionReceiptPanel';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryDetail} from '@/lib/gallery-workspace';

export const metadata = {title:'Photo submitted for review'};

export default async function PhotoSubmitted({params}:{params:Promise<{id:string}>}) {
  await requireWorkspaceUser('gallery.submit');
  const {id} = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const {photo} = await privateApi<GalleryDetail>('/me/photos/'+id);
  const detail = '/portal/contributions/'+id;
  if (photo.status !== 'pending_review' || !photo.submittedAt || photo.deletedAt) redirect(detail);
  return <SubmissionReceiptPanel title="Photo submitted for review" reference={photo.reference}
    description={<>Thank you. Your photo is in the review queue. We will notify you when there is a decision.</>}
    steps={[
      {title:'Editor review',description:'Editors check the image, its details and the declarations.'},
      {title:'Decision',description:'Approved, changes requested or declined, with a note in My Contributions.'},
      {title:'Publication',description:'We add the Pakistan Strategic Forum credit strip and publish it in the gallery with your name.'},
    ]}
    actions={<>
      <Link prefetch={false} href={detail} className={btn('primary','lg','rounded-full')}><Eye className="size-4 shrink-0" aria-hidden />View submission</Link>
      <Link prefetch={false} href="/portal/contributions" className={btn('secondary','lg','rounded-full')}><ArrowLeft className="size-4 shrink-0" aria-hidden />Back to My Contributions</Link>
    </>}/>;
}
