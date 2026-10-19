import Link from 'next/link';
export function CMSPreviewNotice({pageKey}:{pageKey:string}){return <aside className="cms-preview-banner" role="status">Saved draft preview · Not published <Link href={'/admin/cms/pages/'+pageKey}>Return to page editor</Link></aside>;}
