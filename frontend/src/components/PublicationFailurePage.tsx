import type {ReactNode} from 'react';
import type {PageSnapshot} from '@psf/site-content';
import {CMSPreviewNotice} from './CMSPreviewNotice';
import {PageFailure} from './PageFailure';
import {PublicationShell} from './PublicationShell';
/** Keep normal failure pages in the publication frame, with an independent outage fallback. */
export async function PublicationFailurePage({page,search=false,retry}:{page:PageSnapshot;search?:boolean;retry?:ReactNode}){
 try{return await PublicationShell({children:<PageFailure page={page} search={search} retry={retry} showBrand={false}/>,measurementDisabled:true});}
 catch{return <>{page.preview&&<CMSPreviewNotice pageKey={page.key}/>}<main id="main" tabIndex={-1}><PageFailure page={page} search={search} retry={retry}/></main></>;}
}
