# PSF topic artwork

Code-native artwork follows the supplied November frontend palette and contour motif. The four 2400 × 1000 JPEG hero images and eighteen 96 × 96 PNG icons meet the actual taxonomy upload contract. They contain no photographs, account data or administrative boundaries; globe symbols show latitude/longitude lines only.

Run `node tools/build-taxonomy-art.mjs` from the repository to reproduce the source SVGs, optimized uploads and SHA-256 manifest. SVG originals are source assets; the application uses the raster files processed through the existing upload/scanner pipeline.

Lucide icon paths retain their upstream ISC/MIT notices in `LUCIDE-LICENSE.txt`. PSF composition and palette: Pakistan Strategic Forum.

Deployment must use the existing permission-checked taxonomy media API. Assign only to the matching canonical topic/subtopic and only when that field is empty; never overwrite an owner-supplied image, restore a deleted topic or activate an inactive category. Upload/assignment receipts and native checks belong to the November integration checklist. This generator performs no database or infrastructure changes.
