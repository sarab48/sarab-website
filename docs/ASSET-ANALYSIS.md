# ASSET ANALYSIS — SARAB (permanent record)

> **This file is the source of truth for the visual DNA.** It was produced by a one-time,
> token-expensive reading of the image *content*. **Do NOT re-analyze the images.** Read this
> instead. Only analyze assets that are genuinely new/changed since the date below, then append.
>
> Analyzed: **2026-06-24** · Method: downscaled contact-grids + sample pairs + logo/poster reads
> + ImageMagick/ffprobe metadata + PIL color quantization.

---

## 0. Headline takeaway (read this first)

**SARAB means "mirage" (سراب).** The entire brand is built on that idea: a shimmering,
warm, desert/silk mirage — **not** the dark-neon-cyberpunk register the reference prompts
lean on. The owner's docs explicitly defer the palette to this analysis ("derive from the
logo if it serves the vision; evolve if not"). **The assets say: warm, luxe, champagne-gold,
silk, ivory, soft pearlescent light.** This is the real DNA and it is gorgeous.

The product, made literal by the assets: an **AI photobooth kiosk** at events. A guest's
ordinary phone/camera snapshot goes in; seconds later a **studio-grade portrait** comes out —
the *person is preserved, the entire world around them is replaced* with a luxury candlelit
or floral studio scene, relit and retouched, stamped with the event name + date, and
printed on-site / shown on a photo wall. Slogan: **"صورتك بأسلوبك / Your photo · your style."**
Instagram: **@sarab_ai25**.

---

## 1. Palette (extracted, with hex)

### Logo + brand source colors (measured)
| Role | Hex | Notes |
|---|---|---|
| Cream / ivory ground (dominant) | `#F1E5D2` | Logo background; ~98% of the logo |
| Champagne / sand | `#E1CDAD` | Poster mid-ground |
| Warm beige | `#E5D0B8` / `#EFE0CD` | Poster fields |
| **Soft gold / caramel (primary accent)** | `#C2A179` | Logo strokes, wordmark, lighter gold |
| **Bronze (logo strokes / wordmark)** | `#A57743` | The two mirage strokes + "SARAB" type |
| Deep bronze | `#A3743E` / `#996C37` | Darker stroke / emphasis gold |
| Muted taupe | `#B4A08B` / `#8C7861` | Poster shadow tones |
| Espresso (deepest text) | `#473420` / `#5A3F26` | Darkest brown in the system |

### Proposed SITE palette (to lock at Phase 2 — recommendation)
The brand is *light champagne*. But the before/after climax needs darkness to make the warm
"after" portraits **glow like jewelry**. Recommendation: a **warm cinematic** direction that
honors the mirage DNA while keeping the epic, immersive feel the vision asks for.

```
--canvas-deep    #14100B   /* warm near-black espresso — hero & before/after frame   */
--canvas-ink     #1E170F   /* slightly lifted panel brown                            */
--cream          #F3E9D8   /* primary light surface / "champagne" sections           */
--ivory          #FBF6EC   /* lightest text-on-dark / paper                          */
--gold           #C9A24E   /* primary accent — wordmark gold, glow, CTAs             */
--bronze         #A57743   /* logo-true bronze; borders, secondary accent            */
--caramel        #C2A179   /* mid warm tone, gradients                               */
--espresso-text  #2A1E12   /* body text on cream                                     */
--glow           rgba(201,162,78,0.45) /* gold bloom for WebGL / shadows             */
```
Direction: **deep espresso canvas + champagne/ivory light scenes + gold/bronze accents +
a living silk-mirage shimmer.** Alternate the page between dark "void" beats (hero, the
reveal) and warm champagne "light" beats (promise, booking) — the contrast IS the mirage.

> ⚠️ **Owner decision needed (Phase 1/2):** confirm the *warm* direction over the
> dark-cyberpunk default in the reference prompts. Two viable variants to choose at Phase 2:
> (A) **espresso-dark dominant** (cinematic, dramatic — recommended for the wow), or
> (B) **champagne-light dominant** (matches the poster system 1:1, softer/luxury-editorial).

---

## 2. Mood / visual character

- **Logo:** minimalist mark = two stacked wavy strokes (≈) — a **mirage / heat-shimmer /
  water-reflection** motif. Wordmark "SARAB" set in an elegant, wide-tracked, thin **roman
  capital** face (high-contrast, classy — think a refined display serif/Trajan-adjacent),
  in bronze. Tagline "AI PHOTOBOOTH" in spaced caps.
- **Brand posters (rollup + clean + booking):** flowing **liquid-gold silk** backgrounds —
  pearlescent champagne fabric with soft gold highlights and gentle waves. Extremely
  premium, calm, luxurious, feminine-leaning elegance. This silk-wave texture is the single
  most usable motif for the site's WebGL atmosphere (a flowing, shimmering mirage surface).
- **"After" outputs (the DNA of the product):** warm, cinematic, editorial. Consistent
  styles: (a) **candlelit ballroom** — hundreds of candles, rose arrangements, golden glow;
  (b) **rose / floral wall studio** — soft pink-cream roses, gentle light; (c) **white
  floral arch + lush greenery** (the most common in the grid) — warm gold key light.
  All warm, all flattering, all luxury-wedding grade. Overlaid with a script event name +
  date and a discreet `@sarab_ai25` watermark.
- **"Before" inputs (the ordinary):** flat on-camera flash, mundane venue backgrounds (white
  counters, wood paneling, banquet clutter), slightly awkward poses. Deliberately
  unglamorous — the contrast is the whole point.

---

## 3. Before/after pairs — inventory & the critical structural fact

- **106 pairs**, all named `wedding-NN-before.jpg` / `wedding-NN-after.jpg` (NN = 01…294,
  non-contiguous). Detect by that pattern. Gallery folder is **empty** (see gaps).
- **EVERY `before`**: stored `6000×4000` **but carries EXIF orientation `RightTop` (rotate
  90° CW)** → true displayed orientation is **`4000×6000` PORTRAIT (2:3)**. Raw camera snapshot.
- **EVERY `after` = `2160×3240` (2:3 PORTRAIT)**, EXIF orientation undefined — formatted studio output.
- ⇒ **Both before and after are ~2:3 PORTRAIT at the same aspect ratio.**
- File sizes: 0.64 MB – 8.5 MB, median ~1.2 MB. **All need compression + responsive sizes**
  (the 24 MP befores especially).

> 🔑 **EXIF caveat (must handle in code).** Browsers auto-orient `<img>` (default
> `image-orientation: from-image`), so the befores display upright in the live site **only if
> you don't strip EXIF**. Any processing step (sharp/ImageMagick resize, canvas/WebGL upload,
> `<canvas>` sampling) ignores EXIF and yields a sideways landscape unless you **bake the
> rotation** first (`-auto-orient` / `sharp().rotate()`). Do this in the Phase 6 optimization
> pass so every downstream consumer (responsive images, WebGL textures, poster crops) gets
> upright portrait pixels.
>
> 🔑 **Centerpiece implication (corrected).** Because both are the **same 2:3 portrait
> aspect**, a drag-to-wipe slider is now *technically* possible — BUT the two are still
> **entirely different scenes** (full background/lighting replacement, not a pixel-aligned
> edit), so a spatial wipe reveals a jarring mismatch, not a smooth reveal. The **mirage
> dissolve/morph** (§5) remains the recommended treatment; the matched aspect makes it
> *cleaner* (no letterboxing between states).

### Sampled pairs (representative, studied in detail)
| Pair | Before (ordinary) | After (transformed) |
|---|---|---|
| `wedding-01` | Teen boy, navy suit, flat flash, white counter + ceiling lights | Same boy, 3-piece suit, candlelit ballroom, hundreds of candles + roses; "Angie's Party · 20.05.2026" |
| `wedding-76` | Man, grey blazer, awkward bright snapshot | Same man, candlelit ballroom portrait, warm editorial light |
| `wedding-200` | Older couple, dim wood-panel hallway | Same couple, soft rose-wall studio, blush roses; Arabic name "زيانة وربيع · 22.05.2026" |

---

## 4. Reels — inventory & plan

10 self-hosted MP4s. Mostly vertical (9:16), two are landscape (16:9). Heavy — **must
compress + poster-frame + lazy-load**.

| File | Dims | Aspect | Dur | Size |
|---|---|---|---|---|
| `0606 (4)-8b7d91abd4acab0c9e36b1b9403a5c40.mp4` | 2160×3840 | 9:16 | 17.4s | 67 MB |
| `20260522_203312.mp4` | 1920×1080 | 16:9 | 11.1s | 29 MB |
| `20260522_234018.mp4` | 1920×1080 | 16:9 | 6.8s | 19 MB |
| `lv_0_20260522135817.mp4` | 1078×1920 | 9:16 | 23.3s | 29 MB |
| `lv_0_20260525124010.mp4` | 1080×1920 | 9:16 | 31.0s | 36 MB |
| `lv_0_20260527202013.mp4` | 2160×3838 | 9:16 | 10.1s | 27 MB |
| `lv_0_20260528162112.mp4` | 2160×3840 | 9:16 | 7.9s | 42 MB |
| `lv_0_20260610200248.mp4` | 2160×3840 | 9:16 | 17.1s | 78 MB |
| `lv_7509237339567197501_20260605183848.mp4` | 1080×1920 | 9:16 | 6.4s | 6.1 MB |
| `lv_7618711392962546960_20260527204935.mp4` | 1938×3840 | 9:16 | 15.6s | 45 MB |

**Content (from poster frames):** the booth/kiosk in action, the on-screen **"to this:"**
reveal, a **photo wall** of printed portraits (floral-arch style), the **printer** dispensing
prints, traditional Levantine attire moments (tarboosh/robe), event crowds, couples posing.
This is the **"energy / live experience"** beat.

**Reel plan:** treat the 8 vertical reels as the primary energy gallery — muted, autoplay-
on-view, looping, poster-framed, lazy-loaded, framed natively as floating "kiosk screens" in
the world (never IG embeds). Use the 2 landscape clips for a wide ambient/crowd moment or a
background band. Generate WebP/JPEG poster frames (mid-clip) for every reel so nothing pops
in ugly. Re-encode to ~720–1080p H.264/H.265 + (optionally) AV1/WebM to cut the 6–78 MB
weight before ship.

---

## 5. Recommended treatment

### The before/after centerpiece (the climax) — **"mirage reveal"**
Because before↔after are different scenes (not a wipe), use the brand's own metaphor:

- **Mirage dissolve/morph:** the dull *before* (portrait) heat-shimmers (mirage distortion
  shader — the logo motif made literal) and **re-forms** into the portrait *after*, which
  then settles, glows, and stamps its event-name caption. Scroll-driven (GSAP/ScrollTrigger),
  ideally a WebGL displacement/RGB-shift shimmer for the transition itself.
- The *before* sits dull/cool/flat; the *after* resolves warm/lit/glowing — the relief is
  the wow. Hold the after a beat (the "held breath, then wow").
- **Sequence several** (3–5 curated pairs) as cinematic cuts, each a different "style"
  (candlelit / rose-wall / floral-arch) — which also demonstrates "your photo, **your
  style**" from the slogan & the poster's step-1.
- Curate the strongest pairs (human faces clearly improved, dramatic scene change). Avoid
  pairs where the before is already decent — pick maximum contrast.
- RTL: mirror the directional sweep of the shimmer/cuts.

### Atmosphere / WebGL
- A living **silk-mirage** surface: flowing champagne-gold waves (from the poster texture) +
  fine grain + soft gold bloom. Suggests "shimmer/intelligence/future" warmly, on-brand,
  never literal neon. Performance-gate on mobile (static gradient + grain fallback).

### Logo moments
- Use the wavy mark + "SARAB" wordmark at the **open** and **close** at high impact; respect
  clear space; never distort. The two strokes can animate in as a drawn mirage line.

### Booking
- `booking-confirmation.png` reveals the confirmed-state design language (fields: الاسم name,
  التاريخ date, المناسبة occasion) — mirror it for the lead form's success state. Collect
  name / date / occasion / contact. (WhatsApp number + form destination still needed — see gaps.)

---

## 6. Gaps & flags for the owner

1. **Palette direction** — assets are *warm champagne/mirage*, not the dark-cyberpunk of the
   reference prompts. Confirm the warm direction; choose espresso-dark vs champagne-light
   dominant at Phase 2. (See §1.)
2. **before EXIF orientation** — all befores are EXIF-rotated portrait (see §3). Must bake
   the rotation in the Phase 6 optimization pass or every non-`<img>` consumer (WebGL,
   canvas, sharp) gets sideways pixels. Both states are matched 2:3 portrait; mirage-reveal
   (§5) is still the recommended centerpiece.
3. **Gallery folder is empty** — `public/assets/gallery/` has no files. If supporting
   atmosphere shots are wanted, the owner should add them; otherwise the 106 afters + reels
   carry the site.
4. **Reel weight** — 6–78 MB each, mixed 9:16 and 16:9. Needs compression + poster frames
   before ship (Phase 6). Two landscape clips need their own framing.
5. **Booking info missing** — need the **WhatsApp number** (for the `wa.me` link) and the
   **lead-form destination** (recommend Formspree/Basin or a tiny serverless emailer).
6. **Watermarks/captions on afters** — many afters carry "@sarab_ai25" + event names (e.g.
   "Angie's Party", "زيانة وربيع"). They're on-brand and fine to show; confirm none are
   private/should be excluded.
7. **Fonts** — wordmark is a wide roman-capital display (Trajan-adjacent). Source a licensed
   display face in that spirit for Latin, plus matched premium Arabic + Hebrew display/body
   pairings at Phase 2 (avoid the slop list).

---

## 7. Asset map (quick reference)

```
public/assets/
  logo/logo.jpg                      2160×2168  ~0.99:1  cream ground, bronze mirage mark + SARAB
  before-after/  (106 pairs)         before 6000×4000 (3:2) · after 2160×3240 (2:3)
  reels/         (10 mp4)            mostly 9:16, two 16:9; 6–78 MB; see §4
  brand/
    sarab_rollup_poster.png          4320×10920 (25.6 MB)  full rollup; silk-gold; 3-step + QR + @sarab_ai25
    poster-clean.png                 916×1717   logo lockup on silk-gold (clean key art)
    final.jpg                        2160×3240  poster variant (portrait)
    final - ...091936.227.jpg        2160×2166  square social variant
    final - ...091951.223.jpg        2160×2166  square social variant
    booking-confirmation.png         1254×1254  "تم تأكيد حجزكم" confirmed-state template
  gallery/                           EMPTY (flag)
```

---

## 8. Build status (so a new session continues, not restarts)

- **Phase 0 ✅** — Vite + React scaffolded; `three` / `gsap` / `lenis` installed; trilingual
  i18n (en / ar / he) with live `dir` switching wired (`src/i18n/`, `LanguageSwitcher`).
  `npm run build` + `npm run dev` verified green.
- **Phase 1 ✅** — this file. Owner sign-off received on direction (below).
- **Phase 2 🟡 (in checkpoint)** — design system LOCKED in code:
  - Palette + motion + spacing → `src/styles/tokens.css` (**Warm Cinematic**: espresso
    "void" beats alternating champagne "light" beats; afters glow against the dark).
  - Type (self-hosted via `@fontsource`, subset-scoped, swaps per `[lang]`) → `src/styles/fonts.js`:
    **Latin** Cinzel + Cormorant Garamond + Hanken Grotesk · **Arabic** Aref Ruqaa + Tajawal ·
    **Hebrew** Frank Ruhl Libre + Assistant.
  - Live styleframe → `src/sections/StyleframePhase2.jsx` + `src/styles/styleframe.css`.
  - Static styleframe stills (for review) → `docs/styleframes/phase2-*.png`.
- **Owner decisions logged:** (1) Art direction = **Warm cinematic (dark + light)**.
  (2) Before/after mechanic = **prototype both** mirage-dissolve & cinematic-cut as motion
  tests at Phase 4, owner picks from the real thing.
  (3) Names: AR tagline = `زاوية تصوير بالذكاء الاصطناعي`, HE = `פינת צילום בינה מלאכותית`,
  EN = `AI Photobooth` (unchanged).
- **Phase 3 ✅** — scroll skeleton built & verified (build + SSR render + live serve all green):
  `Header` · `Hero` · `Promise` (3-step) · `BeforeAfter` (featured pair + swap rail) ·
  `Reels` (autoplay-on-view, poster-framed) · `Booking` (lead form + WhatsApp) · `Footer`.
  Trilingual copy (draft, flagged) in `src/i18n/locales/`; RTL via logical properties.
  Reel posters generated → `public/assets/reels/posters/`. Curated pairs → `src/data/pairs.js`.
  Booking/WhatsApp TODOs centralized in `src/config.js`.
- **Phase 4 ✅** — motion & 3D, verified in a real headless browser (WebGL 2.0, **zero console/
  page errors**, screenshots in `docs/styleframes/phase4-*.png`):
  - **WebGL mirage/silk atmosphere** behind the hero — domain-warped fbm gold shader
    (`src/three/MirageBackground.jsx`), DPR-capped, paused offscreen/hidden.
  - **Before/after mirage dissolve** (`src/three/MirageReveal.jsx`) — heat-haze cross-dissolve
    (auto ping-pong + drag-to-scrub), confirmed cycling dull-before ↔ glowing-after.
  - **Cinematic-cuts** alt mechanic (`src/three/CinematicCuts.jsx`, CSS) + a live **toggle**
    in the proof section so the owner picks. Cuts is also the no-WebGL/reduced-motion fallback.
  - **Lenis** smooth scroll + **GSAP/ScrollTrigger** reveals (`src/lib/useLenis.js`,
    `useReveals.js`) — directional, **RTL-mirrored**, re-run on language change.
  - **Capability gate** (`src/lib/capability.js`) + `prefers-reduced-motion` honored.
  - **Three.js code-split** (lazy) → loads only on capable devices; initial JS ~294 kB,
    three chunk ~461 kB on demand.
  - Curated pairs pre-baked upright + web-sized → `public/assets/before-after/web/`.
- **Phase 4.1 ✅ (cover elevation + fidelity fix)** — owner: not wowed + before/after looked
  dark/low-quality. Fixed:
  - **Color-management bug** — WebGL was writing linear values without sRGB encoding →
    dark/crushed photos. `src/three/setup.js` disables color management (faithful passthrough);
    afters now render bright + true. Curated web images regenerated at q90.
  - **WOW cover** — hero is now a WebGL **"mirage gallery"** (`src/three/HeroScene.jsx`): the
    real after-portraits materialize from the silk backdrop and drift in 3D (gold-rim frames,
    UnrealBloom glow, depth fog, gold dust motes, pointer parallax, scroll dolly). Wordmark sits
    over a legibility scrim (RTL-mirrored). Gallery set → `src/data/gallery.js`.
  - `MirageBackground.jsx` removed (superseded by HeroScene). Verified in headless browser
    (EN + AR), zero errors; shots: `docs/styleframes/phase4-hero*.png`, `phase4-reveal-after.png`.
- **Still open before their phases:** WhatsApp number + lead-form endpoint (`src/config.js`);
  empty `gallery/`; final before/after curation (Phase 5); confirm private event names on afters.
- **Owner working style (important):** high autonomy granted — "you know better, I'll leave it to
  you; keep elevating; don't stop to ask, just proceed." Lead with the real after-portraits;
  static/atmosphere alone does NOT wow them — match the reference-prompt cinematic bar (floating
  3D, bloom, parallax). Always verify visually in a real browser before declaring done (Playwright
  was used then uninstalled; reinstall `-D playwright` + `npx playwright install chromium`,
  launch with `--enable-unsafe-swiftshader`, screenshot, then uninstall).
- **Phase 5.0 ✅ (hero gallery — "many more portraits")** — owner: the mirage gallery had too few
  floating portraits. Done:
  - **42 floating cards across 6 depth rings** (was 10). `LAYOUT` in `HeroScene.jsx` is now
    procedurally generated (`buildLayout`, seeded `mulberry32`): golden-angle angular spread +
    per-card jitter on each elliptical ring, with a center "corridor clear" on the near rings so
    the wordmark stays legible. Per-card drift amplitude/speed/phase vary so the field feels alive,
    not uniform.
  - **34 unique after-portraits** now in `GALLERY_AFTER_IDS` (was 10) — documented-strong/original
    set leads (lands in the near rings); broad spread fills the rest. Deep rings cycle/repeat where
    fog hides reuse.
  - **Perf — dedicated light hero texture set.** New `public/assets/before-after/hero/` at **640×960
    q82** (~3.1 MB for 34, ~90 KB each), referenced via `heroSrc()` in `gallery.js`. Floating cards
    are small behind fog, so this avoids the GPU-memory blowup of the 1080px DOM set (~110 MB vs
    ~335 MB at 34 textures). Loader is **de-duped + concurrency-capped (6)** so the gallery
    *materializes* a few portraits at a time instead of spiking the decoder. Shared geometry +
    shared textures, disposed once. `setup.loadTexture` gained an optional `onError` arg.
  - Verified headless (EN ltr + AR rtl), zero console errors, no failed image loads; shots:
    `docs/styleframes/phase5-hero-en.png`, `phase5-hero-ar.png`. Hero set generation recipe:
    `convert <after> -auto-orient -resize 640x960^ -gravity center -extent 640x960 -strip
    -interlace Plane -quality 82 hero/<file>` (regenerate for any new id added to the gallery).
- **Phase 5.1 ✅ (LIVING gallery + page-wide WOW)** — owner: "the same cards just float, nothing
  changes — make close cards dive deep and get switched" + "elevate the WHOLE page, craziest WOW."
  Done & verified headless (EN ltr + AR rtl, zero JS errors, no horizontal overflow):
  - **Hero is now ALIVE.** `HeroScene.jsx` rewritten from fixed rings → **44 depth "lanes"**
    (`buildLanes`): each card sinks into the deep (per-card `vz`), dissolves into fog at `Z_FAR`,
    then **re-blooms up front carrying the NEXT portrait** in a shuffled cycle (`nextImg`) — so all
    **40 afters** continuously rotate (no on-screen repeat until the whole pool surfaces). Textures
    load once into a `pool[]` (de-duped, concurrency-6); recycle swaps `mat.map` for free. Opacity
    is depth-driven (bloom-in by age, dissolve-out by `smoothstep` near the fog). dt-based, clamped.
  - **Pool 34 → 40** afters in `gallery.js` (added ids 08/41/86/162/204/286), hero set regenerated
    (same recipe as 5.0; ~3.7 MB / 40).
  - **Proof = scroll-driven transformation.** `BeforeAfter.jsx`: a tall (`200vh`) `.proof__track`
    with a **sticky** stage; a ScrollTrigger scrubs the dissolve before→after as you scroll
    (`MirageReveal` gained a `drive` ref; auto ping-pong still resumes when not engaged; drag still
    scrubs). Bigger stage + gold `.proof__halo` + "scroll to transform" cue. Cuts/reduced-motion/no-
    WebGL fall back to the normal un-pinned stage. **Note:** `global.css` body is now
    `overflow-x: clip` (not `hidden`) so sticky works.
  - **Cinematic split headings.** New `SplitText.jsx` + `useReveals` "ignite→settle" cascade
    (gold→color, blur-in, stagger). i18n-safe: **Latin splits per-char, Arabic/Hebrew per-WORD**
    (never shatters cursive joining). `.split-word` is `white-space:nowrap` (wrap by word, not
    letter). Applied to promise/proof/reels/booking titles. promise/reels heads widened to a real
    measure (were `Nch` of the *body* font ≈ 200px → titles overflowed).
  - **Reels coverflow** (`Reels.jsx`): 3D depth-tilt toward viewport center (rAF, gated on view +
    reduced-motion), `● LIVE` pulse badge (new `reels.live` string ×3 langs), hover glare, edge
    mask, drag-to-scroll. Frame moved to inner `.reel__screen` so tilt isn't clipped.
  - **Promise editorial step-rail**: ghost outline numerals, gold connector that **draws on scroll**
    (`[data-steps-line]`), node dots, hover lift.
  - **Booking invitation**: gold-corner `.booking__card`, **magnetic** CTAs (`useMagnetic.js`),
    gold-dust **burst** on successful submit.
  - **Header**: gold **scroll-progress filament** (`scaleX` on scroll, RTL-aware origin).
  - **RTL gotcha fixed:** `.proof__halo` used `inset-inline-start:50%` → flung 880px off-screen in
    RTL (scrollW 2003→1366). Now physical `left:50%`. **Lesson:** translate-centered absolute
    overlays must use *physical* `left`, not logical insets.
  - Shots: `docs/styleframes/page-{en,ar}-{hero,promise,proof-mid,proof-end,reels,book}.png` +
    `…-reels-rail`, `page-en-book-success`.
  - **▶ NEXT to keep elevating:** scroll-driven camera fly-*through* the hero lanes; ambient gold
    dust threading the dark beats (proof/reels/booking) for one continuous world; reel sound-on-tap;
    texture atlas only if the hero pool grows past ~48.
- **Phase 5.2 ✅ VERIFIED IN-BROWSER (EN + AR, headless swiftshader, 2026-06-24)** — all three
  items confirmed; **zero console/page errors, no failed non-`.mp4` requests, scrollW == clientWidth
  (no h-overflow) in both directions.** Verifier kept at `_v52.mjs` (EN+AR; drag-scrubs the proof to
  fixed fracs, wheel-dives the hero, captures the dark beats). Shots: `docs/styleframes/v52-*`.
  1. **Mirage face-distortion fix** (`src/three/MirageReveal.jsx` fragment shader) — ✅ Drag-scrubbed
     the dissolve to fracs 0.32 / 0.50 / 0.72 and zoomed the subject's face (EN + AR). At 0.32 the
     "before" is crisp; at 0.50 the mirage reads as gold-glow + chromatic haze with the **face holding
     its proportions — no twist/squash**; at 0.72 the glowing "after" is crisp. The narrow-seam
     displacement (`disp = vec2(n1,n2)*(0.004*win + 0.015*front)`, `front` softness 0.11) does the job.
     The exact-0.50 frame is intentionally bright (the "mirage flash"); reads as a shimmer in motion.
  2. **Hero scroll fly-through** (`src/three/HeroScene.jsx`) — ✅ Real wheel-scroll to scrollY≈390
     (scrollP≈0.45): the camera leans in (`5 - scrollP*5.0`) and the field accelerates into the deep
     (`flow = 1 + scrollP*2.6`) — reads as a dive into the gallery as the champagne "promise" beat
     rises. No clipping (recycled cards re-bloom at Z_NEAR −3.2…−4.6, always ahead of the camera which
     only reaches z=0), no nausea.
  3. **Ambient gold dust** (`src/components/AmbientDust.jsx` + `.ambient` CSS) — ✅ 3 ambient blocks /
     44 motes total across proof/reels/booking; computed `z-index:0` + `pointer-events:none` vs content
     `z-index:1`, so motes paint above the section bg but **always behind text** (structural, can't sit
     over copy). Subtle (sparse gold specks in the dark margins), EN + AR; hidden under reduced-motion.
  - Note: reel `.mp4` requestfailed in headless are benign (`preload=none` aborts; files exist).
- **Phase 5.3 ✅ (reel sound-on-tap — verified EN + AR, 2026-06-24)** — the documented NEXT item.
  Reels still autoplay muted (autoplay requirement); each now carries a gold **speaker toggle**
  (`.reel__sound`, bottom-inline-end, clear of the top-start LIVE badge). Tapping unmutes that reel
  and **mutes every other** (single audible reel, lifted `soundId` state in `Reels.jsx`); tapping the
  active one again mutes all. SVG speaker-on/off icons; `aria-pressed` + dynamic `aria-label`
  (`reels.unmute`/`reels.mute` added ×3 langs: EN "Tap for sound"/"Mute", AR "اضغط للصوت"/"كتم الصوت",
  HE "הקישו לקול"/"השתקה"). Verified with `_vsound.mjs`: 5 buttons, exclusive unmute, toggle-off →
  all muted, labels flip per state, no console errors, no h-overflow (EN + AR). On/off button shots:
  `docs/styleframes/v52-reel-btn-{on,off}.png`.
  - ▶ **RESUME RECIPE (unchanged):** dev server on :5173. `npm i -D playwright && npx playwright
    install chromium`; headless launch with `--enable-unsafe-swiftshader`; run `_v52.mjs` (+ `_vsound.mjs`
    for reels) for an EN + AR pass; then `npm uninstall playwright`.
- **Phase 5.4 ✅ (proof picker co-located — owner UX fix, verified EN + AR, 2026-06-24)** — owner:
  in the scroll-driven proof, the thumbnail picker rendered *after* the 200vh sticky track, so it
  sat a full screen-plus below the pinned stage — you had to scroll down to pick, then back up to
  see it open. Fixed: in the pinned (`scrollDrive`) layout the rail now lives **inside `.proof__sticky`**
  next to the stage as a **lightbox** (`.proof__lightbox` flex row: vertical thumb strip + stage; the
  rail is RTL-mirrored to the inline-start side). The pinned stage is now sized by viewport **height**
  (`width: min(80vw, 460px, calc(72svh * 2 / 3))`, height from `aspect-ratio:2/3`) so stage **and** rail
  always fit one screen with the 2:3 intact; ≤720px stacks (stage on top, horizontal rail below,
  `54svh`). The rail markup is shared via a `rail` const; the normal-flow (cuts / reduced-motion /
  no-WebGL) layout still renders it once at the bottom (`{!scrollDrive && rail}`). Verified `_vproof.mjs`:
  stage 413×619 + rail both fully in-view together, picking a thumb swaps the pair with the stage still
  on screen, aspect OK, no h-overflow, zero errors (EN + AR); reduced-motion path = no sticky, single
  rail, stage present. Shots: `docs/styleframes/v53-proof-{en,ar}{,-picked}.png`.
- **Phase 5.5 ✅ (owner copy pass #1 — verified render EN/AR/HE, 2026-06-24)** — owner-directed edits
  to the draft copy (still flagged for final sign-off, esp. Levantine AR):
  - `promise.line1` "The first AI photobooth **in the region**" → "**…of its kind** in the region"
    (owner: the hero's "first of its kind" framing is more accurate; folded that into the headline in
    all 3 langs — EN "of its kind", AR "من نوعها", HE "מסוגה", matching the hero eyebrow).
  - `proof.caption` gained a 4th punchline beat: EN "…No waiting. **No problem.**" / AR "…بدون انتظار.
    **ولا مشكلة.**" / HE "…בלי המתנה. **בלי בעיות.**".
  - `promise.steps[0].d` → EN "Pick the style **that you like**." (AR already "اللي بيعجبك" — unchanged;
    HE → "שאתם אוהבים"). `steps[1].d` → EN "**Take your picture at the booth.**" (AR already "التقط صورتك
    في الكشك" — unchanged; HE → "מצטלמים בתא").
  - Verified rendered text + no h-overflow, zero errors (EN/AR/HE). Shots: `docs/styleframes/v55b-*`.
- **Phase 5.6 ✅ (pre-ship hardening — verified, 2026-06-25)** — from the full-page audit:
  - **WhatsApp wired.** `src/config.js` `whatsappNumber = '972544997768'` (owner local 054-499-7768).
    Booking CTA + header now deep-link `https://wa.me/972544997768?text=<localized>` (verified EN+AR).
    ⚠️ `formEndpoint` STILL EMPTY → the lead form runs in demo mode (no network submit) until an
    endpoint (Formspree/Basin/serverless) is provided. **This is the last booking blocker.**
  - **Deploy weight cut 1.2 GB → 413 MB.** The 212 raw 6000×4000 before/after originals were copied
    into `dist/` by Vite (everything in `public/` ships). Moved them OUT of `public/` to repo-root
    **`media-originals/before-after/`** (kept the referenced `public/assets/before-after/web/` + `hero/`).
    Originals are still on disk for the Phase 6 responsive pass, just not deployed. (Remaining 413 MB
    is mostly the 5 reels @ 36–78 MB — the next perf item; re-encode in Phase 6.)
  - **Social/SEO.** `index.html` head rewritten: fresh description (new voice), full **Open Graph +
    Twitter** tags, `og:locale` en + alt ar/he. New **`public/og-image.jpg`** (1200×630, 77 KB) =
    branded silk-gold lockup cropped from `brand/final.jpg`. **Favicons** (`favicon-16/32.png`,
    `apple-touch-icon.png`) replace the 2 MB jpg favicon. og:image path is relative — make it absolute
    once the production domain is known (noted in an HTML comment).
  - **Date input styled.** `.field__input[type=date]` now `color-scheme:dark` + gold accent + gold
    picker icon (was a raw black-on-dark default); verified on-theme EN + AR. (Native control still uses
    OS-locale date order — a custom picker for forced DD/MM is a later option, not done.)
- **File currency note:** historical refs above to `StyleframePhase2.jsx`/`styleframe.css`
  (removed in Phase 3) and `MirageBackground.jsx` (removed in 4.1) are superseded. Current 3D
  lives in `src/three/{HeroScene,MirageReveal,CinematicCuts,setup}.js`. Verify a file exists
  before relying on these notes.
- **New asset — booth-setup still (added post-Phase-4):** owner-supplied
  `media-originals/booth-setup/20260520_214731.jpg` (Samsung, 4000×2252, EXIF `RightTop` →
  displays portrait, 2.8 MB). Auto-oriented + resized to `public/assets/reels/booth-setup.jpg`
  (**788×1400 ≈ 9:16, 163 KB, q82, stripped**). Content: the kiosk in a warm venue — softbox
  lights, the live capture screen, a gold stanchion, the **print display board** on an easel,
  three guests in gowns posing. On-brand (gold + warm neutrals). Added to the **reels rail** as a
  still `type:'image'` card (no sound/autoplay/LIVE badge; same 9:16 frame + glare); alt string
  `reels.boothAlt` ×3 langs. It literally shows "the prints, the board, the reactions" from the
  new reels copy.
- **Then:** Phase 5 — finalize copy in all 3 languages (esp. Levantine Arabic) with the owner,
  curate the strongest before/after pairs, polish type/timing. Then Phase 6 (perf/responsive/ship:
  bake-rotate + responsive-size all media, re-encode reels, lazy budgets, deploy).

---

## 9. Addendum — 2026-12-04 (redesign v2 · see `docs/08-REDESIGN-V2.md`)

Read once from two contact sheets (the 40 live gallery afters + the 9 curated pairs) and
three reel frame-strips. **Do not re-read these images — use this section.**

### 9.1 Owner verdict on the first site (supersedes §1 "espresso-dark dominant")
The warm-dark/espresso + gold-gradient direction was rejected (2026-12-04): "not professional,
not elegant, not high-end luxury, I don't like the espresso colour". **v2 palette = variant B,
taken further: pearl paper + ink + gold foil**, no brown, one neutral-black band.
`v2/src/styles/tokens.css`: paper `#FAF7F2` / `#F4EEE4`, ink `#1B1A18`, gold `#B38F4F`,
text-safe gold `#8C6B2E`, noir `#141312`.

### 9.2 The current logo
`public/assets/brand/brand-name-logo.jpg` (= root `LOGO-NAME4x.jpg`, same file, 2160²):
a **gold-foil double S-wave** above "SARAB" (thin wide-tracked roman caps) and
"AI PHOTOBOOTH", on white silk inside a thin gold rounded frame. This — not the older flat
bronze "≈" in `logo/logo.jpg` — is the logo the owner uses now. `v2/tools/brand.py` lifts
the gold off the silk into transparent WebP (lockup / mark / wordmark); clean on pearl and
on black. The confirmation card (`booking-confirmation.png`) sets its Arabic in a Naskh
(Amiri-like) with a small four-point star between hairlines → v2's Arabic display face
and its `Ornament`.

### 9.3 CORRECTION to §3 — before/after ARE subject-aligned
§3 said the two states are "entirely different scenes… a wipe reveals a jarring mismatch".
For the 9 curated pairs this is wrong: **the people sit in exactly the same place and pose
in both frames; only the room and the light change.** A wipe therefore works beautifully
(the guests stay put while the hall becomes the scene) and is far clearer to a stranger
than a dissolve. v2's centrepiece is a drag/auto **wipe** (`v2/src/components/Compare.jsx`).
Every after carries the event name + date bottom-LEFT and `@sarab_ai25` vertically
bottom-right — never cover the bottom-left (it is the proof of "your names on every print").

### 9.4 Style worlds (per after id — the 40 on the live site)
| Style (key) | Ids |
|---|---|
| Candlelight ballroom (`candle`) | 01 111 118 129 193 66 76 80 205 |
| Golden-hour garden / pergola (`garden`) | 03 08 12 132 156 169 178 232 46 94 99 |
| White floral arch & drapes (`arch`) | 113 128 148 21 286 41 43 |
| White wisteria (`wisteria`) | 154 216 |
| Rose wall studio (`rose`) | 200 213 29 204 |
| Grand chandelier ballroom, ivory & gold (`ballroom`) | 162 270 51 |
| Blush rose arch / bokeh (`rosearch`) | 54 65 86 87 |

Pairs: 05 ballroom · 17 garden · 53 garden · 76 candle · 80 candle (group of friends) ·
81 garden (group) · 113 arch · 169 garden (father + two boys) · 295 wisteria (older couple).
Every "before" is the same venue: beige hall, wall sconces, a column, on-camera flash.
Bright styles (arch / wisteria / ballroom) sit best on the pearl page; 113 leads the hero.

v2 manifesto (2026-12-04): pair **05** is laid down as two prints ("the photo" / "the portrait");
its after carries an event stamp bottom-left, which reads well as a real print.

**Per-portrait notes (looked at once, 2026-12-05, as two low-res contact sheets — do not redo).**
The owner asked whether the styles wall should show 40+. Findings:
- **All 40 come from only two events**, stamped bottom-left 20.05.2026 and 22.05.2026 (the
  second is a groom's party — tarboush and abaya appear). The same guests recur across frames.
- Heavy repetition: `garden` ×11 (two variants — open sunset pergola 03 12 132 156 169 178 99;
  green woodland arch 08 232 46 94); `candle` has five near-identical "one man standing"
  frames (01 111 129 193 76); 86 and 87 are the same two women in almost the same pose; the
  man in 65 is the man in 66; the groom is in both 204 and 205.
- Who is in each (for future swaps): couples 113 66 12 270 29 213 286 232 94 · friends 80 (girls,
  group) 21 (women, group) 118 (two men) 156 (two women) 87/86 (two women) 51 (two teen boys) ·
  families 99 (parents + girl) 169 (father + two boys) 178 (father + small boy) 132 (mother + son)
  54 (mother + daughter) 216 (mother + small boy) 43 (girl in white + two boys) · small children
  alone 148 · grandparents 200 · groom's moment 204 (kiss on the cheek) 205 (lifted by friends) ·
  single women 154 162 41 46 08 · single men 01 (boy) 111 129 193 76 128 65.
- **v2 wall = 20 of the 40** (`ORDER` in `v2/src/data/media.js`): `113 80 270 54 200 154 12 204
  148 162 · 99 66 21 216 87 51 156 29 41 01` — 2–4 per look, each adding a look or a kind of
  guest; pair-afters 76 and 169 left out because the Proof section already shows them.
- Gap worth more than quantity: nothing here is from a graduation, a kindergarten/Christmas
  party, a henna or a company event — the kinds of occasion the owner says have their own
  styles. New portraits should come from those, and from more than two dates.

> **Superseded for v2 on 2026-12-05 (same day, later):** the owner supplied a re-processed,
> shareable set — see **§9.7**. The ids and the selection above describe the OLD 40 (still what
> the live site shows); v2 no longer uses any of them.

### 9.5 Reels (the three on the live site)
- `lv_0_20260522135817` (23 s): 0–4.5 s a collage building on **black**; 4.9–15.1 s live
  footage (two girls posing, operator at the camera with guests laughing, guests at the
  booth, the prints board); 15.5 s+ letterboxed result stills. v2 uses only 4.9–15.1 s.
  A small white heart outline is baked into the centre of the frame throughout.
- `printed-1` (11 s): slow pan across the board of printed portraits.
- `printed-2` (6.8 s): one print close-up (man in tuxedo, rose wall), then the board.

### 9.6 v2 derived assets (never hand-edit — regenerate)
`bash v2/tools/assets.sh` (pairs 1080 + 640 WebP, 40 afters 720 WebP, reels 720p, posters)
and `python3 -I v2/tools/brand.py` (logo pieces, pearl silk from `brand/final.jpg`'s bottom
band). Output: `v2/src/assets/` (~11 MB). Only people already published on the live site
are used; adding a new face is the owner's decision (consent rule in `SARAB-CONTEXT/content.md`).

### 9.7 The shareable set — `media-originals/pairs/` (owner, 2026-12-05) — v2's ONLY people photos
Owner: "it has the photos I can share re-processed, more clear, higher quality. so use those
instead of the old." Looked at once (two contact sheets + one larger sheet) — do not redo.

- **39 photos, each as two files**: `NN_<source>_<style>_1-original.jpg` (4000×6000, as taken in
  the hall) and `NN_<source>_<style>_2-final.jpg` (2160×3240, the portrait). sRGB, no profile,
  no EXIF rotation. NN runs 01–47 with gaps. **NN is the id used in v2** (it is NOT the old
  `wedding-NN` number — e.g. new 12 = old 113, new 16 = old 80, new 04 = old 05).
- **Register: perfect in all 39** (edge correlation peaks at zero shift) — a wipe keeps every
  person in place. Every final carries the event stamp bottom-left and `@SARAB_AI25` up the
  right edge; 35 has no visible stamp.
- **Three events** now: 20.05.2026 (beige hall, wall sconces), 22.05.2026 (wood-panel wall and
  a door behind the guests), 29.06.2026 (plain white wall) — the third is new to the site.
- **Two photos exist in two styles** (same original): 01 + 02, and 32 + 33.

| Style (owner's file name → v2 key · label) | Ids |
|---|---|
| `Candlelit-Evening` → `candle` · Candlelight | 07 15 16 18 34 41 |
| `sunset` → `garden` · Sunset garden | 03 06 13 17 23 44 |
| `wedding` → `green` · Green garden (woodland arch) | 08 27 38 |
| `wedding-white` → `arch` · White arch | 01 09 10 11 12 19 21 24 36 |
| `wedding-wisteria` → `wisteria` · Wisteria | 20 32 37 43 |
| `Faded-Romance` → `rose` · Rose wall (cream studio, rose drapes, fireplace) | 02 29 42 45 46 |
| `seamless-gala-ballroom` → `ballroom` · Grand ballroom | 04 28 33 47 |
| `wedding-magical` → `rosearch` · Rose arch | 14 |
| `Petal-Cloud` → `petal` · Petal cloud (hanging-flower pavilion, mountain view) | 35 |

Who is in each (date in brackets: a = 20.05, b = 22.05, c = 29.06):
01/02 a young woman in a pink gown, alone (a) · 03 teen couple, red gown (a) · 04 couple, green
dress + blue suit (a) · 06 couple, gold gown (a) · 07 and 08 the same couple, yellow dress (a) ·
09 six women friends (a) · 10 four women (a) · 11 girl in white between two boys in suits (a) ·
12 expecting couple, pink dress (a) · 13 couple, white-silver dress (a) · 14 mother + daughter (a) ·
15 man, grey blazer (a) · 16 big group of the bride's friends (a) · 17 group of women, close (a) ·
18 man in a tuxedo by a fireplace (b) · 19 young man, white suit (b) · 20 woman in red, alone (b) ·
21 eight young women, one in red kneeling (b) · 23 father + two boys (b) · 24 expecting couple,
navy dress + beige suit (b) · 27 couple, white suit + lilac dress (b) · 28 and 29 the same couple,
blue-gold gown (b) · 32/33 couple, red dress + white shirt (b; she is the woman of 20) ·
34 boy in a navy three-piece (a) · 35 woman in a black gown, alone (c) · 36 couple laughing face
to face (c) · 37 grandparents (c) · 38 four adults, the grandparents among them (c) · 41 couple,
red satin dress (c) · 42 the couple of 36 holding their baby (c) · 43 the same family, baby
lifted in the air (c; the baby's head touches the top edge) · 44 three friends (b) · 45 the
groom in tarboush and abaya, kissed on the cheek (b) · 46 and 47 the same man, white blazer (b).

**What v2 uses** (`v2/src/data/media.js`; derived by `v2/tools/assets.sh`, which wipes the old
derived files first):
- Hero (4 pairs): **12** white arch · **16** candlelight friends · **08** green garden · **43** wisteria, baby.
- Manifesto's two prints: **04**.
- Proof (9 pairs, one per style, none a hero pair): 37 45 23 28 14 41 09 27 35.
- Wall (20 of 39, all nine styles): `36 42 06 35 07 38 21 14 44 29 · 01 34 32 33 24 03 46 17 11 18`
  — 32 and 33 side by side on purpose (same photo, two styles). A style chip shows *every*
  portrait of that style (not only the wall's); chips exist for styles with 2+ portraits.
- Sizes: pairs 1080×1620 + 640×960; wall tile 720×1080; lightbox 1200×1800 (loaded on open).
- Still missing: anything from a graduation, a kindergarten/Christmas party, a henna or a
  company event.

### 9.8 Client messages — `media-originals/feedback/` (owner, 2026-12-06) — "In their words"
The owner's own screenshots of WhatsApp messages clients sent him after their events
("very good feedbacks, should we have these?"). **Read once, all 15 — do not re-read.**

- **What they are**: WhatsApp Business, dark mode, English phone UI, 1440 px wide, each already
  cropped by the owner to the message bubble(s): slate bubble (≈ `#1f272b`) on near-black doodle
  wallpaper (≈ `#0a1216`), white Arabic text, a small ❤ reaction chip under most. Spoken
  Galilee Arabic; two use the Hebrew word איכות ("quality"). Ten of the fourteen are
  "good morning" messages sent the day after — hence the section's title.
- **Privacy: 14 of 15 show no client name, no number, no profile photo.** The fifteenth,
  `Screenshot_20261113_111638` (1440×4319), is the whole conversation and **shows a client's
  phone number** in a quoted reply, plus the owner's own replies — **never use it**; its first
  message is w12 on its own. Two messages address the owner by name ("Boulos") — his name, fine.
- **Ids** (v2: `v2/tools/words.py` → `v2/src/assets/words/wNN.webp` + `meta.json`; order by date
  in the file name, which is the screenshot's date, not always the message's):

| id | file `Screenshot_…` | what the client says (gist) |
|---|---|---|
| w01 | 20260903_170315 | "Wow, what quality — the photos are stunning." (short; green reply strip above and the typing bar below are cut off by the tool) |
| w02 | 20260924_133902 | All the guests asked where I found you; first time they see such an idea; "as if I'd gone to a studio for a private shoot"; "something luxurious"; can't wait for the album. **The strongest.** |
| w03 | 20261011_111940 | Two bubbles. Everyone enjoyed, guests asked where you're from; gracious manner; "thank you, brother Boulos". |
| w04 | 20261011_112159 | Everyone said it's the best idea we brought this season, unlike the rest; "surely not the last time". |
| w05 | 20261014_101921 | Everything well organised, everyone loved the photos and asked about you; "something new". |
| w06 | 20261014_101938 | "No one like you… God willing you'll be at all my celebrations." |
| w07 | 20261021_112440 | Two bubbles. "An artist"; "so glad I chose you… no word can describe it". |
| w08 | 20261024_122551 | "The zawye added something wonderful… everything was perfect." (client's own word: zawye; owner's 🤍 reply below is cut off by the tool) |
| w09 | 20261024_122654 | "Dear Boulos… the best part of the party; everyone asked about you"; sorry for the late reply. (bubble's top edge was outside the owner's crop) |
| w10 | 20261029_162403 | Not a single person who wasn't happy; "a new, lovely idea — you'll go far". (top edge outside the crop) |
| w11 | 20261105_090447 | "We got home and everyone was still talking" — treatment, taste, class, smiles; professionalism and photo quality. |
| w12 | 20261113_111710 | A bride, the morning after, long: the zawye and the idea, photos/quality/backgrounds; special thanks to the two operators — kind, patient, smiling. |
| w13 | 20261118_191835 | "You were brilliant… did your part as it should be and more." (1328 px wide crop) |
| w14 | 20261203_122027 | Four short bubbles: you honoured us; everyone happy with you and the photos, and their quality. (1207 px wide crop) |

- **Treatment (built 2026-12-06)**: the bubbles are lifted off the wallpaper (found by tone,
  drawn as rounded rectangles on their measured edges — a colour key left ragged edges because
  the doodles are nearly the bubble's tone) and laid on the pearl paper with a soft shadow.
  Nothing inside a bubble is changed. The slate reads as the page's ink; the ❤ chips and emoji
  are the only colour. Shown at about phone size (a full bubble = 774 px file, ≈ 330–390 px on
  screen); `fill` in `meta.json` keeps short bubbles short.
- **On the page** (`v2/src/data/words.js`): six open the section in three columns of near-equal
  height — (w02, w09) (w12, w01) (w11, w04); the other eight sit behind "read more" —
  (w05, w10, w06) (w07, w13, w08) (w03, w14). On phones each column is a slide.
- Full transcriptions (Arabic, as written) and the English / Hebrew translations are in the
  locale files under `words.items` — translations are mine and a draft.

