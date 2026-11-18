import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {ArrowLeft,Eye} from 'lucide-react';
import {GalleryStatus} from '@/components/gallery/GalleryQueue';
import {btn} from '@/components/ui';
import {SubmissionReceiptPanel} from '@/components/workspace/SubmissionReceiptPanel';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import type {GalleryDetail} from '@/lib/gallery-workspace';
import {workspaceDate} from '@/lib/workspace';

export const metadata = {title:'Photo submitted for review'};

export default async function PhotoSubmitted({params}:{params:Promise<{id:string}>}) {
  await requireWorkspaceUser('gallery.submit');
  const {id} = await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const {photo} = await privateApi<GalleryDetail>('/me/photos/'+id);
  const detail = '/portal/contributions/'+id;
  if (photo.status !== 'pending_review' || !photo.submittedAt || photo.deletedAt) redirect(detail);
  return <SubmissionReceiptPanel title="Photo submitted for review" reference={photo.reference}
    description={<>Your photo, <strong>{photo.title}</strong>, is in the editorial review queue. We will notify you of the decision.</>}
    steps={[
      {title:'Editorial review',description:'Editors check the photograph, its details and your declarations.'},
      {title:'Decision',description:'See the decision and any requested changes in My Contributions.'},
      {title:'Publication',description:'If approved, the published photo includes the Pakistan Strategic Forum credit strip and your name.'},
    ]}
    actions={<>
      <Link prefetch={false} href={detail} className={btn('primary','lg','rounded-full')}><Eye className="size-4" aria-hidden />View submission</Link>
      <Link prefetch={false} href="/portal/contributions" className={btn('secondary','lg','rounded-full')}><ArrowLeft className="size-4" aria-hidden />My Contributions</Link>
    </>}>
    <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm text-ink-600"><GalleryStatus status={photo.status} active={photo.active}/><time dateTime={photo.submittedAt}>{workspaceDate(photo.submittedAt)}</time></div>
  </SubmissionReceiptPanel>;
}
