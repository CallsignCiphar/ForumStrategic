import {sitePage,pageImage,publicationBrand} from '@/lib/page-content';
import {OG_SIZE,renderOg} from '@/lib/og';
export const alt='Pakistan Strategic Forum';
export const size=OG_SIZE;
export const contentType='image/jpeg';
export const revalidate=0;
export default async function Image(){
 const [branding,brand]=await Promise.all([sitePage('branding'),publicationBrand()]);
 return renderOg({kind:'static',kicker:'',title:'',meta:'',brandName:brand.name,logoUrl:brand.logo,overrideUrl:pageImage(branding,'defaultShare')?.url,revision:String(branding.version)});
}
