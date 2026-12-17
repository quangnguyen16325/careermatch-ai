# CareerMatch logo assets

Updated 2026-11-24. These assets are derived from the two logo images supplied by the project owner. The selected interlocking CM design and CareerMatch AI lettering are retained. The visible white Gemini corner mark and gray mockup background were removed using the built-in `image_gen` editor, with transparent output requested. The user source files were left untouched.

## Saved assets

- `apps/web/public/brand/careermatch-logo.png`: cleaned horizontal lockup, transparent PNG, 2172×724.
- `apps/web/public/brand/careermatch-symbol.png`: cleaned standalone CM symbol, transparent PNG, 1254×1254.
- `apps/web/public/brand/careermatch-logo.webp`: lossless transparent WebP, 1300px wide, used by the shared BrandLogo component.
- `apps/web/public/brand/careermatch-symbol.webp`: lossless transparent WebP, 512×512, used for the standalone symbol.
- `apps/web/public/brand/favicon-64.png` and `apple-touch-icon.png`: browser and touch icon encodings, 64×64 and 180×180.

ImageMagick was used only for deployment resizing/format conversion after the built-in image edits; artwork cleanup was done by the image editor. The PNG masters preserve the edited transparency. The logo component frames the transparent padding with CSS rather than altering the source PNG. On dark authentication pages, a CSS monochrome presentation keeps the logo legible. All production HTML entry points share the same favicon references.

## Final edit prompts

Mode: built-in image tool, not CLI/API fallback. Each supplied image was used as its respective edit target, with `transparent_background: true`.

Horizontal lockup:

> Edit the supplied CareerMatch AI logo image, not a new logo design. Preserve the exact interlocking green C and dark charcoal rising M symbol, its proportions and shape, and the wordmark reading exactly 'CareerMatch AI' with original lettering. Remove the small white four-point Gemini sparkle watermark at bottom right completely. Remove the entire gray mockup background and its cast wall shadows, leaving only the original colored logo artwork on a genuinely transparent alpha background. Clean crisp web-ready edges. Do not change or reinterpret the CM symbol. No extra marks, border, sparkle, frame, watermark or extra text. Output ONE horizontal logo lockup with icon at left and wordmark at right, tightly framed with only a very small transparent safety margin. Use a wide landscape canvas, logo occupying nearly all available width, no presentation sheet or multiple versions. Original emerald green and charcoal coloring, clean front-facing artwork suitable for a white website navigation bar.

Standalone icon:

> Edit this exact supplied CareerMatch CM symbol image, not a new logo design. Preserve the precise original interlocking emerald C and dark charcoal upward M shape, all contours, negative spaces and proportions. Remove the small white four-point Gemini sparkle watermark from bottom right completely. Remove the entire gray mockup background and background/cast wall shadows, leaving only the colored CM icon on a genuinely transparent alpha background. Clean crisp edges suitable for a website favicon and app logo. Keep the original green and charcoal colors, front-facing. No text, no additional marks, no sparkle, no frame, no mockup, no new design. Deliver ONE centered square icon, tightly framed with a small 6 percent transparent safety margin so it remains legible at small sizes.

Source targets: `Gemini_Generated_Image_5fka5j5fka5j5fka.png` (lockup) and `Gemini_Generated_Image_kfg98hkfg98hkfg9.png` (standalone icon).
