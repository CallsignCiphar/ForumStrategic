/**
 * Public API contract for Pakistan Strategic Forum.
 * Shared by the web front end, the API, and any future mobile client.
 * Version: v1
 */

export const API_VERSION = "v1";

export type Format = (string & {}) | "News" | "Analysis" | "Explainer" | "Report" | "Opinion" | "Profile" | "Interview" | "Investigation" | "Book Review" | "News Analysis";

export type Image = {
  infographic?: boolean;
  download?: boolean;
  focalPoint?: {x:number;y:number};
  displaySize?: "column"|"wide"|"full";
  /** Absolute URL served by the API. */
  url: string;
  width: number;
  height: number;
  alt: string;
  credit?: string;
  caption?: string;
};

export type TopicRef = {
  slug: string;
  name: string;
  subtopic?: { slug: string; name: string };
};

export type AuthorRef = {
  slug: string;
  name: string;
  kind: "person" | "desk";
};

/** Public editorial metadata, copied at publication; contains no private identities or notes. */
export type PublicationRecord = {
  reviewModel?:"legacy_double_blind"|"academic_psf";authoringModel?:"november_2026";eventDate?:string;eventCity?:string;venue?:string;partners?:string;
  kind: "article" | "report" | "research";
  version: number;
  type: string;
  category?: {id:string;kind:"report"|"research";slug:string;name:string};
  abstract: string;
  summaryDoc?:Record<string,unknown>|null;
  reportNumber?: string;
  authors: {name:string;institution?:string;orcid?:string;profileSlug?:string;corresponding?:boolean}[];
  takeaways: string[];
  references: {id?:string;text:string;url?:string}[];
  files: {id:string;purpose:string;label:string;mime:string;bytes:number;pageCount:number|null;url?:string}[];
  locationIds?:string[];
  shareMediaId?:string|null;shareImageVersion?:number;
  /** Reports retain a portrait cover separately from their wide editorial image. */
  heroMediaId?:string|null;heroImageVersion?:number;heroAlt?:string;heroCaption?:string;heroCredit?:string;
  coverMediaId?:string|null;
  cardImageVersion?:number;coverImageVersion?:number;
  cardAlt?:string;coverAlt?:string;coverCaption?:string;coverCredit?:string;
  receivedAt:string|null;acceptedAt:string|null;reviewerCount:number;
  funding?:string;conflicts?:string;ethics?:string;dataAvailability?:string;
  referenceStyle?:string;
  publisher?:string;issn?:string;doi?:string;volume?:string;issue?:string;pages?:string;
  licence?:{label:string;url:string};
};

export type RetractionNotice = {at:string;text:string};

export type ArticleSummary = {
  /** Set for a photograph or fact check shown among Top stories. Links straight to that page. */
  href?: string;
  itemKind?: "gallery" | "fact_check";
  retraction?: RetractionNotice;
  publicationKind?: "article" | "report" | "research";
  sectionCategory?: PublicationRecord["category"];
  publicationLabel?: string;
  reportNumber?: string;
  publicationAuthors?: PublicationRecord["authors"];
  publicationAbstract?: string;
  publicationCover?: Image | null;
  publicationReview?: Pick<PublicationRecord,"receivedAt"|"acceptedAt"|"reviewerCount">;
  publicationDownload?: {url:string;mime:string;bytes:number;pageCount:number|null};
  slug: string;
  title: string;
  summary: string;
  format: Format;
  topic: TopicRef;
  tags: string[];
  author: AuthorRef;
  /** ISO 8601, original publication time. Never the migration date. */
  publishedAt: string;
  modifiedAt: string;
  readingMinutes: number;
  wordCount: number;
  image: Image | null;
  /** "full" = migrated body available; "listing" = metadata only, body still being migrated. */
  status: "full" | "listing";
  provenance: {
    legacyUrl: string;
    archiveUrl: string;
    source: "pakstrategic-archive" | "psf";
  };
};

/**
 * Article body. `html` fields contain sanitised inline markup only (links, emphasis); `text` is plain.
 * Clients that don't know a block type should skip it.
 */
export type Block =
  | { type: "paragraph"; html: string; text: string; align?: "center" | "right" | "justify" }
  | { type: "heading"; level: 2 | 3 | 4; text: string; html?:string; align?: "center" | "right" | "justify" }
  | { type: "list"; ordered: boolean; items: { html: string; text: string }[] }
  | { type: "quote"; html: string; text: string }
  | { type: "pullquote"; html:string; text:string; attribution:string }
  | { type: "callout"; html:string; text:string; title:string; variant:"info"|"note" }
  | { type: "references"; items:{id?:string;text:string;url?:string;cited?:boolean}[] }
  | { type: "image"; image: Image }
  | { type: "gallery"; images: Image[]; caption?: string }
  | { type: "table"; rows: TableCell[][] }
  | { type: "embed"; kind: string; url: string; title: string }
  | { type: "divider" };

export type TableCell = { text: string; html?:string; header: boolean; colspan?: number; rowspan?: number };



export type ArticleDetail = ArticleSummary & {
  blocks: Block[];
  /** Aggregate of consented readership events for this published article. */
  readCount?: number;
  publication?: PublicationRecord;
  coverImage?: Image | null;
  heroImage?: Image | null;
  hashtags: string[];
  /** Archival PDF of the original publication, when one was recovered. */
  pdfUrl?: string | null;
  /** Public correction notes, oldest first (Corrections policy). */
  corrections?: CorrectionNote[];
  /** Confirmed public editorial geography, or saved locations in an authorised private preview. */
  locations?: CoverageLocation[];
  /** Search/social overrides set in the CMS. */
  seo?: { title?: string | null; description?: string | null };
};

/** Private owner/staff projection; never included in public catalogue responses. */
export type EditorialPreview = {article:ArticleDetail;shareImage?:Image|null;editRevision:number;family:"articles"|"reports"|"research";returnPath:string;published:boolean};

export type CorrectionNote = { at: string; kind: "correction" | "clarification" | "update"; text: string };

export type Subtopic = { slug: string; name: string; description: string; id?:string; active?:boolean; showInNav?:boolean; icon?:Image|null; hero?:Image|null };
export type Topic = { slug: string; name: string; description: string; subtopics: Subtopic[]; id?:string; active?:boolean; showInNav?:boolean; showQuickAccess?:boolean; showHomeDesk?:boolean; icon?:Image|null; hero?:Image|null; seoTitle?:string; seoDescription?:string };

export type DefenceDomain = {
  subtopic: Subtopic;
  articleCount: number;
  start: ArticleSummary | null;
  more: ArticleSummary[];
};

export type HomeFeed = {
  topics: Topic[];
  topicCounts: Record<string,number>;
  justPublished: ArticleSummary[];
  desks: {topic:Topic;stories:ArticleSummary[];total:number}[];
  reports: ArticleSummary[];
  reportCategories: TaxonomyCategory[];
  researchStats: {papers:number;medianDecisionDays:number|null;decisionSample:number}|null;
  mostRead:ArticleSummary[];
  generatedAt: string;
  edition: {
    kind: "archive-preview" | "live";
    note: string;
    dateRange?: { from: string; to: string };
  };
  lead: ArticleSummary | null;
  secondary: ArticleSummary[];
  latest: ArticleSummary[];
  featured: Record<string,ArticleSummary[]>;
  defence: { topic: Topic; domains: DefenceDomain[] };
  geopolitics: { topic: Topic; feature: ArticleSummary | null; stories: ArticleSummary[] };
  nationalAffairs: { topic: Topic; stories: ArticleSummary[] };
  inDepth: ArticleSummary | null;
  history: { topic: Topic; stories: ArticleSummary[] };
  stats: { articles: number; topics: number; earliest: string; latest: string };
};

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

export type SearchResponse = Paginated<ArticleSummary> & {
  query: string;
  terms: string[];
  sort: "relevance" | "newest";
};

export type NewsletterRequest = { email: string; consent: boolean; source?: string };
export type NewsletterResponse =
  | { status: "pending_confirmation"; message: string }
  | { status: "unavailable"; message: string };

export type ApiError = { error: { code: string; message: string; field?: string } };

/** Short updates are a separate publication stream, never retimed archive articles. */
export type NewsroomPost = { type?:"Update"|"Press release"|"Event"|"Announcement";id: string; slug: string; headline: string; summary: string; body?: string | null; bodyBlocks?: Block[] | null; publishedAt: string; updatedAt: string; breaking: boolean; pinned: boolean; location: string | null; locationDetails: {id:string;name:string;countryName:string;countryCode:string;region:string}|null; topic: { slug: string; name: string } | null; sourceUrl: string | null; sourceLabel: string | null; image: Image | null };

export type NewsroomFeed = Paginated<NewsroomPost> & {lastUpdated:string|null;regions:{region:string;count:number}[];asOf:string};

export type ResearchSummary = ArticleSummary & { researchType: string; abstract: string; receivedAt: string | null; acceptedAt: string | null; reviewerCount: number };

/** Public coverage contains only approved, published content and confirmed locations. */
export type CoverageKind = "article" | "report" | "research" | "newsroom";
export type CoverageFilters = {range:string;types:CoverageKind[];topic:string;subtopic:string;region:string;country:string;from:string;to:string};
export type CoverageLocation = {id:string;name:string;countryCode:string;countryName:string;region:string;lon:number;lat:number};
export type CoverageHeadline = {id:string;slug:string;kind:CoverageKind;title:string;href:string;publishedAt:string;byline:string;format:string;topic:{slug:string;name:string};image:Image|null;breaking:boolean};
export type CoverageItem = CoverageHeadline & {summary:string;locations:CoverageLocation[]};
export type CoveragePoint = CoverageLocation & {count:number;counts:Record<CoverageKind,number>;latest:CoverageHeadline;recency:"breaking"|"week"|"month"|"older"};
export type CoverageData = {config:GlobePublicConfig;filters:CoverageFilters;points:CoveragePoint[];totals:{items:number;locations:number;countries:number;lastPublishedAt:string|null};countries:{code:string;name:string;region:string;count:number;lon:number;lat:number}[];revision?:string;generatedAt:string};

export type CoverageHealthItem={id:string;slug:string;kind:CoverageKind;title:string;summary:string;image:Image|null;publishedAt:string;source:"archive"|"studio"|"newsroom";href:string;locations:CoverageLocation[]};
export type CoverageHealthData=Paginated<CoverageHealthItem>&{counts:{total:number;missing:number;mapped:number;archiveMissing:number};topLocations:(CoverageLocation&{count:number})[];filters:{kind:string;source:string;state:string;q:string}};
export type CoverageHealthDetail={item:CoverageHealthItem;revision:string;locations:(CoverageLocation&{active:boolean;primary:boolean;confirmed:boolean})[];excerpt:string;suggestions:(CoverageLocation&{administrativeArea:string|null;district:string|null;reason:string})[]};

export type GlobeStatus="active_conflict"|"high_tension"|"watch"|"stable";
export type GlobeSettings={version:number;defaultRange:"7"|"30"|"90"|"365"|"all";coverageOn:boolean;statusOn:boolean;bordersOn:boolean;rotationSpeed:number;homeEnabled:boolean;disclaimer:string};
export type GlobeLinkedItem={kind:CoverageKind;id:string;title:string;href:string;publishedAt:string};
export type GlobeStatusEntry={id:string;country:CoverageLocation;regionName:string;status:GlobeStatus;headline:string|null;note:string;startsAt:string;reviewBy:string;reviewedAt:string|null;links:GlobeLinkedItem[]};
export type GlobePublicConfig={settings:GlobeSettings;entries:GlobeStatusEntry[]};
export type GlobeAdminEntry=GlobeStatusEntry&{version:number;endedAt:string|null;state:"active"|"scheduled"|"ended";reviewOverdue:boolean;linkedItems:{kind:CoverageKind;id:string}[];unavailableLinks:number;updatedAt:string};
export type GlobeAdminData={settings:GlobeSettings;entries:GlobeAdminEntry[];reviewDue:number};

export type TaxonomyKind = "topic" | "subtopic" | "report_category" | "research_category" | "gallery_category" | "content_label";
export type TaxonomyCategory = {
  id:string;kind:TaxonomyKind;parentId:string|null;name:string;slug:string;path:string;description:string;
  heroMediaId:string|null;iconMediaId:string|null;hero:Image|null;icon:Image|null;
  seoTitle:string;seoDescription:string;active:boolean;showInNav:boolean;showQuickAccess:boolean;showHomeDesk:boolean;
  showGalleryFilter?:boolean;acceptGalleryUploads?:boolean;
  sortOrder:number;version:number;legacy:boolean;mergedIntoId:string|null;deletedAt:string|null;
};
export type TaxonomyPublic = { topics:Topic[]; reportCategories:TaxonomyCategory[]; researchCategories:TaxonomyCategory[]; galleryCategories?:TaxonomyCategory[]; contentLabels?:TaxonomyCategory[] };
export type TaxonomyAdmin = { items:(TaxonomyCategory & {contentCount:number;publishedCount:number;effectiveActive:boolean})[] };
export type TaxonomyResolution = { state:"available"|"redirect"|"gone"|"unknown";path?:string;category?:TaxonomyCategory;topic?:Topic;publishedCount?:number };

export type TaxonomyTag={id:string;name:string;version:number;contentCount:number;publishedCount:number};
export type TaxonomyTags={items:(TaxonomyTag&{slug:string;createdAt:string|null})[];total:number;page:number;pageSize:number;pageCount:number};
export type TaxonomyTagPlan={source:TaxonomyTag;target:TaxonomyTag|null;token:string};
export type TaxonomyBulkTagPlan={sources:TaxonomyTag[];target:TaxonomyTag;token:string};

/** One chronological public catalogue; private drafts and account metadata are never returned. */
export type PublicBrowseItem = {kind:"article"|"report"|"research";article:ArticleSummary;research?:ResearchSummary}|{kind:"newsroom";newsroom:NewsroomPost;summaryText:string};
export type PublicBrowseFeed = Paginated<PublicBrowseItem> & {facets:{types:string[];years:number[];countries:{code:string;name:string}[];institutions:string[];authors?:string[];topics?:Topic[];kinds?:string[]}};

export type PublicSearchFeed = PublicBrowseFeed & {query:string;terms:string[];sort:"relevance"|"newest"|"oldest"|"most-read";expandedTerms?:string[]};
export type SearchSuggestion={key:string;title:string;href:string;description:string;label?:string;image?:ArticleSummary["image"];publishedAt?:string};
export type SearchOverlay={query:string;total:number;publicationTotal:number;groups:{kind:"article"|"report"|"research"|"newsroom"|"author"|"topic";label:string;total:number;items:SearchSuggestion[]}[];expandedTerms?:string[]};

/** Card verification intentionally contains no holder identity, private reason or scan data. */
export type CardVerification={state:"active";cardId:string;designation:string;verifiedAt:string}|{state:"inactive";cardId:string;verifiedAt:string}|{state:"unknown"};
export type IdCard={id:string;cardId:string;designation:string;active:boolean;version:number;verificationUrl:string;scanCount:number;firstScannedAt:string|null;lastScannedAt:string|null;createdBy:string|null;createdAt:string;updatedAt:string;editable:boolean};
export type IdCards={items:IdCard[];counts:{all:number;active:number;inactive:number};total:number;page:number;pageCount:number;pageSize:number;geoIp:{configured:boolean;available:boolean}};

export type InboxSource="contact"|"corrections"|"advertise"|"copyright";
export type InboxStatus="new"|"open"|"replied"|"closed"|"spam";
export type FormOptions={placements:{key:string;name:string;location:string;desktop:string;mobile:string}[];reasons:string[]};
export type InboxListItem={preview?:string;ip:string|null;country:string|null;region:string|null;city:string|null;id:string;code:string;source:InboxSource;pageUrl:string;name:string;email:string;subject:string;status:InboxStatus;assignedTo:string|null;assignedName:string|null;createdAt:string;updatedAt:string;version:number};
export type InboxList={items:InboxListItem[];total:number;page:number;pageCount:number;replyFrom:string|null;counts:{source:InboxSource;total:number;unread:number}[]};
export type InboxEntry={id:string;kind:"note"|"reply"|"status"|"assignment"|"unblock";body:string;actorName:string;createdAt:string;fromAddress:string|null;delivery:string|null};
export type InboxDetail=InboxListItem&{fields:Record<string,unknown>;placementLabels:Record<string,string>;canViewIp:boolean;privacyVersion:string;termsVersion:string|null;acknowledgement:string;blocked:string[];linkedItem:{title:string;url:string;manageUrl:string|null}|null;replyFrom:string|null;replyAvailable:boolean;attachment:{name:string;mime:string;bytes:number;status:string;error:string|null;url:string|null}|null;entries:InboxEntry[];nextBefore:string|null};
export type CorrectionsLog={items:{id:string;title:string;url:string;at:string;kind:string;text:string}[];total:number;page:number;pageCount:number};

/* Advertising: internal campaign data never enters the public slot projection. */
export type AdvertisingSlot={key:string;name:string;location:string;page:string;desktop:string;mobile:string;desktopSize:number[];mobileSize:number[]|null;maxBytes:number;maxSlides:number;active:boolean;activationAllowed:boolean};
export type AdvertisingOptions={slots:AdvertisingSlot[];timeZone:string;topics?:{slug:string;name:string;subtopics:{slug:string;name:string}[]}[];targetingModes?:{all:boolean;selected:boolean}};
export type AdCreative={id:string;width:number;height:number;bytes:number;mime:string;frames:number};
export type AdSlide={id:string;desktopId:string;mobileId:string|null;alt:string;url:string;newTab:boolean;desktop?:AdCreative;mobile?:AdCreative|null};
export type AdPlacement={topicScope?:'all'|'selected';topicSlugs?:string[];subtopicPaths?:string[];id:string;slotKey:string;startsAt:string;endsAt:string;rotationSeconds?:number;slides:AdSlide[]};
export type AdCampaignFields={number:string;brand:string;name:string;notes:string;contactName:string;contactEmail:string;enquiryId:string|null;impressionGoal?:number|null;placements:AdPlacement[]};
export type AdCampaign=AdCampaignFields&{id:string;deletedAt?:string|null;deletedFromState?:string|null;state:'draft'|'active'|'paused'|'archived'|'deleted';status:'draft'|'scheduled'|'live'|'paused'|'ended'|'archived'|'deleted';version:number;createdAt:string;updatedAt:string};
export type AdCampaignList={items:(Pick<AdCampaign,'id'|'number'|'brand'|'name'|'status'|'version'|'createdAt'>&{placements:number;slots:string[];startsAt:string|null;endsAt:string|null;impressions:number;clicks:number;ctr:number})[];total:number;page:number;pageCount:number;pageSize:number;summary:{active:number;impressions30d:number;clicks30d:number;impressionsPrevious30d:number;clicksPrevious30d:number;slotsBookedPercent:number}};
export type AdBooking={topicScope?:'all'|'selected';topicSlugs?:string[];subtopicPaths?:string[];targetSummary?:string;id:string;campaignId:string;slotKey:string;startsAt:string;endsAt:string;number:string;name:string;state:string};
export type AdCalendar={slots:AdvertisingSlot[];bookings:AdBooking[];timeZone:string;from:string;to:string};
export type AdAvailability={bookings:AdBooking[];truncated:boolean};
export type PublicAdPlacement={id:string;slotKey:string;endsAt:string;rotationSeconds?:number;desktopSize:number[];mobileSize:number[]|null;slides:(Pick<AdSlide,'id'|'alt'|'url'|'newTab'>&{desktopUrl:string;mobileUrl:string|null;desktopAnimated:boolean;mobileAnimated:boolean;trackingToken?:string})[]};

export type PublicAdResponse={placement:PublicAdPlacement|null;asOf:string;nextChangeAt:string|null};

export type AdMetric={impressions:number;clicks:number;uniqueViewers:number;ctr:number};
export type AdAnalytics={campaign:Pick<AdCampaign,'id'|'number'|'brand'|'name'|'status'|'impressionGoal'>;asOf:string;period:{from:string;to:string;endsAt:string|null};totals:AdMetric&{daysLive:number;averageDailyImpressions:number};daily:(AdMetric&{day:string})[];placements:(AdMetric&{id:string;slot:string;startsAt:string;endsAt:string;removed:boolean})[];devices:(AdMetric&{key:string})[];countries:(AdMetric&{key:string})[];hours:(AdMetric&{key:string})[];pages:{items:{path:string;impressions:number;clicks:number}[];unattributedImpressions:number;unattributedClicks:number};measurement:string;dailyTruncated:boolean};

export type ReaderMetric = 'views'|'visitors'|'sessions'|'reads'|'duration'|'readDuration'|'newVisitors'|'returningVisitors'|'shares'|'downloads'|'videos'|'globeClicks'|'globeFilters'|'tickerClicks'|'searches'|'zeroSearches'|'forms'|'scroll25'|'scroll50'|'scroll75'|'scroll100';
export type ReaderMetrics = Record<ReaderMetric,number>;
export type AnalyticsTab='Audience'|'Content'|'Acquisition'|'Geography'|'Contributors'|'Engagement';
export type AnalyticsColumn={key:string;label:string;format?:'number'|'seconds'|'percent'|'date'};
export type AnalyticsSection={id:string;tab:AnalyticsTab;title:string;description?:string;columns:AnalyticsColumn[];rows:Record<string,string|number|null>[];chart?:{label:string;value:string;kind?:'line'|'bar';series?:{key:string;label:string;colour:string}[]};comparison?:{from:string;to:string;rows:Record<string,string|number|null>[]};};
export type AnalyticsKpi={id:string;tab:AnalyticsTab;label:string;value:number|string|null;format?:'number'|'percent'|'seconds'|'days'|'text';note?:string;previous?:number|string|null};
export type ReaderAnalytics={asOf:string;from:string;to:string;compare:boolean;totals:ReaderMetrics;previous:ReaderMetrics|null;series:({day:string}&ReaderMetrics)[];previousSeries:({day:string}&ReaderMetrics)[];sections:AnalyticsSection[];kpis:AnalyticsKpi[];notes:string[];options:{types:string[];topics:string[];subtopics:string[];countries:string[];devices:string[]};};
export type VisitorLog={items:{at:string;ip:string|null;country:string|null;city:string|null;device:string;browser:string|null;landing:string;pages:number;referrer:string|null}[];page:number;hasMore:boolean;};

export type SocialPlatform="x"|"facebook"|"instagram"|"youtube"|"linkedin"|"telegram"|"whatsapp";
export type SocialChannel={platform:SocialPlatform;url:string;handle:string;description:string;followers:number|null;footer:boolean;utility:boolean;directory:boolean;postUrls:string[]};
export type SocialConfiguration={version:number;updatedAt:string|null;channels:SocialChannel[]};
export type PublicVideo={id:string;title:string;description:string;publishedAt:string;durationSeconds:number;thumbnailUrl:string;viewCount:number|null;playlistIds:string[];pinned:boolean;url:string;embeddable:boolean};
export type PublicVideoFeed={items:PublicVideo[];featured:PublicVideo|null;playlists:{id:string;title:string}[];page:number;pageCount:number;total:number;channelUrl:string|null;updatedAt:string|null};

export type {AdminAction,AdminSearchItem,AdminSearchResult,OverviewTraffic,AdminOverview,OverviewExportSection} from './admin';

/** Public author projection: never contains account email, private education or review assignments. */
export type PublicAuthorProfile = {cover?:{url:string;alt:string;credit:string}|null;fullBio?:string|null;email?:string|null;
 slug:string;name:string;kind:'person'|'desk';publicDetails:boolean;
 title:string|null;affiliation:string|null;department:string|null;bio:string|null;
 expertise:{slug:string;name:string}[];links:{label:string;url:string}[];badges:string[];
 photo:{url:string;alt:string;credit:string}|null;
 counts:{all:number;article:number;report:number;research:number};
 items:ArticleSummary[];family:'all'|'article'|'report'|'research';page:number;pageCount:number;total:number;
 eligible:boolean;redirect?:string;photoCount?:number;
};

/** Public, approved data for generated share artwork. Never includes private manuscript text. */
export type ShareCardKind = 'article'|'report'|'research'|'newsroom'|'author'|'gallery'|'photographer';
export type PublicShareCard = {
  kind:ShareCardKind;slug:string;revision:string;title:string;description:string;
  kicker:string;meta:string;image:Image|null;override:Image|null;
  canonicalPath:string;publishedAt?:string;modifiedAt?:string;section?:string;authors:string[];
  badge?:string;
};
export type ShareImageSettings = {
  id:string;kind:'publication'|'newsroom';recordVersion:number;version:number;
  image:(Image&{id:string;version:number})|null;canManage:boolean;canUpload:boolean;publicPath:string|null;
};

export type DiscoveryItem={kind:'article'|'report'|'research'|'newsroom';path:string;title:string;summary:string;author:string;topic:string;topicName:string;publishedAt:string;modifiedAt:string;image:string|null;retracted:boolean};
export type PublicDiscovery={name:string;description:string;items:DiscoveryItem[];authors:string[];topics:string[];pages:{path:string;modifiedAt:string|null}[];topicFeeds:{slug:string;name:string;description:string}[]};

/** Private contributor metrics, restricted to current published authorship; no reader identifiers. */
export type ContributorReadership={
 from:string;to:string;range:30|90;generatedAt:string;totalReads:number;readsLast30:number;readsPrevious30:number;changePercent:number|null;
 comparison:{from:string;to:string};
 series:{day:string;reads:number;shares:number;downloads:number}[];
 items:{id:string;title:string;reads:number;periodReads:number;slug:string;kind:string;publishedAt:string}[];
 countries:{code:string;name:string;reads:number}[];countryReads:number;
 measurement:string;
};

export type PortalReviewSummary={
 assigned:number;pending:number;invitations:number;accepted:number;completed:number;
 completionDays:number|null;completionSamples:number;dueThisWeek:number;
 period:{from:string;to:string;timezone:'Asia/Karachi'};
 pipeline:Record<'submitted'|'screening'|'under_review'|'changes_requested'|'awaiting_approval'|'published',number>;
 activity:{id:string;assignmentId:string;title:string;kind:'review_invite'|'review_accept'|'review_submit';at:string}[];
};

/** Reviewer-owned list projection. Author identities, manuscript bodies and private notes are excluded. */
export type ReviewListingRow={id:string;roleLabel:string|null;status:string;round:number;version:number;createdAt:string;acceptedAt:string|null;dueAt:string|null;submittedAt:string|null;recommendation:string|null;availability:{state:string;canOpen:boolean;canRespond:boolean;reason:string|null};submission:{id:string;code:string;title:string;type:string;abstract:string;areaTopic:string}};
export type ReviewListing={reviews:ReviewListingRow[];total:number;page:number;pageSize:number;pageCount:number;counts:Record<string,number>;filters:{q:string;topic:string;due:string;status:string};topics:string[];timezone:'Asia/Karachi'};

/** Compact, fresh navigation projection; avoids downloading the entire catalogue per page. */
export type PublicNavigationSummary={total:number;topics:Record<string,{count:number;subtopics:Record<string,number>;featured:ArticleSummary|null;recent?:ArticleSummary[]}>};

/** Gallery public projections contain published image URLs, never original keys or private review data. */
export type GalleryCategory = {id:string;name:string;slug:string;description:string;count:number};
export type GalleryPhotoCard = {
 slug:string;title:string;caption:string;location:string;takenOn:string|null;tags:string[];alt:string;
 metaTitle:string;metaDescription:string;category:{name:string;slug:string};
 photographer:{slug:string|null;name:string;initials:string};width:number;height:number;
 originalWidth:number;originalHeight:number;
 images:{display:string;displayWebp:string|null;thumb400:string|null;thumb800:string|null;thumb1200:string|null};
 views:number;downloads:number;publishedAt:string;allowDownload:boolean;camera:Record<string,string|number>;
};
export type GalleryFeed = {items:GalleryPhotoCard[];total:number;allPhotoCount:number;page:number;pageCount:number;categories:GalleryCategory[];
 filters:{category:string;photographer:string;q:string;tag:string;sort:'newest'|'views'|'downloads';page:number;pageSize:number}};
export type GalleryHome = {lead:GalleryPhotoCard|null;recent:GalleryPhotoCard[];categories:GalleryCategory[]};
export type GalleryPhotographer = {slug:string;name:string;initials:string;bio:string|null;fullBio:string|null;
 title:string|null;affiliation:string|null;email:string|null;photo:string|null;cover:string|null;
 links:{label:string;url:string}[];since:string|null;counts:{photos:number;views:number;downloads:number};
 redirect:string|null};
