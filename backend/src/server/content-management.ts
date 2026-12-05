import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from "@/server/list-controls";
import { taxonomySnapshot, classificationSql, contentLabelSql } from "./taxonomy";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/client";
import {archiveArticles} from "@/lib/content";
import { intParam } from "@/lib/http";
import { bad, forbidden, HttpError } from "./http";
import { isSuperAdmin } from "./publication-authors";
import type { Permission } from "./permissions";
import type { AuthUser } from "./session";

export const ContentFamily = z.enum(["articles", "reports", "research"]);
export type ContentFamily = z.infer<typeof ContentFamily>;
// "editorial" is the combined Articles and reports queue: only the families this account may view.
const ContentView = z.enum([...ContentFamily.options, "editorial"]);
function viewFamilies(user: AuthUser, view: z.infer<typeof ContentView>): ContentFamily[] {
  if (view !== "editorial") { requireContentAccess(user, view); return [view]; }
  const permitted = (["articles", "reports"] as const).filter(family => user.permissions.has(`${family}.view_all` as Permission));
  requireContentAccess(user, permitted[0] || "articles");
  return [...permitted];
}
export function requireContentAccess(user: AuthUser, family: ContentFamily) {
  if (user.mfaRequired && !user.mfaEnabled) throw new HttpError(403,"mfa_setup_required","Set up two-factor authentication before using editorial tools.");
  if (user.permissions.has("research.review") || !user.permissions.has(`${family}.view_all` as Permission)) throw forbidden();
}

// One row per editorial item: a linked publication replaces its submitted record.
// The submission's review history stays at its original URL and is linked from the publication.
export const contentRows = sql`
  with content as (
    select p.id, coalesce((select sum(reads)::bigint from item_read_counts where item_id=p.id),0) as reads, (select count(*)::int from publication_update_requests ur where ur.post_id=p.id and ur.state in ('open','in_progress')) as pending_updates, 'publication'::text as kind, p.slug, s.id as submission_id,
      coalesce(s.code, 'PSF-' || upper(left(replace(p.id::text, '-', ''), 12))) as code, p.title, p.summary,
      case when p.source='archive' and p.format in ('Report','OSINT report') then 'Archive article' else coalesce(s.type, p.publication->>'type', p.format) end as type,
      s.details->>'paperType' as paper_type,
      coalesce(p.live->'publication'->'category'->>'id', p.publication->'category'->>'id') as category_id, s.details->>'reportCategory' as category_path,
      case when p.source='archive' or coalesce(p.publication->>'kind', p.live->'publication'->>'kind') = 'article' then 'articles'
           when coalesce(p.publication->>'kind', p.live->'publication'->>'kind') = 'research' then 'research'
           when coalesce(p.publication->>'kind', p.live->'publication'->>'kind') = 'report' then 'reports'
           when coalesce(s.type,p.format) in ('Research paper', 'Policy brief', 'Emerging Scholars') then 'research'
           when coalesce(s.type,p.format) in ('Report', 'OSINT report') then 'reports' else 'articles' end as family,
      case when p.status='published' and p.active=false then case when p.reactivation_requested_at is not null then 'pending_reactivation' else 'inactive' end when p.status='published' and p.retraction is not null then 'retracted' when p.status = 'archived' or (p.status = 'draft' and p.published_at is not null) then 'unpublished'
           else p.status::text end as status,
      p.topic, p.subtopic, p.tags, coalesce(pa.byline, p.byline, a.name, 'PSF Desk') as author,
      coalesce(pa.author_ids, array_remove(array[p.author_id], null)) as author_ids,
      s.editor_id, e.name as editor_name, s.submitted_at, p.published_at, p.scheduled_at,
      p.updated_at, p.version, s.current_version,
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version
          and r.status not in ('cancelled', 'declined')) as review_total,
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version
          and r.status = 'submitted') as review_done,
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version
          and r.status in ('invited', 'accepted', 'cancelled') and r.reassignment_reason is not null) as review_reassign,
      p.source, p.featured_media_id::text as card_media_id, null::int as card_media_version,
      coalesce((select array_agg(cl.location_id order by cl.is_primary desc,cl.location_id) from content_locations cl where cl.content_slug=p.slug and cl.content_kind in ('article','report','research') and cl.confirmed),array[]::text[]) as location_ids,
      case when p.published_at is not null and p.status in ('published','scheduled') then p.published_at else p.updated_at end as stage_entered_at,
      greatest((select count(distinct r.version)::int from review_assignments r where r.submission_id = s.id),1) as review_round
    from posts p
    left join lateral (select * from submissions where published_post_id = p.id order by updated_at desc, id limit 1) s on true
    left join users a on a.id = p.author_id
    left join users e on e.id = s.editor_id
    left join lateral (
      select array_agg(x.user_id) filter (where x.user_id is not null) as author_ids,
        string_agg(coalesce((coalesce(p.live->'publication', p.publication)->'authors'->x.position)->>'name', a.name), ', ' order by x.position) as byline
      from post_authors x where x.post_id = p.id and x.removed_at is null
    ) pa on true
    where p.purged_at is null and not (s.id is not null and p.status = 'draft' and p.published_at is null)
    union all
    select s.id, coalesce((select sum(reads)::bigint from item_read_counts where item_id=s.published_post_id),0), 0, 'submission', null, s.id, s.code, s.title, s.abstract, s.type, s.details->>'paperType', null::text, s.details->>'reportCategory',
      case when s.type in ('Research paper', 'Policy brief', 'Emerging Scholars') then 'research'
           when s.type in ('Report', 'OSINT report') then 'reports' else 'articles' end,
      s.status::text, s.area_topic, s.area_sub, s.keywords, a.name, array[s.author_id] || array(select ci.user_id from coauthor_invitations ci where ci.submission_id=s.id and ci.status='accepted' order by ci.position),
      s.editor_id, e.name, s.submitted_at, null, null, s.updated_at, s.edit_revision, s.current_version,
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version
          and r.status not in ('cancelled', 'declined')),
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version and r.status = 'submitted'),
      (select count(*)::int from review_assignments r where r.submission_id = s.id and r.version = s.current_version
          and r.status in ('invited', 'accepted', 'cancelled') and r.reassignment_reason is not null),
      'manuscript', s.details->>'cardImageId', case when s.details->>'cardImageVersion' ~ '^[1-9][0-9]{0,7}$' then (s.details->>'cardImageVersion')::int else null end,
      array(select value from jsonb_array_elements_text(case when jsonb_typeof(s.details->'locationIds')='array' then s.details->'locationIds' else '[]'::jsonb end)),
      s.stage_entered_at,
      greatest((select count(distinct r.version)::int from review_assignments r where r.submission_id = s.id),1)
    from submissions s
    join users a on a.id = s.author_id
    left join users e on e.id = s.editor_id
    where not exists (select 1 from posts p where p.id = s.published_post_id and (p.status <> 'draft' or p.published_at is not null))
  )`;

const statuses = z.enum(["draft", "submitted", "desk_review", "in_review", "revisions_requested", "awaiting_approval", "approved", "published", "scheduled", "unpublished", "under_review", "rejected", "withdrawn", "deleted", "removed_ban", "editor_decision", "returned_formatting", "minor_edits", "retracted", "inactive", "pending_reactivation"]);
const literalSearch = (value: string) => value.replace(/[\\%_]/g, "\\$&");
export function dateBound(value: string | null, field: string, end = false) {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value) throw bad("Choose a valid date.", field);
  // Admin dates use PKT; an end date includes the whole selected day.
  const date = new Date(`${value}T00:00:00+05:00`);
  if (end) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
}

type Row = {
  source:string;cardMediaId:string|null;cardMediaVersion:number|null;locationIds:string[];authorIds:string[];featured:boolean;
  id:string; reads:number; pendingUpdates:number; kind:"publication"|"submission"; slug:string|null; submissionId:string|null; code:string;
  title:string; summary:string; type:string; family:ContentFamily; status:string; areaTopic:string; areaSub:string|null;
  author:string|null; editorName:string|null; submittedAt:string|null; publishedAt:string|null; scheduledAt:string|null;
  updatedAt:string; version:number; currentVersion:number|null; reviewTotal:number; reviewDone:number; reviewReassign:number; stageEnteredAt:string; reviewRound:number; reviewOverdue:boolean;
};

export async function managedContent(user: AuthUser, params: URLSearchParams, exportAll=false) {
  const family = ContentView.parse(params.get("family"));
  const families = viewFamilies(user, family), inView = sql.join(families.map(value => sql`${value}`), sql`, `);
  const identities = family !== "research" || user.permissions.has("research.see_identities");
  const taxonomy=await taxonomySnapshot(),classification=classificationSql(taxonomy,sql`topic`,sql`subtopic`),filter=taxonomy.classification(params.get("topic")||"",params.get("subtopic"));
  const where: SQL[] = [sql`family in (${inView})`];
  if (params.get("kind")) where.push(sql`family = ${z.enum(["articles", "reports"]).parse(params.get("kind"))}`);
  if (!isSuperAdmin(user)) where.push(sql`status <> 'removed_ban'`);
  const q = params.get("q")?.trim().slice(0,100);
  if (q) {
    const pattern = `%${literalSearch(q)}%`;
    where.push(sql`(title ilike ${pattern} or code ilike ${pattern} or slug ilike ${pattern} or id::text ilike ${pattern}
      ${identities ? sql`or author ilike ${pattern}` : sql``})`);
  }
  const typeFilter=params.get("type");
  if (typeFilter) {
    const type=z.string().max(60).parse(typeFilter);
    if (family==="research" && ["Research article","Review article","Policy brief","Case study","Commentary"].includes(type))
      where.push(sql`coalesce(paper_type,case when type='Research paper' then 'Research article' else type end)=${type}`);
    else where.push(sql`${contentLabelSql(taxonomy,sql`type`)} = ${taxonomy.labelName(type)}`);
  }
  if (family==="reports" && params.get("category")) {
    const category=z.uuid().parse(params.get("category"));
    const prefix='/reports/category/';
    const choices=taxonomy.publicData().reportCategories.filter(item=>item.id===category||item.parentId===category);
    const ids=new Set(choices.map(item=>item.id));
    const codes=new Set([...choices.map(item=>item.path),...taxonomy.aliases.filter(alias=>ids.has(taxonomy.canonical(alias.categoryId)?.id||'')).map(alias=>alias.path)].filter(path=>path.startsWith(prefix)).map(path=>path.slice(prefix.length)));
    where.push(ids.size?sql`(category_id in (${sql.join([...ids].map(id=>sql`${id}`),sql`,`)}) or category_path in (${sql.join([...codes].map(code=>sql`${code}`),sql`,`)}))`:sql`false`);
  }
  if (params.get("topic")) where.push(sql`${classification.topic} = ${z.string().max(80).parse(filter.slug)}`);
  if (params.get("subtopic")) where.push(sql`${classification.subtopic} = ${z.string().max(80).parse(filter.subtopic?.slug||params.get("subtopic"))}`);
  if (params.get("editor")) where.push(params.get("editor") === "unassigned" ? sql`editor_id is null` : sql`editor_id = ${z.uuid().parse(params.get("editor"))}`);
  if (params.get("author")) {
    if (!identities) throw forbidden("Author filters are not available in an anonymous research view.");
    where.push(sql`${z.uuid().parse(params.get("author"))} = any(author_ids)`);
  }
  for (const [name, column, end] of [["submittedFrom", sql`submitted_at`, false], ["submittedTo", sql`submitted_at`, true], ["publishedFrom", sql`published_at`, false], ["publishedTo", sql`published_at`, true]] as const) {
    const value = dateBound(params.get(name), name, end);
    if (value) where.push(end ? sql`${column} < ${value}::timestamptz` : sql`${column} >= ${value}::timestamptz`);
  }
  for (const prefix of ["submitted", "published"]) if (params.get(prefix+"From") && params.get(prefix+"To") && params.get(prefix+"From")! > params.get(prefix+"To")!) throw bad("The end date must be on or after the start date.",prefix+"To");
  const overdue=sql`exists(select 1 from review_assignments r where r.submission_id=content.submission_id and r.version=content.current_version and r.status in('invited','accepted') and r.due_at<now() and content.status in('submitted','desk_review','in_review'))`;
  if(params.get('review')){z.literal('overdue').parse(params.get('review'));where.push(overdue);}
  if(params.get('updates')){if(!identities)throw forbidden('Update request filters require research identity access.');const value=z.enum(['yes','no']).parse(params.get('updates'));where.push(value==='yes'?sql`pending_updates>0`:sql`pending_updates=0`);}
  if(params.get('role')){
    if(!identities)throw forbidden('Author role filters are not available in an anonymous research view.');
    const role=z.string().regex(/^[a-z0-9_-]{1,100}$/).parse(params.get('role'));
    where.push(sql`exists(select 1 from users au where au.id=any(content.author_ids) and (exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=au.id and r.key=${role}) or exists(select 1 from user_roles r where r.user_id=au.id and r.role::text=${role})))`);
  }
  const region=params.get('region'),country=params.get('country');
  if(region||country)where.push(sql`exists(select 1 from locations l where l.id=any(content.location_ids) ${country?sql`and l.country_code=${z.string().regex(/^[A-Z]{2}$/).parse(country)}`:sql``} ${region?sql`and l.region=${z.string().min(1).max(100).parse(region)}`:sql``})`);
  const featured=sql`kind='publication' and status in ('published','scheduled') and exists(select 1 from featured_placements fp where fp.post_id=content.id and fp.ended_at is null and fp.state in ('active','holding','scheduled'))`;
  if(params.get('featured'))where.push(z.enum(['yes','no']).parse(params.get('featured'))==='yes'?sql`(${featured})`:sql`not (${featured})`);
  if(params.get('archive'))where.push(z.enum(['yes','no']).parse(params.get('archive'))==='yes'?sql`source='archive'`:sql`source<>'archive'`);
  const readRange=readsRange(params);if(readRange.min!==undefined)where.push(sql`reads>=${readRange.min}`);if(readRange.max!==undefined)where.push(sql`reads<=${readRange.max}`);
  const base = sql.join(where, sql` and `);
  const counts = (await db.execute<{status:string;count:number}>(sql`${contentRows} select status, count(*)::int as count from content where ${base} group by status`)).rows;
  const selected = params.get("status")?.split(",").filter(Boolean).map(s => statuses.parse(s)) || [];
  if (selected.length) where.push(sql`status in (${sql.join(selected.map(s => sql`${s}`), sql`, `)})`);
  const filtered = sql.join(where, sql` and `);
  const total = (await db.execute<{total:number}>(sql`${contentRows} select count(*)::int as total from content where ${filtered}`)).rows[0].total;
  const pageSize = exportAll?(LIST_EXPORT_ROW_LIMIT+1):TablePageSize.parse(params.get("pageSize")||undefined), pageCount = Math.max(1, Math.ceil(total / pageSize)), page = Math.min(pageCount, intParam(params.get("page"), 1, 1, 100000));
  const pending = selected.length > 0 && selected.every(s => ["submitted", "desk_review", "in_review"].includes(s));
  const sort = z.enum(["date", "submitted", "published", "updated", "stage", "title", "reads"]).parse(params.get("sort") || (pending ? "submitted" : selected.length === 1 && selected[0] === "published" ? "published" : "updated"));
  const direction = z.enum(["asc", "desc"]).parse(params.get("direction") || (pending || sort === "title" ? "asc" : "desc"));
  const column = {date: sql`coalesce(submitted_at, published_at, updated_at)`, submitted: sql`submitted_at`, published: sql`published_at`, updated: sql`updated_at`, stage: sql`stage_entered_at`, title: sql`lower(title)`, reads:sql`reads`}[sort];
  const order = direction === "asc" ? sql`asc` : sql`desc`;
  const rows = (await db.execute<Row>(sql`${contentRows}
    select id, source, card_media_id as "cardMediaId", card_media_version as "cardMediaVersion", location_ids as "locationIds", ${identities?sql`author_ids`:sql`array[]::uuid[]`} as "authorIds", (${featured}) as featured, reads::float8 as reads, ${identities?sql`pending_updates`:sql`0`} as "pendingUpdates", kind, slug, submission_id as "submissionId", code, title, summary, ${contentLabelSql(taxonomy,sql`type`)} as type, family, status,
      ${classification.topic} as "areaTopic", ${classification.subtopic} as "areaSub", ${identities ? sql`author` : sql`null::text`} as author,
      editor_name as "editorName", submitted_at as "submittedAt", published_at as "publishedAt", scheduled_at as "scheduledAt",
      updated_at as "updatedAt", version, current_version as "currentVersion",
      review_total as "reviewTotal", review_done as "reviewDone", review_reassign as "reviewReassign",
      stage_entered_at as "stageEnteredAt", review_round as "reviewRound", (${overdue}) as "reviewOverdue"
    from content where ${filtered} order by ${column} ${order} nulls last, id ${order}
    limit ${pageSize} offset ${(page-1)*pageSize}`)).rows;
  const ids=[...new Set(rows.flatMap(r=>r.authorIds))],locationIds=[...new Set(rows.flatMap(r=>r.locationIds))];
  const [people,grants,legacy,places,roleOptions,countries,authorOptions,editorOptions]=await Promise.all([
    ids.length?db.select({id:schema.users.id,name:schema.users.name,photoId:schema.profiles.photoId}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(inArray(schema.users.id,ids)):[],
    ids.length?db.select({userId:schema.platformRoleGrants.userId,key:schema.platformRoles.key,name:schema.platformRoles.name,color:schema.platformRoles.color}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(inArray(schema.platformRoleGrants.userId,ids)):[],
    ids.length?db.select().from(schema.userRoles).where(inArray(schema.userRoles.userId,ids)):[],
    locationIds.length?db.select({id:schema.locations.id,name:schema.locations.name,countryCode:schema.locations.countryCode,countryName:schema.locations.countryName,region:schema.locations.region}).from(schema.locations).where(inArray(schema.locations.id,locationIds)):[],
    identities?db.select({key:schema.platformRoles.key,name:schema.platformRoles.name}).from(schema.platformRoles).orderBy(schema.platformRoles.name):[],
    db.execute<{code:string;name:string;region:string}>(sql`select distinct country_code as code,country_name as name,region from locations where country_code is not null and active order by country_name`),
    identities?db.execute<{id:string;name:string}>(sql`${contentRows} select distinct u.id,u.name from content c join users u on u.id=any(c.author_ids) where c.family in (${inView}) ${isSuperAdmin(user)?sql``:sql`and c.status<>'removed_ban'`} order by u.name,u.id limit 1000`):{rows:[]},
    db.execute<{id:string;name:string}>(sql`${contentRows} select distinct u.id,u.name from content c join users u on u.id=c.editor_id where c.family in (${inView}) ${isSuperAdmin(user)?sql``:sql`and c.status<>'removed_ban'`} order by u.name,u.id limit 200`)
  ]);
  const reviewDueDays=family==='research'?(await (await import('./research-settings')).researchSettings(db)).settings.reviewDueDays:undefined;
  const overdueReviews=family==='research'?(await db.execute<{count:number}>(sql`${contentRows} select count(*)::int as count from content where family='research' and ${overdue}`)).rows[0].count:undefined;
  const {mediaLookup}=await import('./media'),images=exportAll?()=>null:await mediaLookup(rows.flatMap(r=>r.cardMediaId&&z.uuid().safeParse(r.cardMediaId).success?[{id:r.cardMediaId,version:r.cardMediaVersion||undefined}]:[]),{privateUrls:true});
  const archiveImages=new Map(!exportAll&&identities&&rows.some(r=>r.source==='archive')?archiveArticles().map(a=>[a.slug,a.image]):[]);
  return {items:rows.map(({reviewTotal,reviewDone,reviewReassign,cardMediaId,cardMediaVersion,locationIds,authorIds,...row})=>({...row,
    image:identities?(cardMediaId?images(cardMediaId,cardMediaVersion||undefined):!['deleted','removed_ban'].includes(row.status)?archiveImages.get(row.slug||'')||null:null):null,
    authors:identities?authorIds.flatMap(id=>{const person=people.find(a=>a.id===id);return person?[{id,name:person.name,photoUrl:person.photoId?`/api/v1/admin/content/${row.kind}/${row.id}/authors/${id}/photo`:null,roles:[...grants.filter(g=>g.userId===id).map(({userId:_id,...r})=>r),...legacy.filter(g=>g.userId===id&&!grants.some(r=>r.userId===id&&r.key===g.role)).map(g=>({key:g.role,name:g.role.replaceAll('_',' '),color:'neutral'}))]}]:[];}):[],
    locations:locationIds.flatMap(id=>{const place=places.find(l=>l.id===id);return place?[place]:[];}),
    reviews:{total:reviewTotal,done:reviewDone,reassignmentNeeded:reviewReassign}})),
    filterOptions:{authors:authorOptions.rows,roles:identities?[...roleOptions,...['contributor','reviewer','editor','moderator','admin','super_admin'].filter(key=>!roleOptions.some(r=>r.key===key)).map(key=>({key,name:key.replaceAll('_',' ')}))]:[],countries:countries.rows,editors:editorOptions.rows},
    counts, total, page, pageSize, pageCount, sort, direction, reviewDueDays, overdueReviews};
}

export function readsRange(params:URLSearchParams){
 const read=(key:string)=>{const v=params.get(key);return v===null||v===''?undefined:z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).parse(v);};
 const min=read('readsMin'),max=read('readsMax');if(min!==undefined&&max!==undefined&&min>max)throw bad('Maximum reads must be at least the minimum.','readsMax');return {min,max};
}
