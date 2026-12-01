import {safeWorkspaceDateFilters} from '@/lib/workspace-date-filters';
import {ResearchModuleControl} from "@/components/workspace/ResearchModuleControl";
import {LEGACY_ARTICLE_LABELS} from '../../../../../shared/editorial-labels';
import {TaxonomyFilters} from '@/components/workspace/TaxonomyFilters';
import {ContentRowActions} from '@/components/workspace/ContentRowActions';
import {ContentTitlePreview} from '@/components/workspace/ContentTitlePreview';
import '@/styles/content-listings.css';
import {ContentBulkActions} from '@/components/workspace/ContentBulkActions';
import {TableSelection,TableRowSelect,TableSelectAll} from "@/components/workspace/TableSelection";
import {TableFilters} from "@/components/workspace/TableFilters";
import {TableViewControls} from "@/components/workspace/TableViewControls";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { PageHead, Tag } from "@/components/workspace/WorkspaceKit";
import { ResearchQueueSummary } from "@/components/workspace/ResearchQueueSummary";
import { privateApi, requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { families, type Family } from "@/lib/submissions";
import { workspaceDate } from "@/lib/workspace";
import { formatShortDate } from "@/lib/format";
import type { ManagedContentList } from "@/lib/editorial";
import { WorkspaceTabs } from "@/components/workspace/WorkspaceTabs";
import { StatusBadge } from "@/components/workspace/StatusBadge";

type Filters = {category?:string;role?:string;country?:string;region?:string;readsMin?:string;readsMax?:string;featured?:string;archive?:string;updates?:string;view?:string;columns?:string;pageSize?:string;review?:string;q?:string;status?:string;topic?:string;subtopic?:string;type?:string;editor?:string;author?:string;page?:string;sort?:string;direction?:string;submittedFrom?:string;submittedTo?:string;publishedFrom?:string;publishedTo?:string};
export default async function EditorialQueue({params,searchParams}:{params:Promise<{family:string}>;searchParams:Promise<Filters>}) {
  const {family}=await params;
  if(!families.includes(family as Family))notFound();
  const user=await requireWorkspaceUser(family+".view_all");
  if(user.permissions.includes("research.review"))notFound();
  const p=await searchParams,status=p.status??(family==="research"?"submitted,desk_review":"submitted,desk_review,in_review");
  const query=new URLSearchParams({family,status,page:p.page||"1"});
  for(const [key,value] of Object.entries(p))if(value&&key!=="status")query.set(key,value);
  const dateFilters=safeWorkspaceDateFilters(query,[["submittedFrom","submittedTo","Submission date"],["publishedFrom","publishedTo","Publication date"]]);
  const [data,taxonomy]=await Promise.all([privateApi<ManagedContentList>("/admin/content?"+dateFilters.query),api.taxonomy()]);const topics=taxonomy.topics;
  const heading=family==="research"?"Research papers":family==="reports"?"Reports":"Articles";
  const tabs=family==="research" ? [["","All"],["retracted","Retracted"],["submitted,desk_review","Screening"],["in_review","Under review"],["revisions_requested,returned_formatting,minor_edits","With author"],["editor_decision","Editorial decision"],["awaiting_approval,approved","Final approval"],["published","Published"],["scheduled","Scheduled"],["rejected","Rejected"],["draft,unpublished","Drafts"],["withdrawn","Withdrawn"],["inactive","Inactive"],["pending_reactivation","Reactivation requests"],["deleted","Deleted"]] : [["","All"],["submitted,desk_review,in_review","Pending review"],["awaiting_approval,approved","Final approval"],["published","Live"],["scheduled","Scheduled"],["revisions_requested,returned_formatting,minor_edits","With author"],["editor_decision","Editorial decision"],["rejected","Rejected"],["draft,unpublished","Drafts"],["withdrawn","Withdrawn"],["inactive","Inactive"],["pending_reactivation","Reactivation requests"],["deleted","Deleted"]];
  const types=family==="research"?["Research article","Review article","Policy brief","Case study","Commentary"]:family==="reports"?["Report","OSINT report"]:[...new Set([...(taxonomy.contentLabels||[]).map(label=>label.name),...LEGACY_ARTICLE_LABELS,...data.items.map(item=>item.type),p.type||''].filter(Boolean))];
  const href=(nextStatus=status,page=1)=>"/admin/"+family+"?"+new URLSearchParams({...p,status:nextStatus,page:String(page)});
  const count=(value:string)=>data.counts.filter(c=>!value||value.split(",").includes(c.status)).reduce((n,c)=>n+c.count,0);
  const pending=data.sort==="submitted"&&data.direction==="asc";
  const filtered=Object.entries(p).some(([key,value])=>value&&!["status","page","sort","direction"].includes(key));
  const moreFilters=!!(p.role||p.country||p.region||p.readsMin||p.readsMax||p.featured||p.archive||p.updates||p.review||p.editor||p.sort||p.direction||p.subtopic||p.author||p.submittedFrom||p.submittedTo||p.publishedFrom||p.publishedTo);
  const date=(value:string|null)=>(value?<time className="editorial-date" dateTime={value} title={workspaceDate(value)}>{formatShortDate(value).replace(/\bSept\b/,'Sep')}</time>:"—");
  const displayQuery=new URLSearchParams(query);
  if(!displayQuery.has("columns")&&!displayQuery.has("view")){
    displayQuery.set("columns",family==="research"?"title,id,status,reviews,updated,editor,action":"title,id,type,topic,status,submitted,published,reads,editor,action");
  }
  const configurableQuery=displayQuery.toString();
  return <>
    <PageHead title={heading} desc={pending?"Oldest submissions first, so work waiting longest receives attention.":"Manage publications and follow new work through editorial review."}/>
{dateFilters.errors.length>0&&<p className="auth-error" role="alert">{dateFilters.errors.join(" ")} Correct the dates to apply this filter.</p>}    {family==="research"&&<>
      <ResearchModuleControl canManage={user.permissions.includes("settings.manage")&&(user.roles.includes("super_admin")||user.platformRoles.some(role=>role.key==="super_admin"))}/>
      <ResearchQueueSummary counts={data.counts}/>
    </>}
    <WorkspaceTabs label="Editorial status" active={status}>{tabs.map(([value,label])=><Link key={value} href={href(value)} aria-current={status===value?"page":undefined}>{label}<span>{count(value)}</span></Link>)}</WorkspaceTabs>
    <TableFilters module={family} query={configurableQuery} quick={{search:family==="research"?"Search research papers":"Search "+heading.toLowerCase(),selects:[{name:"type",label:"Type",options:types.map(type=>[type,type])},{name:"topic",label:"Topic",options:topics.map(topic=>[topic.slug,topic.name])}],sorts:[["","Automatic"],["submitted","Submitted date"],["published","Published date"],["updated","Last updated"],["reads","Reads"],["title","Title"]]}}><form className="content-filters"><input type="hidden" name="view" value={p.view||""}/><input type="hidden" name="columns" value={displayQuery.get("columns")||""}/><input type="hidden" name="pageSize" value={p.pageSize||"25"}/>
      <div className="workspace-filters">
        <label className="workspace-search">Search {heading.toLowerCase()}<input name="q" defaultValue={p.q} maxLength={100} placeholder={family==="research"&&!user.permissions.includes("research.see_identities")?"Title, web address or reference":"Title, author, web address or reference"}/></label>
        <label>Type<select name="type" defaultValue={p.type||""}><option value="">All types</option>{types.map(type=><option key={type} value={type}>{family==="research"&&type==="Research article"?"Original research":family==="research"&&type==="Policy brief"?"Policy paper":type}</option>)}</select></label>
        {family==='reports'&&<label>Category<select name="category" defaultValue={p.category||""}><option value="">All report categories</option>{taxonomy.reportCategories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>}
        <TaxonomyFilters topics={topics} initialTopic={p.topic} initialSubtopic={p.subtopic}/>

      </div>
      <details className="workspace-filter-details" open={moreFilters}><summary>More filters{moreFilters?" · Applied":""}</summary><div className="workspace-filters">
        {family==='research'&&<label>Review deadlines<select name="review" defaultValue={p.review||''}><option value="">All reviews</option><option value="overdue">Overdue reviews</option></select></label>}<label>Editor<select name="editor" defaultValue={p.editor||""}><option value="">All editors</option><option value="unassigned">Unassigned</option><option value={user.id}>Assigned to me</option>{p.editor&&!["unassigned",user.id].includes(p.editor)&&<option value={p.editor}>Selected editor</option>}</select></label>
        {(family!=='research'||user.permissions.includes('research.see_identities'))&&<label>Pending update request<select name="updates" defaultValue={p.updates||''}><option value="">All items</option><option value="yes">Has pending request</option><option value="no">No pending request</option></select></label>}
        <label>Sort by<select name="sort" defaultValue={p.sort||""}><option value="">Automatic</option><option value="submitted">Submitted date</option><option value="published">Published date</option><option value="updated">Last updated</option><option value="reads">Reads</option><option value="title">Title</option></select></label>
        <label>Order<select name="direction" defaultValue={p.direction||""}><option value="">Default order</option><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>

        {(family!=='research'||user.permissions.includes('research.see_identities'))&&<><label>Author<select name="author" defaultValue={p.author||''}><option value="">All authors</option>{data.filterOptions.authors.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><label>Author role<select name="role" defaultValue={p.role||''}><option value="">All roles</option>{data.filterOptions.roles.map(r=><option value={r.key} key={r.key}>{r.name}</option>)}</select></label></>}
        <label>Country<select name="country" defaultValue={p.country||''}><option value="">All countries</option>{data.filterOptions.countries.map(c=><option value={c.code} key={c.code}>{c.name}</option>)}</select></label><label>Region<select name="region" defaultValue={p.region||''}><option value="">All regions</option>{[...new Set(data.filterOptions.countries.map(c=>c.region))].sort().map(region=><option key={region}>{region}</option>)}</select></label>
        <label>Minimum reads<input name="readsMin" type="number" min="0" step="1" defaultValue={p.readsMin}/></label><label>Maximum reads<input name="readsMax" type="number" min="0" step="1" defaultValue={p.readsMax}/></label>
        <label>Featured placement<select name="featured" defaultValue={p.featured||''}><option value="">All items</option><option value="yes">Has a current or scheduled placement</option><option value="no">No placement</option></select></label><label>Original archive<select name="archive" defaultValue={p.archive||''}><option value="">All content</option><option value="yes">Original archive records</option><option value="no">New platform content</option></select></label>
        <label>Submitted from<input name="submittedFrom" type="date" defaultValue={p.submittedFrom}/></label><label>Submitted through<input name="submittedTo" type="date" defaultValue={p.submittedTo}/></label>
        <label>Published from<input name="publishedFrom" type="date" defaultValue={p.publishedFrom}/></label><label>Published through<input name="publishedTo" type="date" defaultValue={p.publishedTo}/></label>
      </div><p className="small">Date ranges include the whole selected day in Pakistan Standard Time.</p></details>
      <input type="hidden" name="status" value={status}/>
      <div className="content-filter-actions"><button className="btn btn-outline">Apply filters</button>{(filtered||p.sort||p.direction)&&<Link className="btn btn-ghost" href={"/admin/"+family+"?"+new URLSearchParams({status})}>Clear filters</Link>}</div>
    </form></TableFilters>
    <TableViewControls module={family} query={configurableQuery}><TableSelection module={family} query={configurableQuery} records={data.items.map(s=>({key:s.kind+':'+s.id,label:s.title}))} total={data.total} selectionHint="Select rows to export or review a bulk action." >{(family==='articles'||family==='reports')&&<ContentBulkActions family={family} permissions={user.permissions} records={data.items.map(({kind,id,version,status})=>({kind,id,version,status}))}/>}{data.items.length ? <>
      <p className="content-table-hint">{data.total.toLocaleString()} {data.total===1?'item':'items'}</p>
      <div className="workspace-table-wrap" tabIndex={0} role="region" aria-label={heading+" editorial queue"}><table className="workspace-table editorial-table content-table"><thead><tr><th scope="col" className="table-select-cell"><TableSelectAll/></th><th scope="col" data-column="title">Title</th><th scope="col" data-column="id">Reference</th><th scope="col" data-column="authors">Authors</th><th scope="col" data-column="type">Type</th><th scope="col" data-column="topic">Topic</th><th scope="col" data-column="locations">Locations</th><th scope="col" data-column="status">Status</th><th scope="col" data-column="submitted">Submitted</th><th scope="col" data-column="published">Published</th><th scope="col" data-column="reads">Reads</th><th scope="col" data-column="featured">Featured</th><th scope="col" data-column="updated">Last updated</th><th scope="col" data-column="editor">Editor</th>{family==="research"&&<th scope="col" data-column="reviews">Reviews</th>}<th scope="col" data-column="action">Action</th></tr></thead><tbody>{data.items.map(s=>{
        const topic=topics.find(t=>t.slug===s.areaTopic),target="/admin/"+family+(s.kind==="publication"?"/published":"")+"/"+s.id;
        return <tr key={s.kind+s.id}><td className="table-select-cell"><TableRowSelect recordKey={s.kind+':'+s.id} label={s.title}/></td>
          <td data-column="title"><ContentTitlePreview href={target} title={s.title} summary={s.summary} image={s.image}/>{s.author&&<small>{s.author}</small>}</td><td data-column="id"><span className="content-reference" title={s.id}>{s.code}</span></td><td data-column="authors">{s.authors.length?<div className="content-author-list">{s.authors.map(a=><div className="content-author" key={a.id}>{a.photoUrl?<img src={a.photoUrl} alt="" width={32} height={32} loading="lazy"/>:<span aria-hidden className="content-author-avatar">{a.name.split(/\s+/).map(n=>n[0]).slice(0,2).join('')}</span>}<div>{user.permissions.includes('users.view')?<Link href={'/admin/users/'+a.id}>{a.name}</Link>:a.name}<div className="role-badges">{a.roles.map(r=><span className="role-badge" data-color={r.color} key={r.key}>{r.name}</span>)}</div></div></div>)}</div>:s.author||'Identity restricted'}</td>
          <td data-column="type"><Tag>{s.type}</Tag></td><td data-column="topic">{topic?.name||s.areaTopic||"Unclassified"}<small>{topic?.subtopics.find(t=>t.slug===s.areaSub)?.name||s.areaSub}</small></td>
          <td data-column="locations">{s.locations.length?<ul className="content-locations" role="list">{s.locations.map(l=><li key={l.id}>{l.countryCode&&<span aria-hidden>{[...l.countryCode].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')} </span>}{l.name}<small>{l.countryName!==l.name?l.countryName:l.region}</small></li>)}</ul>:'Unclassified'}</td><td data-column="status"><StatusBadge status={s.status}/>{s.pendingUpdates>0&&<Link className="update-queue-link" href={target+"#update-requests"}>{s.pendingUpdates} update {s.pendingUpdates===1?"request":"requests"}</Link>}{s.scheduledAt&&<small>{workspaceDate(s.scheduledAt)}</small>}</td>
          <td data-column="submitted">{date(s.submittedAt)}</td><td data-column="published">{date(s.publishedAt)}</td><td data-column="reads">{s.reads.toLocaleString("en-GB")}</td><td data-column="featured">{s.featured?"★ Placed":"—"}</td><td data-column="updated">{date(s.updatedAt)}</td><td data-column="editor">{s.editorName||"Unassigned"}</td>
          {family==="research"&&<td data-column="reviews">{s.reviews.done} / {s.reviews.total} completed{s.currentVersion&&<small>Version {s.currentVersion}</small>}{!!s.reviews.reassignmentNeeded&&<small className="review-reassignment">Reassignment needed</small>}</td>}
          <td data-column="action"><ContentRowActions item={s} family={family as Family} admin canFeature={user.permissions.includes("featured.manage")}/></td>
        </tr>;
      })}</tbody></table></div>
      <div className="workspace-pagination"><p>{data.total.toLocaleString()} {data.total===1?'item':'items'} · Page {data.page} of {data.pageCount}</p><div>{data.page>1&&<Link className="btn btn-outline" href={href(status,data.page-1)}>Previous</Link>}{data.page<data.pageCount&&<Link className="btn btn-outline" href={href(status,data.page+1)}>Next</Link>}</div></div>
    </> : <section className="workspace-panel workspace-empty"><FileText size={32}/><h2>No items in this view</h2><p>{filtered?"Try another search or clear the filters.":"Work will appear here as it reaches this stage."}</p></section>}
    </TableSelection></TableViewControls>
  </>;
}
