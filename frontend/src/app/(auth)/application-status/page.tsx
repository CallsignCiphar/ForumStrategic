import {redirect} from 'next/navigation';

export const metadata={title:'Application status',robots:{index:false,follow:false}};

export default async function ApplicationStatus({searchParams}:{searchParams:Promise<{track?:string|string[]}>}) {
 const {track}=await searchParams;
 const selected=typeof track==='string'&&['article','research','photographer'].includes(track);
 redirect(selected?'/portal/application?track='+encodeURIComponent(track):'/portal/application');
}
