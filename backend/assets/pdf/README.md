# Publisher PDF fonts

- Inter Regular and SemiBold: static TrueType instances at optical size 14, weights 400/600 from the official Google Fonts `ofl/inter/Inter[opsz,wght].ttf`. Generated with fontTools; SIL Open Font License in Inter-LICENSE.txt.
- Source Serif 4 SemiBold: retained PSF frontend font; SIL Open Font License in SourceSerif-LICENSE.md.
- PSF emblem: existing project brand asset.

Inter is embedded in full because the current pdf-lib/fontkit subsetter drops composite glyphs. Keep raster and extracted-text verification when changing fonts. These assets must be copied into the API runtime.
