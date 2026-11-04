import {inArray,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {TERMS_VERSION,CONTRIBUTOR_AGREEMENT_VERSION} from '@/lib/legal';
import {conflict} from './http';
export const LegalVersions=z.object({terms:z.string().max(100),privacy:z.string().max(100),agreement:z.string().max(100)}).strict();
export type LegalVersionSet=z.infer<typeof LegalVersions>;
const baseline:LegalVersionSet={terms:TERMS_VERSION,privacy:TERMS_VERSION,agreement:CONTRIBUTOR_AGREEMENT_VERSION};
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function currentLegalVersions(reader:Pick<typeof db,'select'>=db):Promise<LegalVersionSet>{
 const rows=await reader.select({key:schema.sitePageRevisions.pageKey,version:sql<number>`max(${schema.sitePageRevisions.version})`}).from(schema.sitePageRevisions).where(inArray(schema.sitePageRevisions.pageKey,['terms','privacy','contributor-agreement'])).groupBy(schema.sitePageRevisions.pageKey),v=(key:string)=>rows.find(r=>r.key===key)?.version||0;
 return{terms:v('terms')||v('privacy')?TERMS_VERSION+'.t'+v('terms')+'.p'+v('privacy'):TERMS_VERSION,privacy:v('privacy')?TERMS_VERSION+'.p'+v('privacy'):TERMS_VERSION,agreement:v('contributor-agreement')?CONTRIBUTOR_AGREEMENT_VERSION+'.r'+v('contributor-agreement'):CONTRIBUTOR_AGREEMENT_VERSION};
}
/** Serialize acceptance with policy publication. Legacy clients work only for unchanged baselines. */
export async function checkLegalAcceptance(tx:Tx,provided:LegalVersionSet|undefined,mode:'account'|'agreement'|'privacy'|'terms_privacy'){
 await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-legal-publication'))`);
 const current=await currentLegalVersions(tx),keys: (keyof LegalVersionSet)[]=mode==='account'?['terms','privacy','agreement']:mode==='terms_privacy'?['terms','privacy']:[mode];
 if(keys.some(key=>(provided?.[key]??baseline[key])!==current[key]))throw conflict('The policies have changed. Review the current policies and confirm again.','legalVersions');
 return current;
}

/** The account terms identifier includes the published privacy revision, so these two stored identifiers cover all account policies. */
export async function checkRecordedAccountAcceptance(tx:Tx,recorded:{termsVersion:string;agreementVersion:string}){
 await tx.execute(sql`select pg_advisory_xact_lock_shared(hashtext('psf-legal-publication'))`);
 const current=await currentLegalVersions(tx);
 if(recorded.termsVersion!==current.terms||recorded.agreementVersion!==current.agreement)throw conflict('The policies have changed. Review the current policies and confirm again.','legalVersions');
 return current;
}
