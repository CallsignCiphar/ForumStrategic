# PSF Research — redesign plan

PSF Research is where Pakistan Strategic Forum publishes peer-reviewed work. It has to serve four groups at once, and each comes for a different job:

| Who | What they come to do | What earns their trust |
|---|---|---|
| **Readers & students** | Find credible, readable research on a topic | Clear summaries, key findings, plain-language abstracts |
| **Researchers & authors** | Publish, get reviewed fairly, build a record | Transparent process, fast decisions, a DOI, a profile that shows their work |
| **Reviewers & academics** | Review in their field, see who else is involved | Clear review policy, named editorial board, sensible workload |
| **Journalists & policymakers** | Find a citable source or a short brief fast | Policy briefs, "cite this", dates, version history and corrections |

## Principles

1. **Find in seconds.** Search runs on title, author, keyword and DOI from the first screen. Filters cover type, research area, year and length.
2. **Judge quality at a glance.** Every paper shows its review type, number of reviewers, received → accepted → published dates, author affiliations, funding and conflict statements, and data availability.
3. **Reading is a first-class experience.** Each paper gets:
   - a sticky contents list with progress
   - key findings up front
   - text size control
   - references that link into PSF's archive
4. **Make using the work effortless.**
   - Cite in APA, Chicago, Harvard, BibTeX and RIS with one click.
   - Save papers to a personal library and export all saved citations at once.
   - Share papers easily.
5. **Make the route to publishing visible.**
   - Open calls for papers show deadlines.
   - Author guidelines spell out the exact process: desk check → double-blind review → revise → final editorial approval → publish with a DOI.
   - Every route ends at the Studio.
6. **Give people faces.** A scholars directory and profiles list publications, review activity, expertise and ORCID. The editorial board is one click away.

## Information architecture

```
/research                  Hub — search, latest issue, featured paper, browse by area,
                           series, open calls, paths for authors/reviewers, trust facts
/research/library          Full catalogue with filters, sort, save and cite on every row
/research/[slug]           Paper reader — contents + progress, key findings, abstract,
                           body, references; rail with PDF, save, cite (5 styles),
                           metrics, article info, versions & corrections, related
/research/calls            Calls for papers — theme, scope, guest editors, deadlines
/research/guidelines       For authors — the 6-stage process, article types & limits,
                           style, ethics & AI policy, open access, FAQ
/research/scholars         Directory of authors and reviewers (filter by role/expertise)
/research/scholars/[slug]  Scholar profile — bio, ORCID, expertise, papers, review record
/research/saved            My library — saved papers, export citations (BibTeX/RIS)
/osint, /knowledge, /editorial-board   Kept; linked from the hub
Studio (separate app)      Submit, track, revise, review — every "Submit" CTA lands here
```

## Navigation

The **Research** menu item opens a three-column panel:

- **Discover:** Library, OSINT reports, Knowledge base
- **Publish:** Calls for papers, Author guidelines, Submit a paper
- **People:** Scholars, Editorial board

The featured slot shows the current issue.

## Data model the CMS will need (Payload, later)

| Collection | Fields |
|---|---|
| `Paper` | type, series, issue, area/subarea, title, abstract, key findings, keywords, sections (rich text), figures, references (with optional PSF-article link), authors (ordered, with affiliation at time of publication), review (type, reviewer count), dates (received, revised, accepted, published), DOI, licence, funding, conflicts, data availability, versions[] (date, note), corrections[], PDF file, metrics (views, downloads, citations) |
| `Issue` | volume, number, date, cover, editor's note, papers[] |
| `Call` | title, theme, scope, guest editors, deadlines (abstract, full paper), status, article types accepted |
| `Scholar` | profile linked to a Studio account: name, title, affiliation, ORCID, expertise[], bio, roles (author, reviewer, board) — public only with consent |

## SEO and AI indexing

- Each paper carries `ScholarlyArticle` JSON-LD and Highwire `citation_*` meta tags, so Google Scholar can pick it up.
- Each paper also gets a Markdown twin.
- PDF download links appear in `citation_pdf_url`.
- Scholar pages carry `Person` JSON-LD with `sameAs` pointing to ORCID.

Demo content stays `noindex` until real papers exist.

## Built now (preview, mock data, clearly labelled "Demo")

All pages above, with working filters, save-to-library (stored in the browser) and citation export.
