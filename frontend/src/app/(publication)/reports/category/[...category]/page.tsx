import {notFound} from 'next/navigation';
import {SectionCategoryView,sectionCategoryMetadata} from '@/components/SectionCategoryView';
type Props={params:Promise<{category:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export const revalidate=600;
export async function generateMetadata({params,searchParams}:Props){return sectionCategoryMetadata('/reports/category/'+(await params).category.join('/'),await searchParams);}
export default async function Page({params,searchParams}:Props){const {category}=await params;if(category.length>2)notFound();return <SectionCategoryView path={'/reports/category/'+category.join('/')} kind="report" query={await searchParams}/>;}
