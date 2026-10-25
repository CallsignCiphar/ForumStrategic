import {SectionCategoryView,sectionCategoryMetadata} from '@/components/SectionCategoryView';
type Props={params:Promise<{category:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export const revalidate=600;
export async function generateMetadata({params,searchParams}:Props){return sectionCategoryMetadata('/research/category/'+(await params).category,await searchParams);}
export default async function Page({params,searchParams}:Props){return <SectionCategoryView path={'/research/category/'+(await params).category} kind="research" query={await searchParams}/>;}
