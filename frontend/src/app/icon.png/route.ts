import {sitePage,pageImage} from '@/lib/page-content';
import {siteUrl} from '@/lib/site';
export async function GET(){const page=await sitePage('branding').catch(()=>null),icon=page&&pageImage(page,'favicon');return new Response(null,{status:307,headers:{Location:icon?.url||siteUrl('/brand/favicon-original.png'),'Cache-Control':'no-store'}});}
