import {permanentRedirect,notFound} from 'next/navigation';
import {api} from '@/lib/api';
export default async function GalleryCategory({params}:{params:Promise<{slug:string}>}){const slug=(await params).slug;const result=await api.taxonomyResolve('/gallery/category/'+slug);if(result.state==='redirect'&&result.path)permanentRedirect(result.path);if(result.state!=='available'||!result.category)notFound();permanentRedirect('/gallery?category='+encodeURIComponent(result.category.slug));}
