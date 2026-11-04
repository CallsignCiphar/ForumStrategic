# PSF map standard

Owner direction, 1 November 2026: PSF artwork should use Pakistan’s official political-map depiction, including the official treatment of Jammu and Kashmir and Junagadh/Manavadar.

Use the Survey of Pakistan political map, 5th edition (2020), as the primary reference. Government-hosted source: https://www.pedokp.gov.pk/wp-content/uploads/2024/04/politicalmapPakistan.pdf . The source labels the Line of Control and a Frontier Undefined area; preserve those distinctions when showing boundary detail. Identify this as Pakistan’s official political-map depiction in source records.

Do not substitute a default Natural Earth Pakistan administrative polygon or extend the boundary from memory. A Natural Earth base outside Pakistan may still be used. Theme colours and camera motion may change while geographic coverage remains consistent across all shots.

Reusable assets:

- pakistan-official-2020.svg —annotated vector reference, no raster embed.
- pakistan-official-2020.geojson —source-derived main and Junagadh/Manavadar coverage.

The teaser’s original PDF, extraction scripts, graticule registration audit and native boundary/LoC data are under videos/psf-signal/work/revision-7-map/. Coordinates serve stylized editorial placement, not survey-grade GIS.

Application derivation: `deploy/cartography/build_official.py` and `render_analytics.mjs` create the shared globe/status and analytics artifacts. Display simplification is0.006° for coverage,0.004° within native continuous boundary strokes; only sub-metre floating-point endpoints are welded. Original approved source bytes, all166 LoC dots and distinct frontier gaps are retained. The full source registration audit describes stylized placement limits. Neighbour fills are clipped to prevent overlapping country status fills. Do not draw the closed coverage polygon as an official frontier.
