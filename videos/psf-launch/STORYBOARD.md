---
format: 1920x1080
duration: 90s
message: "One place to understand Pakistan's strategic world — read it, map it, research it, publish it."
arc: Future Pacing with feature-benefit progression — hook → promise → product → read → map → research → publish → trust → pocket → for everyone → CTA
audience: General readers, students and academics, researchers, policymakers
mode: autonomous
music: none
---

## Video direction

- **Palette (frame.md):** canvas = Heritage Navy `cream` (#1C2C59) with the deeper `cream-2` (#0F1A36) for vignettes and stage floors; type = `ink` (#FFFFFF); the one accent = Emblem Gold `pink` (#F1BB3E) — key words, rules, rings, the active state; Editorial Blue `pink-deep` (#1167B1) only for UI highlights inside screens; soft golds (`green`/`green-lite`) for secondary labels. Screens keep their own true colours — never tint a captured screen.
- **Type:** display/headline ramp (Source Serif 4) for every spoken idea on a bare field; label/caption-mono ramp (JetBrains Mono, uppercase, tracked) for chapter chrome such as `01 · READ`, `02 · MAP`. Top-bar chrome on every frame: small `PAKISTAN STRATEGIC FORUM` label left, chapter counter right, thin gold hairline under it.
- **Screens as heroes:** captured screens sit in a borderless window card (6px radius, subtle navy shadow, no browser chrome) on the navy field, never smaller than ~60% of frame width; phone screens are already framed in their iPhone body.
- **Motion grammar:** `power3` long-tail settles; camera moves are slow pushes / pans on one `.world` wrapper per frame; every piece reveals on its spoken cue (VO-paced), never front-loaded; holds are still with subtle jitter at most. Within-frame screen changes use cut-the-curve or zoom-through seams.
- **Rhythm / held frames:** Frame 2 ends on a held emblem breath; Frame 6 resolves to a still read on key findings; Frame 10 is the quiet breather before the CTA; Frame 11 holds the lockup. Frames 4, 5, 7 carry the most motion (feature energy peaks at the Atlas).
- **Negative list:** no stock footage, no purple/blue "AI" gradients, no floating bokeh, no real cursor arrows except the one designed cursor in Frame 4, no invented statistics or UI that isn't in the captured screens, no bouncy/elastic entrances, no slideshow (front-load-then-freeze), no screensaver drift (everything floating independently), nothing important in the bottom ~17%.

## Frame 1 — The world moves
- src: compositions/frames/01-world-moves.html

- type: hook
- duration: 6.631s
- transition_in: cut
- scene: Navy field; serif lines land one by one — a border flares, a sea lane closes, a missile is tested
- voiceover: "Every day, the world moves. A border flares. A sea lane closes. A missile is tested."
- asset_candidates: none
- status: animated
- blueprint: kinetic-type-beats (Adapt)
- focal: none — type is the hero
- roles: (no assets)
- sfx: impact-bass-1
Adapt: keep the statement-built-across-beats signature; each event is its own full-screen beat, landing on the narrator's word, then they stack as a quiet list.
Scene 1 (0.0–1.9s): navy field with a faint dotted-world texture at 15% (deep `cream-2` vignette). As the VO says "Every day, the world moves." the line types in centred in display serif, white; a thin gold rule draws under "moves". Centered, ~55% width.
Scene 2 (1.9–3.3s): hard-cut beat — "A border flares." slams centre in headline serif; a small red-orange glow pulses once behind it (status colour from the Atlas).
Scene 3 (3.3–4.6s): hard-cut — "A sea lane closes." replaces it; a blue glow pulse.
Scene 4 (4.6–6.6s): hard-cut — "A missile is tested." replaces it; then all three slide up into a left-aligned stack of small mono labels with their glow dots (asymmetric 60/40), holding still as the beat closes.

Cold open on stakes, not on the product. Three short events land alone, each a beat — the viewer feels the pace of the news.

## Frame 2 — Understand why
- src: compositions/frames/02-understand-why.html

- type: hook
- duration: 6.745s
- transition_in: crossfade
- scene: "what happened" strikes through, "why it matters" rises in gold; the PSF emblem blooms
- voiceover: "And every time, Pakistan needs to understand — not just what happened, but why it matters."
- asset_candidates: assets/psf-emblem-512.png — PSF emblem
- status: animated
- blueprint: kinetic-type-beats (Adapt)
- focal: psf-emblem-512.png
- roles: psf-emblem-512.png = cutout (centred roundel)
- handoff_out: "PSF emblem — centre x=960 y=470, 340px wide, scale 1, opacity 1, motionless at the cut"
- sfx: riser, sparkle
Adapt: keep the word-beats-resolving-into-a-logo signature.
Scene 1 (0.0–2.3s): "Pakistan needs to understand" builds word-by-word, centred, headline serif white.
Scene 2 (2.3–4.4s): on "not just what happened" a second line appears in muted white; on "but why it matters" a gold marker strike runs through "what happened" and "why it matters" rises beneath it in gold display serif.
Scene 3 (4.4–6.7s): the type scale-swaps away into the PSF emblem, which spring-settles centre on a soft gold glow bloom; held breath — still, subtle jitter only.

The promise lands by beat 2: understanding, not just news. Ends on the emblem as the answer.

## Frame 3 — One place
- src: compositions/frames/03-one-place.html

- type: product_intro
- duration: 11.289s
- transition_in: crossfade
- scene: The homepage floats in a browser window; slow push and scroll from the lead story to the trackers strip
- voiceover: "Pakistan Strategic Forum is one place for that understanding — reporting, analysis and research on defence, geopolitics and national security."
- asset_candidates: assets/web-home.png — captured screen; assets/web-latest.png — captured screen
- status: animated
- blueprint: device-surface-showcase (Reproduce — floating-window push-scroll)
- focal: web-home.png
- roles: web-home.png = cutout (hero window) · web-latest.png = supporting (second window)
- handoff_in: "PSF emblem — centre x=960 y=470, 340px wide, scale 1, opacity 1, motionless at the cut; then shrinks toward the window's top-left brand position over the first 1.2s"
- sfx: whoosh-cinematic
Scene 1 (0.0–3.0s): the emblem from Frame 2 shrinks into the top-left of a large window card that rises from below with a 3D tilt flattening to face camera — the homepage (web-home), ~75% of frame. Chapter chrome reads `01 · READ`.
Scene 2 (3.0–6.5s): as the VO says "reporting, analysis and research", three gold mono labels tick in on the right edge one per word (REPORTING · ANALYSIS · RESEARCH); the window slowly pushes in toward the lead story.
Scene 3 (6.5–9.5s): on "defence, geopolitics and national security" the window's content scrolls down (3D page-scroll reveal) to the trackers strip; a second smaller window (web-latest) slides in lower-right overlapping, layered depth.
Scene 4 (9.5–11.3s): both windows settle and hold; labels stay; still read.

First look at the product — calm, premium, real.

## Frame 4 — Every domain
- src: compositions/frames/04-every-domain.html

- type: feature_showcase
- duration: 8.43s
- transition_in: cut
- scene: Cursor opens the Topics mega-menu; Defence's sections light up one by one — Land, Air, Sea, Strategic Systems, Cyber & Information
- voiceover: "Everything is organised the way you think — land, air, sea, strategic systems… and now cyber and information."
- asset_candidates: assets/web-topics-menu.png — captured screen; assets/web-topics.png — captured screen
- status: animated
- blueprint: cursor-ui-demo (Adapt — locked stage, element swaps)
- focal: web-topics-menu.png
- roles: web-topics-menu.png = cutout (hero window) · web-topics.png = supporting (back layer)
- sfx: click-soft
Adapt: keep the designed-cursor-drives-the-surface signature, but the camera holds a locked stage and the section items light up as the cursor visits them.
Scene 1 (0.0–1.8s): web-topics-menu window centred (~80%), Topics panel open; a designed gold-ringed cursor glides to the "Topics" tab and clicks (ripple). Headline chrome `02 · EVERY DOMAIN`.
Scene 2 (1.8–5.6s): zoom-to-target onto the Defence column; as the VO names them — land, air, sea, strategic systems — each row gets a gold highlight sweep in turn (marker highlight), cursor stepping down.
Scene 3 (5.6–8.4s): on "cyber and information" the Cyber & Information row lights strongest, a small gold "NEW DOMAIN" pill pops beside it, and the camera eases back to show the whole panel; hold.

Breadth of coverage, translated into "easy to find". Cyber gets the emphasis as the modern domain.

## Frame 5 — The Atlas
- src: compositions/frames/05-atlas.html

- type: feature_showcase
- duration: 12.059s
- transition_in: crossfade
- scene: The dotted globe glows with flashpoints; camera dives to South Asia; the Line of Control panel slides in with "why it matters for Pakistan"
- voiceover: "The Atlas puts the world's flashpoints on a living globe — rated by severity, connected to the reporting that explains them… and to why each one matters for Pakistan."
- asset_candidates: assets/web-atlas-world.png — captured screen; assets/web-atlas-loc.png — captured screen; assets/web-atlas-mideast.png — captured screen
- status: animated
- blueprint: camera-journey (Adapt — cursorless flight)
- focal: web-atlas-world.png
- roles: web-atlas-world.png = cutout (globe stage) · web-atlas-loc.png = supporting (destination) · web-atlas-mideast.png = supporting (transit)
- sfx: whoosh-cinematic
Adapt: keep the multi-leg motivated journey across one world; legs are screen-to-screen zoom-throughs instead of 3D flight.
Scene 1 (0.0–3.4s): open full-bleed on web-atlas-world, pushed close on the globe; "THE ATLAS" mono chrome `03 · MAP`; flashpoint glows read; slow push continues as VO says "world's flashpoints on a living globe".
Scene 2 (3.4–6.6s): on "rated by severity" three small status pills (ACTIVE CONFLICT red, HIGH TENSION orange, WATCH blue) stagger in top-left; zoom-through into web-atlas-mideast, panning across the region.
Scene 3 (6.6–9.6s): on "connected to the reporting that explains them" zoom-through again into web-atlas-loc; camera pans right to the Line of Control panel; a gold ring draws around the dotted connection lines.
Scene 4 (9.6–12.1s): on "why each one matters for Pakistan" the "Why it matters for Pakistan" box in the panel gets a gold glow bloom and the camera settles on it; hold still.

The signature feature and the visual spectacle of the film.

## Frame 6 — Research that counts
- src: compositions/frames/06-research.html

- type: feature_showcase
- duration: 9.582s
- transition_in: crossfade
- scene: Research hub hero → paper reader; numbered key findings and the cite panel highlight in turn
- voiceover: "For scholars, PSF Research publishes peer-reviewed papers — free to read, key findings up front, and citations in one click."
- asset_candidates: assets/web-research-hub.png — captured screen; assets/web-paper-body.png — captured screen; assets/web-research-library.png — captured screen
- status: animated
- blueprint: device-surface-showcase (Adapt — showcase carousel)
- focal: web-paper-body.png
- roles: web-research-hub.png = supporting (opening window) · web-paper-body.png = cutout (hero) · web-research-library.png = supporting (back layer)
- sfx: whoosh-short
Scene 1 (0.0–3.0s): web-research-hub window rises centre (~78%) — "Research that shapes Pakistan's strategic debate" headline visible; chrome `04 · RESEARCH`; on "peer-reviewed papers" a gold mono pill PEER-REVIEWED stamps top-right.
Scene 2 (3.0–6.0s): cut-the-curve to web-paper-body sliding in from the right as the hub slides left and dims behind (library window peeks at the back for depth); on "free to read" a pill FREE TO READ joins the first.
Scene 3 (6.0–8.0s): on "key findings up front" zoom-to-target on the numbered key findings box; gold highlight sweeps the three findings in turn.
Scene 4 (8.0–9.6s): on "citations in one click" the camera slides to the Cite panel (APA/Chicago/BibTeX tabs) with a single press ripple on "Copy citation"; hold.

Speaks to the academic audience: credibility and usefulness.

## Frame 7 — Publish and be reviewed
- src: compositions/frames/07-publish.html

- type: benefit_highlight
- duration: 9.625s
- transition_in: cut
- scene: Studio cards assemble — submission editor, contributor dashboard stages, the reviewer's queue — a stage tracker ticks Submitted → Desk check → Peer review → Published
- voiceover: "Researchers submit their work and follow every stage. Senior academics review it, double-blind — so what you read has been tested."
- asset_candidates: assets/studio-new-sub.png — captured screen; assets/studio-contrib-dash.png — captured screen; assets/studio-reviews.png — captured screen; assets/studio-pipeline.png — captured screen
- status: animated
- blueprint: grid-card-assemble (Adapt — accumulating cards + stage tracker)
- focal: studio-pipeline.png
- roles: studio-new-sub.png = supporting · studio-contrib-dash.png = supporting · studio-reviews.png = supporting · studio-pipeline.png = cutout (resolving hero)
- sfx: pop, chime
Adapt: keep the staggered self-assembly; cards arrive on their spoken cues, then a stage tracker completes across the top.
Scene 1 (0.0–2.8s): chrome `05 · PUBLISH`; on "Researchers submit their work" the studio-new-sub card slides in left (asymmetric, ~45% width, slight tilt); a mono line SUBMIT types beneath.
Scene 2 (2.8–4.8s): on "follow every stage" studio-contrib-dash card stacks in centre-right overlapping; a horizontal stage tracker (Submitted · Desk check · Peer review · Revisions · Approval · Published) draws across the top band, dots filling to "Peer review".
Scene 3 (4.8–7.3s): on "Senior academics review it, double-blind" studio-reviews card lands front; a gold DOUBLE-BLIND seal stamps on its corner; tracker dots advance.
Scene 4 (7.3–9.6s): on "what you read has been tested" the three cards scale-swap into the studio-pipeline kanban full window (~80%); the tracker's last dot fills gold to Published; hold.

The publishing promise — the "logged-in" side of the platform.

## Frame 8 — Kept honest
- src: compositions/frames/08-trust.html

- type: benefit_highlight
- duration: 7.193s
- transition_in: crossfade
- scene: Moderation surfaces tile in — content controls, reports queue, users & roles, audit log — a "every action recorded" seal stamps
- voiceover: "Editors and moderators keep it trustworthy — every decision recorded, every account protected."
- asset_candidates: assets/studio-mod-dash.png — captured screen; assets/studio-content.png — captured screen; assets/studio-audit.png — captured screen; assets/studio-users.png — captured screen; assets/studio-account.png — captured screen
- status: animated
- blueprint: grid-card-assemble (Reproduce — tile grid)
- focal: studio-content.png
- roles: studio-content.png = cutout · studio-mod-dash.png = supporting · studio-audit.png = supporting · studio-users.png = supporting · studio-account.png = supporting
- sfx: click
Scene 1 (0.0–2.2s): chrome `06 · TRUST`; on "Editors and moderators keep it trustworthy" studio-mod-dash and studio-content tiles cascade into a 2×2 grid (top row) — layered, slight 3D tilt.
Scene 2 (2.2–4.6s): on "every decision recorded" studio-audit tile drops into the bottom-left slot and its rows get a quick gold scan line; a mono label APPEND-ONLY AUDIT LOG.
Scene 3 (4.6–7.2s): on "every account protected" studio-account (two-factor section) and studio-users tiles fill the last slot as a split; a gold shield-check icon draws itself (SVG self-draw) centred over the grid, then the grid dims to 70% behind it; hold.

Trust as a feature: governance, security, accountability.

## Frame 9 — In your pocket
- src: compositions/frames/09-pocket.html

- type: feature_showcase
- duration: 7.195s
- transition_in: crossfade
- scene: The iPhone app rises; screens cycle Today → Atlas → flashpoint "Following — alerts on" → saved paper
- voiceover: "And it all goes with you. Follow a flashpoint, save a paper… and hear the moment something moves."
- asset_candidates: assets/app-today.png — captured screen; assets/app-atlas.png — captured screen; assets/app-flash.png — captured screen; assets/app-paper.png — captured screen
- status: animated
- blueprint: device-surface-showcase (Reproduce — static tour, phone hero)
- focal: app-flash.png
- roles: app-today.png = cutout (first screen) · app-atlas.png = supporting · app-flash.png = cutout (hero state) · app-paper.png = supporting
- sfx: whoosh, notification
Scene 1 (0.0–2.0s): navy field; the iPhone (app-today) rises from below to centre-right, ~78% of frame height; left side headline in display serif "It all goes with you." builds word by word. Chrome `07 · ANYWHERE`.
Scene 2 (2.0–4.0s): on "Follow a flashpoint" the phone screen cuts to app-atlas then app-flash; a small notification card ("Line of Control — new update") slides down from the phone's top edge with a gold dot.
Scene 3 (4.0–5.6s): on "save a paper" app-paper slides in as a second phone tilted behind-left (layered depth).
Scene 4 (5.6–7.2s): on "hear the moment something moves" the notification card glows gold once; hold both phones still.

The mobile app as the emotional close of the product story — PSF stays with you.

## Frame 10 — For everyone who needs to know
- src: compositions/frames/10-for-everyone.html

- type: benefit_highlight
- duration: 5.465s
- transition_in: cut
- scene: Pinned line "For the" while the audience cycles — curious reader · student · researcher · decision-maker
- voiceover: "For the curious reader. The student. The researcher. The decision-maker."
- asset_candidates: none
- status: animated
- blueprint: fixed-anchor-cycle (Reproduce)
- focal: none — type is the hero
- roles: (no assets)
- sfx: none
Scene 1 (0.0–1.3s): pinned anchor "For the" in display serif sits left-of-centre; first audience "curious reader." rolls into the slot in gold.
Scene 2 (1.3–4.2s): hard-cut token cycle on each spoken audience — "student." · "researcher." · "decision-maker." — the anchor never moves; behind it, faint mono kicker words (READ · LEARN · PUBLISH · DECIDE) appear one per token at 20%.
Scene 3 (4.2–5.5s): the slot settles on "decision-maker."; everything holds still — the quiet breather before the lockup.

Each viewer finds themselves in the film.

## Frame 11 — Understand what moves your world
- src: compositions/frames/11-lockup.html

- type: cta
- duration: 7.973s
- transition_in: crossfade
- scene: Emblem assembles with a gold ring; wordmark and line "Understand what moves your world." then forumstrategic.com and app badges
- voiceover: "Pakistan Strategic Forum. Understand what moves your world."
- asset_candidates: assets/psf-emblem-512.png — PSF emblem
- status: animated
- blueprint: logo-assemble-lockup (Reproduce)
- focal: psf-emblem-512.png
- roles: psf-emblem-512.png = cutout (mark)
- sfx: impact-bass-2, sparkle
Scene 1 (0.0–2.4s): on "Pakistan Strategic Forum" a gold ring draws itself (SVG self-draw) at centre and the emblem blooms inside it; wordmark "Pakistan Strategic Forum" builds beneath in display serif white.
Scene 2 (2.4–4.6s): on "Understand what moves your world." the line rises under the wordmark, "what moves your world" in gold italic serif.
Scene 3 (4.6–8.0s): CTA row fades up: `forumstrategic.com` in mono gold, and two small outlined pills "App Store · Google Play"; a final ambient glow bloom behind the emblem; hold still to the end, fade to navy in the last 0.6s.

Brand lockup and the call to action.
