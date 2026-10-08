# Articles

Data only — no code. The backend reads this folder; nothing else writes here except the scraper.

- `posts/<YYYY-MM-DD>__<slug>/article.json` — one folder per scraped article, with its `assets/` images.
  Use `undated__<slug>` when no publication date can be recovered.
- `catalog/catalog.json` — listing metadata (title, author, original dates, summary, topic, image) for
  archive articles whose full text has not been scraped yet.
- `catalog/images/` — images referenced by the catalog.

Keep original text, dates, bylines and captions verbatim. Never set a migration date as the publication date.
