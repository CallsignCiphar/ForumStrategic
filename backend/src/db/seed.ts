/**
 * Development / preview seed. Run against an empty database: `pnpm db:reset && pnpm db:seed`.
 *  - imports the Atlas flashpoints
 *  - creates accounts for every role with random passwords, written to
 *    backend/dev-accounts.local.md (git-ignored, owner-only permissions)
 *  - creates submissions in every workflow stage, reviews, published Studio
 *    articles, applications and moderation reports
 * People and institutions are invented. Never run against production.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { paragraphsToHtml } from "../lib/paragraphs";
import { hashPassword } from "../server/password";
import * as schema from "./schema";
import { FLASHPOINTS } from "../../../frontend/src/mock/flashpoints";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed production.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });
const DAY = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY);
const pw = () => randomBytes(12).toString("base64url") + "-Aa1";

type Acct = { key: string; email: string; name: string; roles: schema.Role[]; title?: string; affiliation?: string; expertise?: string[]; status?: "suspended" | "banned"; reason?: string; mfa?: boolean; joined: number; lastLogin?: number };
const A: Acct[] = [
  { key: "super_admin", email: "superadmin@psf.test", name: "Farhan Ali", roles: ["super_admin"], title: "Platform Director", joined: 220, lastLogin: 0 },
  { key: "admin", email: "admin@psf.test", name: "Saad Mirza", roles: ["admin"], title: "Operations Lead", joined: 210, lastLogin: 1 },
  { key: "moderator", email: "moderator@psf.test", name: "Zainab Ahmed", roles: ["moderator"], title: "Managing Editor", joined: 200, lastLogin: 0 },
  { key: "moderator2", email: "mehwish.qadir@psf.test", name: "Mehwish Qadir", roles: ["moderator"], title: "Standards Editor", joined: 150, lastLogin: 2 },
  { key: "editor", email: "editor@psf.test", name: "Usman Tariq", roles: ["editor"], title: "Section Editor, Defence", expertise: ["Defence industry", "Naval affairs"], joined: 190, lastLogin: 0 },
  { key: "editor2", email: "rabia.anwar@psf.test", name: "Rabia Anwar", roles: ["editor"], title: "Section Editor, Geopolitics", expertise: ["Afghanistan", "Middle East"], joined: 160, lastLogin: 1 },
  { key: "editor3", email: "kashif.mehmood@psf.test", name: "Kashif Mehmood", roles: ["editor"], title: "Research Editor", expertise: ["Peer review", "Methods"], joined: 120, lastLogin: 3 },
  { key: "reviewer1", email: "reviewer1@psf.test", name: "Dr. Sara Malik", roles: ["reviewer"], title: "Associate Professor, International Relations", affiliation: "Margalla University, Islamabad", expertise: ["Maritime security", "Naval strategy"], joined: 180, lastLogin: 0 },
  { key: "reviewer2", email: "reviewer2@psf.test", name: "Prof. Imran Qureshi", roles: ["reviewer"], title: "Professor of Strategic Studies", affiliation: "Indus Institute of Strategic Affairs, Islamabad", expertise: ["Nuclear deterrence", "Arms control"], joined: 180, lastLogin: 2 },
  { key: "reviewer3", email: "nadia.hussain@psf.test", name: "Dr. Nadia Hussain", roles: ["reviewer"], title: "Senior Fellow", affiliation: "Khyber Policy Centre, Peshawar", expertise: ["Counterterrorism", "Afghanistan", "Border security"], joined: 170, lastLogin: 4 },
  { key: "reviewer4", email: "omar.farooq@psf.test", name: "Air Cdre (R) Omar Farooq", roles: ["reviewer"], title: "Visiting Fellow", affiliation: "Aerospace Policy Forum, Rawalpindi", expertise: ["Air power", "Procurement"], joined: 140, lastLogin: 6 },
  { key: "reviewer5", email: "bilal.ahmed@psf.test", name: "Dr. Bilal Ahmed", roles: ["reviewer", "contributor"], title: "Assistant Professor, Media and Security Studies", affiliation: "Makran University, Karachi", expertise: ["Information operations", "Cyber policy"], joined: 130, lastLogin: 1 },
  { key: "reviewer6", email: "kamran.shah@psf.test", name: "Dr. Kamran Shah", roles: ["reviewer", "contributor"], title: "Lecturer in Military History", affiliation: "Potohar College of Military History, Rawalpindi", expertise: ["Military history", "Crisis studies"], joined: 110, lastLogin: 9 },
  { key: "reviewer7", email: "hina.baloch@psf.test", name: "Dr. Hina Baloch", roles: ["reviewer"], title: "Assistant Professor, Economics", affiliation: "Makran University, Karachi", expertise: ["Blue economy", "Development"], joined: 90, lastLogin: 5 },
  { key: "contributor", email: "contributor@psf.test", name: "Hamza Raza", roles: ["contributor"], title: "PhD Candidate, Defence and Strategic Studies", affiliation: "Margalla University, Islamabad", expertise: ["Naval industry", "Defence economics"], joined: 150, lastLogin: 0 },
  { key: "contributor2", email: "contributor2@psf.test", name: "Ayesha Siddiqui", roles: ["contributor"], title: "MPhil Student, Peace and Conflict Studies", affiliation: "Ravi University, Lahore", expertise: ["Education policy", "Human security"], joined: 140, lastLogin: 1 },
  { key: "contributor3", email: "mariam.khan@psf.test", name: "Mariam Khan", roles: ["contributor"], title: "MPhil Student, Maritime Studies", affiliation: "Arabian Sea Maritime Institute, Karachi", expertise: ["Ports", "Fisheries"], joined: 100, lastLogin: 2 },
  { key: "contributor4", email: "taimur.hassan@psf.test", name: "Taimur Hassan", roles: ["contributor"], title: "Defence analyst", expertise: ["Naval affairs", "Missiles"], joined: 210, lastLogin: 4 },
  { key: "contributor5", email: "fatima.zahra@psf.test", name: "Fatima Zahra", roles: ["contributor"], title: "Research Associate", affiliation: "Indus Institute of Strategic Affairs, Islamabad", expertise: ["Cyber policy", "Data protection"], joined: 75, lastLogin: 1 },
  { key: "contributor6", email: "ali.raza.khan@psf.test", name: "Ali Raza Khan", roles: ["contributor"], title: "Former journalist, now independent researcher", expertise: ["Afghanistan", "Militancy"], joined: 60, lastLogin: 3 },
  { key: "contributor7", email: "sana.javed@psf.test", name: "Sana Javed", roles: ["contributor"], title: "BS student, International Relations", affiliation: "Ravi University, Lahore", expertise: ["Middle East"], joined: 30, lastLogin: 2 },
  { key: "reader", email: "reader@psf.test", name: "Bilal Khan", roles: [], joined: 45, lastLogin: 1 },
  { key: "reader2", email: "amna.sheikh@psf.test", name: "Amna Sheikh", roles: [], joined: 40, lastLogin: 0 },
  { key: "reader3", email: "waqas.jamil@psf.test", name: "Waqas Jamil", roles: [], joined: 33, lastLogin: 5 },
  { key: "reader4", email: "noor.fatima@psf.test", name: "Noor Fatima", roles: [], joined: 21, lastLogin: 2 },
  { key: "reader5", email: "daniyal.awan@psf.test", name: "Daniyal Awan", roles: [], joined: 14, lastLogin: 1 },
  { key: "reader6", email: "hira.malik@psf.test", name: "Hira Malik", roles: [], joined: 9, lastLogin: 0 },
  { key: "reader7", email: "zeeshan.ali@psf.test", name: "Zeeshan Ali", roles: [], joined: 5, lastLogin: 0 },
  { key: "suspended", email: "spam.account@psf.test", name: "Rana Shahid", roles: [], status: "suspended", reason: "Repeated promotional links posted in report forms.", joined: 12, lastLogin: 3 },
  { key: "banned", email: "impersonator@psf.test", name: "Col. (fake) A. Rehman", roles: [], status: "banned", reason: "Impersonated a serving officer in an application.", joined: 20, lastLogin: 8 },
];

/** Manuscript text — careful, general analysis; no invented statistics. */
const TEXT: Record<string, string[]> = {
  sea: [
    "Naval power in the Arabian Sea is shaped less by headline platforms than by the less visible systems that keep them at sea: dockyards, spares, training pipelines and the ability to integrate sensors and weapons locally.",
    "For Pakistan, the central question is how much of that system can be built at home. Local construction under technology transfer has moved hull work to Karachi; the harder step is integration, where the most valuable knowledge sits.",
    "This paper traces that shift programme by programme and asks what policy choices would make the next step more likely: contract terms that reward integration work, steady funding that lets suppliers invest, and a workforce strategy that keeps skilled engineers in the yard.",
    "It concludes that self-reliance is best understood as a ladder rather than a switch. Each rung — fabrication, outfitting, integration, design — depends on the one below it, and skipping rungs has rarely worked for any navy.",
    "The policy implication is patience with direction: fewer, larger programmes, each deliberately moving one more rung of work onshore.",
  ],
  cyber: [
    "Most damaging cyber incidents against public institutions do not begin with exotic techniques. They begin with reused passwords, unpatched systems and staff who were never shown what a convincing phishing message looks like.",
    "This piece argues that resilience is mainly an organisational problem. Institutions that know what they own, who can access it and how to restore it recover quickly; those that do not are surprised repeatedly.",
    "It proposes a short baseline for ministries, universities and media organisations: an asset inventory, multi-factor sign-in for every account with privileges, tested offline backups, a named incident lead, and a rehearsed plan for the first 24 hours.",
    "Information operations follow the same logic. Credibility is built before a crisis by institutions that correct themselves openly; it cannot be manufactured once false narratives are already moving.",
    "None of this is glamorous, which is precisely why it is neglected — and why it is the highest-return investment available.",
  ],
  afghanistan: [
    "Security on Pakistan’s western border has always depended on politics as much as on patrols. The fencing project changed the geography of crossings; it did not change the incentives of the groups that use them.",
    "Since 2021, the relationship with the authorities in Kabul has become the decisive variable. Cooperation on militant sanctuaries has been uneven, and periods of tension have coincided with sharper violence in the border districts.",
    "This paper examines three policy levers — diplomacy with Kabul, intelligence cooperation and governance in the merged districts — and argues that progress on the third is the most neglected and the most durable.",
    "Communities that see schools, courts and jobs arrive with the state are less available to militant recruiters, whatever happens across the border.",
  ],
  "strategic-systems": [
    "Deterrence in South Asia rests on uncertainty in one direction and clarity in another: adversaries must be uncertain about how far escalation could go, but certain about what would trigger it.",
    "Short-range systems complicate that balance. They are designed to deter limited conventional offensives, yet they also raise questions about command arrangements and the speed at which a crisis could move.",
    "This brief sets out how crisis communication, notification regimes and declaratory clarity can reduce the chance of misreading without weakening deterrence.",
    "Its recommendations are modest by design. In a region where trust is scarce, small, verifiable steps tend to survive changes of government and periods of tension better than ambitious frameworks.",
  ],
  economy: [
    "Pakistan’s coastline is one of its least-used assets. Ports, fisheries, shipping services and coastal tourism all have room to grow, but each depends on security at sea and on governance on shore.",
    "Illegal and unregulated fishing depletes stocks that coastal communities rely on. Port competitiveness depends on predictable security and insurance costs. Offshore resources need surveillance and response capacity.",
    "This paper argues that maritime security and the blue economy should be planned together, with shared data between civilian agencies and the navy, and with coastal communities treated as partners rather than bystanders.",
    "Growth that bypasses the coast’s residents is fragile; growth that includes them strengthens security as well as livelihoods.",
  ],
  policy: [
    "Universities are rarely mentioned in national security strategies, yet they train the people who staff every institution a state relies on in a crisis.",
    "This paper reads higher-education policy as a resilience measure: it shapes research capacity, public trust in expertise and the quality of policy debate itself.",
    "It recommends stable research funding tied to outcomes, stronger links between universities and public institutions, and protection for academic freedom as a source of credible, independent analysis.",
    "Strategic depth, in this sense, is built in classrooms and laboratories as well as on borders.",
  ],
  air: [
    "Air forces with finite budgets must balance a small number of highly capable aircraft against larger fleets of affordable multirole fighters.",
    "Domestic co-production changes the calculation. An aircraft built and supported locally offers better value per flying hour than its purchase price suggests, and it keeps skills and supply chains at home.",
    "This brief recommends a force structure anchored on upgraded, locally produced aircraft, with a smaller high-end fleet for the most demanding missions.",
    "It treats sustainment — engines, spares and maintenance capacity — as a first-order criterion, because availability, not inventory, decides what an air force can do on a given day.",
  ],
  "middle-east": [
    "Pakistan’s relationships in the Gulf combine economic dependence, a large diaspora and long-standing security ties. Regional tensions therefore reach Pakistan quickly, through remittances, energy prices and domestic opinion.",
    "This paper maps those transmission channels and argues for a policy of active balance: close ties with Gulf partners, a working relationship with Iran as a neighbour, and consistent support for de-escalation.",
    "Balance is not passivity. It requires investment in diplomacy, in consular capacity for workers abroad, and in energy diversification that reduces exposure to any single route.",
  ],
  battles: [
    "Military history is most useful when it is read for decisions rather than for glory. The questions that mattered to commanders — what did they know, when, and what could they reasonably infer — are the same questions that matter today.",
    "This paper revisits a period of crisis to examine how intentions were signalled and misread, and how direct communication between leaders eventually lowered the temperature.",
    "Its lessons are practical: notify large exercises, keep channels open at more than one level, and treat ambiguity as a hazard to be managed rather than an advantage to be exploited.",
  ],
};
const body = (k: string) => (TEXT[k] ?? TEXT.policy).join("\n\n");

async function main() {
  // Flashpoints
  for (const f of FLASHPOINTS) {
    await db.insert(schema.flashpoints).values({
      id: f.id, name: f.name, short: f.short, status: f.status, region: f.region, parties: f.parties,
      lon: f.coord[0], lat: f.coord[1], radiusLon: f.radius[0], radiusLat: f.radius[1], summary: f.summary,
      milestones: f.milestones, whyItMatters: f.whyItMatters, storySlugs: f.storySlugs, trackerSlug: f.trackerSlug ?? null, reviewedAt: ago(3),
    }).onConflictDoNothing();
  }
  console.log(`✓ flashpoints: ${FLASHPOINTS.length}`);

  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, "superadmin@psf.test")).limit(1);
  if (exists) { console.log("• accounts already exist — run `pnpm db:reset` first for a fresh seed"); return; }

  // Accounts
  const id: Record<string, string> = {};
  const lines = ["# Preview accounts (development only)", "", "Generated by `pnpm db:seed`. Never use these anywhere else.", "", "| Key | Email | Password | Roles |", "|---|---|---|---|"];
  for (const a of A) {
    const password = pw();
    const [u] = await db.insert(schema.users).values({
      email: a.email, name: a.name, passwordHash: await hashPassword(password), emailVerifiedAt: ago(a.joined - 0.01), passwordChangedAt: ago(a.joined),
      status: a.status ?? "active", statusReason: a.reason ?? null, suspendedUntil: a.status === "suspended" ? new Date(Date.now() + 9 * DAY) : null,
      createdAt: ago(a.joined), lastLoginAt: a.lastLogin === undefined ? null : ago(a.lastLogin + 0.1),
    }).returning();
    id[a.key] = u.id;
    for (const r of a.roles) await db.insert(schema.userRoles).values({ userId: u.id, role: r, grantedAt: ago(a.joined - 1) });
    await db.insert(schema.profiles).values({ userId: u.id, slug: a.email.split("@")[0].replace(/\./g, "-"), title: a.title ?? null, affiliation: a.affiliation ?? null, expertise: a.expertise ?? [], isPublic: a.roles.length > 0 });
    lines.push(`| ${a.key} | ${a.email} | \`${password}\` | ${a.roles.join(", ") || "reader"} |`);
  }
  writeFileSync(new URL("../../dev-accounts.local.md", import.meta.url), lines.join("\n") + "\n", { mode: 0o600 });
  console.log(`✓ accounts: ${A.length} (credentials in backend/dev-accounts.local.md)`);

  // Submissions
  const ev = (submissionId: string, actor: string, kind: string, d: number, note?: string, visible = true) =>
    db.insert(schema.submissionEvents).values({ submissionId, actorId: id[actor], kind, note: note ?? null, visibleToAuthor: visible, createdAt: ago(d) });
  type S = { author: string; status: schema.SubmissionStatus; title: string; type: string; topic: string; sub: string; text: string; abstract: string; keywords: string[]; days: number; editor?: string };
  const make = async (x: S) => {
    const [s] = await db.insert(schema.submissions).values({
      authorId: id[x.author], status: x.status, title: x.title, type: x.type, areaTopic: x.topic, areaSub: x.sub, abstract: x.abstract, keywords: x.keywords,
      submittedAt: x.status === "draft" ? null : ago(x.days), editorId: x.editor ? id[x.editor] : null, createdAt: ago(x.days + 2), updatedAt: ago(Math.max(0, x.days - 6)),
      code: undefined as unknown as string,
    }).returning();
    await db.insert(schema.submissionVersions).values({ submissionId: s.id, version: 1, body: body(x.text), createdAt: ago(x.days) });
    await ev(s.id, x.author, "created", x.days + 2);
    if (x.status !== "draft") await ev(s.id, x.author, "submitted", x.days);
    if (x.editor) await ev(s.id, x.editor, "editor_assigned", x.days - 1, `Handled by ${A.find((a) => a.key === x.editor)!.name}`);
    return s;
  };
  const review = (submissionId: string, reviewer: string, status: "invited" | "accepted" | "submitted" | "declined", rec?: "accept" | "minor_revisions" | "major_revisions" | "reject", toAuthor?: string, d = 5) =>
    db.insert(schema.reviewAssignments).values({ submissionId, reviewerId: id[reviewer], version: 1, status, invitedBy: id.editor, dueAt: new Date(Date.now() + (21 - d) * DAY), recommendation: rec ?? null, commentsToAuthor: toAuthor ?? null, submittedAt: status === "submitted" ? ago(d) : null, createdAt: ago(d + 10) });

  const R = {
    good: "The paper asks a clear question and answers it with care. The argument would be stronger with a short section on alternative explanations, and the conclusion should distinguish more sharply between what the evidence shows and what the author recommends. Minor edits to the introduction would help non-specialist readers.",
    minor: "A useful contribution with a sensible structure. Please clarify how sources were selected, add a sentence on the limits of open-source evidence, and tighten the recommendations so that each one follows from a finding. With these changes I would support publication.",
    major: "The topic is important, but the manuscript currently describes more than it analyses. I would ask the author to state the research question explicitly, explain the method, and engage with at least two competing interpretations before drawing conclusions.",
  };

  await make({ author: "contributor", status: "draft", title: "Gwadar and the economics of port security", type: "Research paper", topic: "national-affairs", sub: "economy", text: "economy", abstract: "Ports compete on cost, speed and predictability. This paper examines how security conditions shape the commercial prospects of Gwadar and what a credible security model for the port would require.", keywords: ["Gwadar", "Ports", "CPEC"], days: 2 });
  await make({ author: "contributor7", status: "draft", title: "The Gulf, remittances and Pakistan’s exposure to regional crises", type: "Emerging Scholars", topic: "geopolitics", sub: "middle-east", text: "middle-east", abstract: "Regional tensions reach Pakistan through remittances, energy prices and public opinion. This paper maps those channels.", keywords: ["Gulf", "Remittances"], days: 1 });

  await make({ author: "contributor2", status: "submitted", title: "Universities as a pillar of national resilience", type: "Emerging Scholars", topic: "national-affairs", sub: "policy", text: "policy", abstract: "Higher education trains the people who staff every institution a state relies on in a crisis. This paper reads university policy as a resilience measure and proposes three reforms.", keywords: ["Higher education", "Resilience", "Research funding"], days: 3 });
  await make({ author: "contributor5", status: "submitted", title: "Cyber resilience for public institutions: a baseline that works", type: "Policy brief", topic: "defence", sub: "cyber", text: "cyber", abstract: "Most damaging incidents begin with basic weaknesses. This brief proposes a five-point baseline for ministries, universities and media organisations.", keywords: ["Cyber security", "Public sector", "Incident response"], days: 2 });

  const desk = await make({ author: "contributor6", status: "desk_review", title: "Governance in the merged districts and the limits of fencing", type: "Research paper", topic: "geopolitics", sub: "afghanistan", text: "afghanistan", abstract: "Physical barriers changed routes, not incentives. This paper argues that governance in the merged districts is the most durable lever against militancy.", keywords: ["FATA merger", "Border security", "Governance"], days: 9, editor: "editor2" });
  await review(desk.id, "reviewer3", "invited", undefined, undefined, 1);

  const inReview = await make({ author: "contributor", status: "in_review", title: "Shipbuilding self-reliance and Pakistan’s naval industrial base", type: "Research paper", topic: "defence", sub: "sea", text: "sea", abstract: "This paper examines how technology-transfer agreements changed the role of Karachi’s shipyard and asks what would move integration work, the most valuable part of shipbuilding, onshore.", keywords: ["Naval industry", "Technology transfer", "KS&EW"], days: 20, editor: "editor" });
  await review(inReview.id, "reviewer1", "submitted", "minor_revisions", R.minor, 2);
  await review(inReview.id, "reviewer2", "accepted", undefined, undefined, 1);
  await ev(inReview.id, "editor", "sent_to_review", 18);
  await ev(inReview.id, "reviewer1", "review_submitted", 2);

  const inReview2 = await make({ author: "reviewer5", status: "in_review", title: "Narrative resilience in a crisis: speed, credibility and trust", type: "Research paper", topic: "defence", sub: "cyber", text: "cyber", abstract: "Information operations accompany every regional crisis. This paper argues that credibility built in peacetime matters more than the volume of counter-messaging.", keywords: ["Information operations", "Disinformation"], days: 14, editor: "editor3" });
  await review(inReview2.id, "reviewer6", "accepted", undefined, undefined, 3);
  await review(inReview2.id, "reviewer3", "invited", undefined, undefined, 2);
  await ev(inReview2.id, "editor3", "sent_to_review", 12);

  const revisions = await make({ author: "contributor4", status: "revisions_requested", title: "Air power choices: the high–low mix", type: "Policy brief", topic: "defence", sub: "air", text: "air", abstract: "A small advanced fleet or a larger affordable one? This brief sets out the trade-offs and recommends a force structure anchored on domestic production.", keywords: ["Air power", "Procurement"], days: 30, editor: "editor" });
  await review(revisions.id, "reviewer4", "submitted", "major_revisions", R.major, 6);
  await ev(revisions.id, "editor", "revisions_requested", 4, "Please shorten the background section, state the research question in the first paragraph, and add a costed comparison of the two options.");

  const awaiting = await make({ author: "contributor2", status: "awaiting_approval", title: "Deterrence stability and short-range systems", type: "Policy brief", topic: "defence", sub: "strategic-systems", text: "strategic-systems", abstract: "How short-range systems are presented in Pakistani strategic debate, and three practical measures for crisis stability.", keywords: ["Deterrence", "Crisis stability"], days: 40, editor: "editor" });
  await review(awaiting.id, "reviewer2", "submitted", "accept", R.good, 7);
  await review(awaiting.id, "reviewer1", "submitted", "minor_revisions", R.minor, 6);
  await ev(awaiting.id, "editor", "recommended", 1, "Both reviewers supportive; minor edits made in copy. Ready for final approval.");

  const awaiting2 = await make({ author: "contributor3", status: "awaiting_approval", title: "Blue economy, blue security", type: "Emerging Scholars", topic: "national-affairs", sub: "economy", text: "economy", abstract: "Maritime economic growth depends on secure sea lanes and good governance on shore. This paper argues they should be planned together.", keywords: ["Blue economy", "Fisheries", "Maritime security"], days: 35, editor: "editor2" });
  await review(awaiting2.id, "reviewer7", "submitted", "accept", R.good, 8);
  await review(awaiting2.id, "reviewer1", "submitted", "accept", R.good, 9);
  await ev(awaiting2.id, "editor2", "recommended", 2, "Strong Emerging Scholars paper; mentor sign-off received.");

  const rejected = await make({ author: "contributor7", status: "rejected", title: "A new world order is coming", type: "Opinion", topic: "geopolitics", sub: "middle-east", text: "middle-east", abstract: "An opinion piece on shifting global power.", keywords: ["Geopolitics"], days: 25, editor: "editor2" });
  await ev(rejected.id, "editor2", "desk_rejected", 22, "Thank you for writing to us. The piece makes broad claims without evidence or a clear link to Pakistan’s interests. We’d welcome a revised pitch focused on one region and one question.");

  // Published Studio articles (appear on the website)
  const published: { s: S; slug: string; format: string; summary: string }[] = [
    { slug: "cyber-resilience-starts-with-the-basics", format: "Analysis", summary: "Most damaging cyber incidents against public institutions begin with basic weaknesses. A five-point baseline would prevent most of them.",
      s: { author: "contributor5", status: "published", title: "Cyber resilience starts with the basics", type: "Analysis", topic: "defence", sub: "cyber", text: "cyber", abstract: "", keywords: ["Cyber security", "Public sector"], days: 12, editor: "editor3" } },
    { slug: "why-the-arabian-sea-matters-more-than-ever", format: "Analysis", summary: "Ports, fisheries and sea lanes are central to Pakistan’s economic future — and each depends on security at sea.",
      s: { author: "contributor3", status: "published", title: "Why the Arabian Sea matters more than ever", type: "Analysis", topic: "national-affairs", sub: "economy", text: "economy", abstract: "", keywords: ["Arabian Sea", "Blue economy"], days: 19, editor: "editor" } },
    { slug: "reading-history-for-decisions-not-glory", format: "Explainer", summary: "Military history is most useful when it asks what commanders knew, when, and what they could reasonably infer.",
      s: { author: "reviewer6", status: "published", title: "Reading history for decisions, not glory", type: "Analysis", topic: "history", sub: "battles", text: "battles", abstract: "", keywords: ["Military history", "Crisis signalling"], days: 26, editor: "editor3" } },
  ];
  for (const p of published) {
    const sub = await make({ ...p.s, abstract: p.summary });
    const [post] = await db.insert(schema.posts).values({
      slug: p.slug, source: "studio", status: "published", title: p.s.title, summary: p.summary, format: p.format, topic: p.s.topic, subtopic: p.s.sub,
      tags: p.s.keywords, bodyHtml: paragraphsToHtml(body(p.s.text)), authorId: id[p.s.author], byline: A.find((a) => a.key === p.s.author)!.name,
      publishedAt: ago(p.s.days - 8), statusChangedBy: id.moderator, statusChangedAt: ago(p.s.days - 8), createdAt: ago(p.s.days - 8),
    }).returning();
    await db.update(schema.submissions).set({ publishedPostId: post.id }).where(eq(schema.submissions.id, sub.id));
    await ev(sub.id, "moderator", "approved", p.s.days - 7);
    await ev(sub.id, "moderator", "published", p.s.days - 8, `/articles/${p.slug}`);
  }
  console.log("✓ submissions: 14 (3 published as articles)");

  // Applications
  const apps: [string, "contributor" | "reviewer", string, string, ("approved" | "rejected")?][] = [
    ["reader", "contributor", "I have reported on maritime affairs for five years and would like to write analysis on port development and sea-lane security for PSF readers.", "BS Mass Communication; staff reporter"],
    ["reader2", "contributor", "I am completing an MPhil on water security in the Indus basin and would like to contribute a policy brief on transboundary water cooperation.", "MPhil candidate, Ravi University"],
    ["reader3", "reviewer", "Retired naval engineer with 25 years in shipbuilding and refits. I can review manuscripts on naval industry and maintenance.", "BE Mechanical; Commander (retd)"],
    ["reader4", "contributor", "Student researcher interested in the Atlas: I would like to help track open-source reporting on the Red Sea and Gulf shipping.", "BS International Relations"],
    ["reader5", "contributor", "Short note: I want to write.", "", "rejected"],
    ["contributor5", "reviewer", "Research associate in cyber policy; happy to review submissions on data protection and incident response.", "MS Information Security", "approved"],
  ];
  for (const [k, kind, statement, credentials, decided] of apps) {
    await db.insert(schema.applications).values({ userId: id[k], kind, statement, credentials, status: decided ?? "pending", decidedBy: decided ? id.moderator : null, decidedAt: decided ? ago(3) : null, note: decided === "rejected" ? "Please tell us what you would like to write about and why — we’d be glad to hear from you again." : null, createdAt: ago(decided ? 8 : 2) });
  }

  // Reports
  const reports: [string, string, string, string, ("actioned" | "dismissed")?][] = [
    ["post", "paksitan-ttp-and-iea", "inaccurate", "The date given for the end of the ceasefire in paragraph three appears to be off by a month."],
    ["post", "babur-cruise-missile", "misleading", "The headline suggests a capability the article itself describes as untested."],
    ["post", "the-story-of-the-blown-up-generation", "security", "One photo may show an identifiable minor; please check whether faces should be blurred."],
    ["post", "pakistan-air-force-the-nations-pride", "copyright", "The lead image appears to belong to a photographer who was not credited.", "actioned"],
    ["post", "operation-brasstacks", "other", "Great article!", "dismissed"],
  ];
  for (const [t, target, reason, details, done] of reports) {
    await db.insert(schema.reports).values({ targetType: t, targetId: target, reason, details, reporterId: id.reader2, status: done ?? "open", handledBy: done ? id.moderator : null, handledAt: done ? ago(1) : null, resolution: done === "actioned" ? "Credit added after confirming with the photographer." : done === "dismissed" ? "Not a problem report." : null, createdAt: ago(done ? 4 : 1) });
  }

  // Newsletter + a little audit history
  for (let i = 0; i < 40; i++) await db.insert(schema.newsletterSubscribers).values({ email: `reader${i + 1}@example.test`, status: i % 5 ? "confirmed" : "pending", createdAt: ago(i), confirmedAt: i % 5 ? ago(i) : null });
  const audits: [string, string, string?, string?][] = [["moderator", "post.status.published"], ["admin", "user.role_granted", "user", id.contributor5], ["moderator", "application.approved", "user", id.contributor5], ["admin", "user.suspended", "user", id.suspended], ["super_admin", "user.banned", "user", id.banned], ["editor", "atlas.flashpoint_updated", "flashpoint", "loc-kashmir"]];
  for (const [k, action, tt, ti] of audits) await db.insert(schema.auditLog).values({ actorId: id[k], actorEmail: A.find((a) => a.key === k)!.email, action, targetType: tt ?? null, targetId: ti ?? null, ip: "10.0.0.12", createdAt: ago(3) });
  console.log("✓ applications: 6 · reports: 5 · newsletter: 40");
}

await main();
await pool.end();
