# 08 — Redesign v2 (built 2026-12-04 · LIVE since 2026-12-11)

> **Status: live on sarabaibooth.com since 2026-12-11** (owner: "Deploy the new website").
> v2 is now the main site: `src/` + root `index.html` + `npm run build` → `dist/`. The old
> first-build code is gone from the tree (git history up to `100b24e`; tarball in
> `ops/go-live-2026-12-11/`). Paths below that say `v2/...` now read without the `v2/`
> (`v2/src/` → `src/`, `v2/tools/` → `tools/`, `v2/privacy.html` → `public/privacy.html`).
> Go-live record at the end.

## Owner's first review (2026-12-04, same day): "Over all I like it very much"

Corrections he asked for — all applied in the three languages (treat these as facts):

- **Words (Arabic):** the booth is **زاوية** (zawye), never كشك. "Portrait" is spelled
  **بورتريت** (with a final t), never بورتريه.
- **The countdown is on the screen.** The operator does not count — don't write that he does.
- **No "seconds".** The result takes more than a few seconds to print. Say "on the spot"
  (عالمحل / במקום); never promise a speed. (He has not given a real figure.)
- **Styles are NOT designed per event and are NOT "never repeated".** One style collection
  serves all events of a kind (weddings have theirs; a kindergarten Christmas party has
  different ones) and is refreshed from time to time. **Custom styles are made as well, in
  addition** — worded on the page as "on request". (`about-me-and-sarab.md` still carries the
  old "new design for every event" line — the owner's word here is newer.)
- **Selfie boxes print names too**, so names are not a differentiator. The comparison table
  was removed; see §6 in the table below.
- **Meta Pixel:** wired in (see "Meta Pixel" below) — he switched it on the next day.

## Owner's second round (2026-12-05)

- **FAQ timing question.** The answer was fine once the opening "not long" was dropped; the
  *question* was unclear (time? or whether guests get the picture on the spot?). It now asks
  **"When do guests get their photo?"** (AR: إيمتى بياخد الضيف صورته؟). No duration is stated —
  he is happy with the answer as it is, so a real figure is no longer an open item.
- **Custom style:** keep "on request" for now.
- **Meta Pixel: on.**
- **Deposit:** do not say *how* it is paid (no Bit / PayBox), and do not say *cash* for the
  rest. The page now reads "₪300 deposit holds your date. The rest is paid on the day of the
  event." He asked whether "before the start of the event" belongs on the site or only in his
  WhatsApp messages — my recommendation, applied: WhatsApp only (it is a term for the booking
  conversation, not a selling line). One line to add if he prefers it on the page.
- **"Should we have 40+ images?"** — answered no, and the wall was cut to 20 (first pick mine,
  his to swap). Asked him for portraits from other kinds of occasion and other dates; when
  they arrive the wall should be grouped by occasion, which is how his styles really work.
- **Advanced matching** stays off for now; he asked to be reminded (see "Meta Pixel").
- **New photos (same day):** he added `media-originals/pairs/` — 39 re-processed pairs he can
  share — "use those instead of the old". **Every people photo in v2 now comes from that folder
  and from nowhere else** (hero, the two prints, proof, wall); the old derived files were
  removed from `v2/src/assets/`. Details and per-photo notes: `docs/ASSET-ANALYSIS.md` §9.7.
  The LIVE site still shows the old photos until go-live.

## Owner's third round (2026-12-06)

- **Numbers:** "get the up to date figures, carefully" → recounted from the live office,
  read-only (see "Facts on the page"). 45+ / 20+ stand, the 2027 figure is now 23.
- **Towns ribbon:** the two held towns that were missing were added on his word — Nof HaGalil
  and Bu'eine Nujeidat. 21 names now, every one a town where an event was held.
- **Client feedback — new section "In their words" (`#words`)**, between the film and the
  founder's note. He supplied 15 screenshots of WhatsApp messages from clients
  (`media-originals/feedback/`). 14 are used: six open the section, eight more behind "read
  more". They are the real bubbles, cut out of the chat wallpaper and laid on the paper —
  nothing retyped. Arabic readers see the bubble alone; Hebrew and English get a translation
  under each (mine — a draft for him to correct). **The 15th screenshot shows a client's phone
  number and is excluded by name in `v2/tools/words.py`; a check guards it.** Per-message
  notes: `docs/ASSET-ANALYSIS.md` §9.8. Switch: `showWords` in `v2/src/config.js`.
- Still open with him: the founder's note (he was told what it is for; wording is his).

## Owner's fourth round (2026-12-07)

- **Founder's note rewritten on his direction.** The line "when you message SARAB you're
  talking to me — not a call centre" is **removed** (don't bring it back). The reason he built
  SARAB is no longer "something no one has seen before" (too much about him / novelty) but
  **"we deserve it"**: our celebrations deserve photos at their level, and we deserve to leave
  with a picture we're proud of. Wording is my draft in his voice, in the three languages —
  his to correct.
- **Later the same day — he chose the final shape** from several drafts: the *story* ("at our
  weddings we care about every detail… and guests go home with a phone picture; I built SARAB
  so every guest goes home with a photo worthy of the night") + a closing "all of it was built
  here, at home — the booth, the software, every style". **Do not use the word "imported"
  (مستورد)** — he dislikes it. **Signed "Boulos · Shefa-Amr" — first name and town, no family
  name** (he is uneasy about his full name on the site; it now appears nowhere in v2). The
  closing line says "here, at home" rather than "here, in Shefa-Amr" only because the town is
  in the signature right under it.
- He said the site is "almost final"; he was also unsure about the numbers row — my advice was
  to keep it (the 2027 figure is the strongest of the three); no change made, his call.
- **Styles viewer flash fixed** (he saw a small box with the alt text for a split second when
  opening a portrait). The large image used to size the box itself, so before the file arrived
  the box was only as big as its alt text. Now a `.lightbox__frame` has the final 2:3 size from
  the first paint and shows the tile; the large file stays invisible until loaded. Guarded by a
  check that holds the large file back (`node _vv2.mjs` = 61 checks).

## Owner's fifth round (2026-12-08)

- **Saving photos made inconvenient** (he asked whether visitors can download the images).
  `v2/src/lib/protect.js` cancels the right-click / long-press menu over any photo or clip
  (including labels lying on top of one) and cancels dragging a picture out; `base.css`
  (`img, video`) turns off the iPhone long-press sheet, dragging and selection. Text, links and
  form fields keep their normal menu. He was told plainly that this is a deterrent, not a lock
  (screenshots still work; only web-size copies are online). **A small SARAB mark on the
  "after" photos was offered and NOT chosen** — don't add one unless he asks. Two checks added
  (`node _vv2.mjs` = 63 checks). He then tested on the private review link, which still had
  the old build, and reported the menu still there — the review copy was refreshed the same
  day and verified on the link itself (wall closed + opened). He seems to check v2 changes on
  the review link rather than on localhost (one occasion, my reading) — so when reporting a v2
  change, say first that the link still shows the old version and ask whether to refresh it.

## Why it was redone (owner, 2026-12-04)

- "Does not look professional… I don't like the espresso colour… not elegant, not a
  high-end luxury brand… clients don't feel this is home."
- "If a stranger went into the website, why would they buy? No reason, no explanation,
  nothing about the customer."
- Wanted: better visuals **and** a better marketing page; features that help the visitor
  and paid ads are welcome; the office and its booking data must not be affected in any way.

## Run it

```
npm run dev:v2          # http://localhost:5180  (phone on the same Wi-Fi: http://<this-pc-ip>:5180)
node _vv2.mjs           # 60 headless checks + stills in docs/styleframes/v2/
npm run build:v2        # production build → dist-v2/   (review only — not a deploy)
```

In `dev:v2` the booking form is in **demo mode**: it shows the success card but sends
nothing, so a test submission cannot create a row in the real office.

## What was NOT touched (the safety line)

`functions/` · `public/office/` · `db/` · `shared/` · `wrangler.toml` · `migration/` · `ops/` ·
`src/` · root `index.html` · root `vite.config.js` · `public/privacy.html` — zero changes (`git status` shows only
`v2/`, this doc, `_vv2.mjs`, and additive lines in `package.json` / `.gitignore`).
No remote database was read or written; the proof numbers came from a local backup file.

The new page talks to the backend exactly as the old one does:

- `POST /api/book` — same body: `{ name, phone, date, occasion, location, lang, attr, company }`.
  One improvement inside that contract: `occasion` is now chosen from a list and sent in the
  **office's own words** (عرس / سهرة عروس / حنة / خطوبة / تخرج / عيد ميلاد / عماد / شركات / أخرى)
  whatever language the visitor reads, so the dashboard's occasion counts stay clean.
- `POST /api/hit` — same event types and storage keys. New section names (`how`, `why`,
  `styles`, `words`, `package`, `faq`) show in the office's visitors tab under their key; `proof`,
  `reels`, `book` keep their existing labels. WhatsApp taps now also say which button
  (`hero`, `sticky`, `package`, `faq`, `book`, `after-form`, `styles`, `footer`).

## The idea

**Look — "pearl & gold foil".** The brand's own stationery (the gold-foil logo on white
silk, the roll-up, the confirmation card) turned into a page: pearl paper, ink type, gold
only as foil (hairlines, numerals, the one word that matters). No brown. One neutral-black
band, used once, for the manifesto. Arched portrait frame = the floral arches in the photos.
Type: Cormorant Garamond + Hanken Grotesk (EN) · Amiri + IBM Plex Sans Arabic (AR) ·
Frank Ruhl Libre + Assistant (HE). The logo is the owner's real artwork lifted onto a
transparent ground (`v2/tools/brand.py`), never redrawn.

**Message — about the customer's event, not about SARAB.** Built from the owner's own
proven lines and real objections (`SARAB-CONTEXT/about-me-and-sarab.md`):
"استوديو جوّا عرسك" as the headline; "كل الأعراس فيها سلفي بوكس. عرسك مش كل الأعراس." as the
answer to "expensive for a selfie box"; the price never appears — value first, then
"send date + town, exact quote in minutes".

**The page, in the order a stranger needs it**

| # | Section (`#id`) | Job |
|---|---|---|
| 1 | Hero (`#top`) | What it is, shown: a real snapshot → gold line sweeps → same guests in a studio scene → the print lands. Headline personalises to the occasion. |
| 2 | Towns ribbon | "We've been here" — 21 real event towns (all the towns where an event was held). Home. |
| 3 | How (`#how`) | 3 steps + live footage. |
| 4 | Before/After (`#proof`) | The 9 owner-curated pairs, drag to compare. |
| 5 | Why (`#why`) | Six things the **host** gets (names in every home, styles that suit the occasion, unlimited, a team, private gallery…). |
| 6 | Manifesto (`#different`) | His line ("every wedding has a selfie box…"), one sentence, and **two prints of the same moment**: the photo as taken / the portrait the guest takes home (pair 05). No feature table. |
| 7 | Styles (`#styles`) | **20 chosen portraits** from the owner's shareable set (10 shown, "see all" opens the rest), all nine styles; a style chip shows every portrait of that style; opens large (1200px). See ASSET-ANALYSIS §9.7. Sendable link for "what styles do you have?". |
| 8 | Live (`#reels`) | Numbers + film from real events. |
| 8b | In their words (`#words`) | What clients wrote on WhatsApp afterwards — 14 real message bubbles (6 + "read more"), translated under each for Hebrew/English. |
| 9 | Founder's note (`#note`) | A person, not a company. |
| 10 | Package (`#package`) | The full package as a menu card + how booking works + "send this page to your partner". |
| 11 | FAQ (`#faq`) | Ten real questions (price, how early, where, privacy, deposit, date change…). |
| 12 | Check your date (`#book`) | Date-first form → success card → continue on WhatsApp with the details pre-written. |

## Features added (for visitors, sales and ads)

- **Occasion personalisation.** Chips in the hero ("What are you celebrating?") change the
  headline, the manifesto, the form and every WhatsApp opener.
- **Links that pin the page** — for ads, the Instagram bio, and WhatsApp replies:
  - `/?o=wedding|bride|henna|engagement|graduation|birthday|baptism|corporate|other`
  - `/?lang=ar|he|en`
  - `/#styles` · `/#package` · `/#faq` · `/#proof` · `/#book` (lands on that section)
  - `/?from=event` (or `utm_source=event_card`) — for the QR card handed out at events:
    the hero greets a guest ("Loved your portrait? Bring SARAB to your own event").
  - `utm_source / utm_medium / utm_campaign / fbclid` are captured as before and reach the
    office with the lead. Example ad link: `/?o=henna&utm_source=instagram&utm_campaign=Henna-2027`.
- **Phone action bar** — WhatsApp + "Check your date" always one thumb away; steps aside at the form.
- **Qualified WhatsApp openers** — messages arrive already saying the occasion, and after the
  form: date, town, name.
- **Arabic first** — opens in Arabic unless the phone is Hebrew-only or the link says otherwise.
- **Share** — "Deciding together? Send this page to your partner or family."
- **Owner switches** in `v2/src/config.js`: `showFounderNote`, `showTowns`, `showStats`, `showWords`, `metaPixelId`.
- Lighter media: WebP photos, reels re-encoded 720p (2.0 / 2.5 / 1.5 MB instead of 9.8 / 6.9 / 4.1),
  no Three.js on the page (JS 125 kB gzip).

## Meta Pixel (wired 2026-12-04 · switched ON by the owner 2026-12-05)

"On" means: the ID is in the new site, so the pixel starts working **the day v2 goes live**.
It does nothing today — v2 is local, and the pixel refuses to run anywhere but the real domain.

- Code: `v2/src/lib/pixel.js` + `v2/src/components/CookieNote.jsx`; switch: `metaPixelId` in
  `v2/src/config.js` (empty the quotes = off: no notice, no script, no request).
- Pixel/dataset **1016998854003703** ("sarab-campaign-data-06.06.26", created 2026-06-06, still
  **never fired** on 2026-12-05). Read-only check that day: active, first-party cookie enabled,
  **automatic advanced matching OFF** — keep it off: with it on, Meta reads the form fields
  itself and the privacy text ("we don't send your name or phone through it") stops being true.
- Runs only on `sarabaibooth.com`; nothing loads until the visitor taps OK in a small notice
  ("No thanks" is remembered; Do-Not-Track browsers are never asked). Events = `PageView`,
  `Contact` (WhatsApp tap), `Lead` (form sent). Only the event name is sent. The office's own
  tracking (`/api/hit`) is unaffected and still counts everyone.
- **Privacy page:** v2 has its own, `v2/privacy.html` (new palette + a "Cookies and the Meta
  Pixel" part in the three languages + an "Ask me again" button that forgets the answer).
  `v2/vite.config.js` serves it at `/privacy.html` locally and puts it in the v2 build.
  `public/privacy.html` — the live one — is untouched, so none of this can reach production
  through an ordinary deploy of the current site.
- Preview the notice locally: `http://localhost:5180/?cookie` (buttons only close it).
- Honest scope: today's ads are click-to-WhatsApp, which never touch the website, so the pixel
  only earns its keep once ads (or the Instagram bio) send people to the site. And because
  it asks first, it only sees visitors who tap OK.
- Side effect to know: Meta's cookie (`_fbp`) is set for the whole domain, so a consenting
  visitor's browser also sends it to `edit.` and the gallery subdomains. They ignore it;
  nothing in the live app or the DNS is touched.
- After go-live: open the site, tap OK, and confirm in Events Manager (Test events / "last
  received") that `PageView` arrives.
- **Advanced matching — owner's decision 2026-12-05: OFF for now, and remind him.** He asked
  whether names and phones aren't needed for better ads data. Answer given: the pixel works
  without them (Meta recognises the visitor from the ad click and its own cookie); sending the
  form's phone only recovers a few visitors Meta could not recognise, and Meta already holds
  his lead numbers through the customer-list audience uploaded 2026-10-19. **Raise it again
  (a) at go-live and (b) whenever an ad is launched that sends people to the website and
  optimises for form requests — that is the moment to turn it on**, together with new wording
  in the cookie notice and in `v2/privacy.html`. The same reminder sits at the top of
  `docs/07-META-ADS.md`.

## Facts on the page and where they came from

| Claim | Source | Shown as |
|---|---|---|
| Events held | live office DB, read-only, 2026-12-06: 48 completed (all dated in the past, first 2026-05-20, latest 2026-12-02; no confirmed booking has a past date) | "45+" |
| Towns | same read: 21 distinct event towns among the 48 held (one held event, 2026-10-10, has no town recorded) | "20+" and 21 names in the ribbon — every held town, re-verified |
| 2027 dates booked | same read: 23 confirmed, on 23 different days (+9 with a deposit paid, not counted — owner rule: deposit ≠ confirmed) | "23" |
| Many book 6+ months ahead | live DB 2026-12-06: 11 of 33 confirmed/completed bookings with a real signing date were booked 180+ days ahead (15 more carry the import day and are left out) → worded as "many", no fraction | FAQ |
| Package: unlimited photos + prints 10×15, 2 operators, 3 h, gallery 1 month | about-me-and-sarab.md | Package |
| Styles: a collection per kind of occasion, refreshed from time to time; custom styles on request | owner, 2026-12-04 (corrects about-me) | How + Why + Styles + Package + FAQ |
| Countdown on the screen; printed "on the spot" (no speed promised) | owner, 2026-12-04 | Hero + How + FAQ |
| ₪300 deposit, rest paid on the day, deposit stays as credit — the page names no payment method and no "cash" (owner, 2026-12-05) | about-me-and-sarab.md | Package + FAQ |
| Names + date on every print, QR to phone, private gallery, consent before posting | about-me / CLAUDE.md / content.md | Why + Package + FAQ |
| Replies within minutes | admin.md (6 of 7 leads answered within 4 min, 23 Oct) | Hero + booking |

Numbers live in `v2/src/data/facts.js`; copy in `v2/src/i18n/locales/{ar,en,he}.js`.

**Recount 2026-12-06 (owner: "get the up to date figures, carefully").** The 12-04 numbers
came from the 20 October backup and assumed nine confirmed dates had since been held. Read
from the live office instead (three read-only SELECTs — status, date, town, booking date; no
names or phones; `rows_written: 0`): 584 records = 329 inquiry · 143 quote · 48 completed ·
32 cancelled · 23 confirmed · 9 deposit. Result: events 47 → **48**, towns 22 → **21** (the
backup's confirmed Holon date of 11 Nov was cancelled; two more events were held, 25 Oct and 2 Dec), 2027 dates 20 → **23**. Page: "45+"
and "20+" stand; the 2027 figure changed 20 → 23. Two held towns were not in the ribbon
(Nof HaGalil ×2, Bu'eine Nujeidat ×1) — added the same day on the owner's word.

## Review checklist for the owner (nothing here is final without your yes)

1. **All copy is a draft** — especially the Levantine Arabic. Edit the three locale files.
2. **Founder's note** in your name — rewritten 2026-12-07 on your direction ("we deserve photos at the level of our celebrations"); correct the wording, or switch it off (`showFounderNote`).
3. **Numbers** (45+ / 20+ / 23 — recounted from the live office 2026-12-06) and the **list of towns** — OK to publish? (`showStats`, `showTowns`)
4. ~~₪300 deposit and the booking terms~~ — reviewed 2026-12-05: ₪300 stays; no Bit/PayBox, no "cash".
5. **Selfie-box section** — now one sentence + two prints ("a selfie box prints the photo as taken; SARAB turns it into a studio portrait"). Fair and in your voice?
6. **Default language = Arabic** even on English-set phones — agree?
7. **Photos**: v2 uses only your shareable set (`media-originals/pairs/`, 2026-12-05). The pick of which go where is mine — swap any.
8. **Not included, your call**: the WOW-reaction reel (strongest emotional proof; not on the
   current site, so not added).
8b. **Client messages** (added 2026-12-06): which six lead is my pick — swap any; the English
   and Hebrew translations under them are mine — correct them; and say if any client would
   mind their message being shown, even without a name.
9. ~~Meta Pixel~~ — decided 2026-12-05: on. Still yours to read once: the notice wording
   (`cookie.*` in the locale files) and the new paragraph on the privacy page.
10. ~~Open facts~~ — settled 2026-12-05: the FAQ answers without a duration; a custom style
    stays "on request".

## Private review copy (2026-12-06)

The owner asked for a temporary Cloudflare link so he can look at v2 on his phone away from
home, or send it to someone for an opinion ("only me will use, not the official website").

- **What it is:** an unlisted address on its own Cloudflare Pages project. The project name
  (and so the address) is in `ops/v2-preview.txt` — not in git; don't write the address into
  tracked files. It is **not** the live site: `sarab-website`, `sarabaibooth.com`, the DNS,
  the database and the office are not involved in any way.
- **Publish / refresh after changes:** `bash v2/tools/preview.sh` · **take it down:**
  `bash v2/tools/preview.sh --delete`. Both are owner-requested actions — refresh it when he
  asks for a new look, not on every edit.
- **Why it is safe:** built with `VITE_PREVIEW=1` — nothing from `public/` is copied (no
  office dashboard files, no old people photos; only the four icon files), the form is in
  demo mode (a test request goes nowhere), no visits are counted (`/api/hit` is never
  called), the Meta Pixel cannot run (wrong host), and `X-Robots-Tag: noindex` +
  `robots.txt` keep crawlers out. Wrangler runs from an empty temp folder, so the repo's
  `wrangler.toml` (database binding) and `functions/` are never uploaded: static files only.
  The script refuses to publish if any of that is not true.
- **What it is not:** password-protected. Whoever has the link can open it. If the owner
  wants it locked to his e-mail, put a Cloudflare Access app in front of the project.
- **Verified after the first publish:** home 200, noindex header present, `POST /api/book`
  and `/api/hit` → 405 (no backend), a test booking in a phone-sized browser made no network
  request, no Meta request, 37 images / 0 broken; live site unchanged (apex + www 200,
  `/office` still 302 to Access, old bundle still served).
- **At go-live:** delete it (`--delete`).

## Go-live (only after approval)

1. Privacy page: copy `v2/privacy.html` over `public/privacy.html` (already restyled, with
   the Meta-cookie part) and drop the `v2Privacy` plugin from the Vite config.
2. Promote v2: move `v2/src` → `src`, `v2/index.html` → `index.html`, point the root
   `vite.config.js` at it (or keep the v2 config and build to `dist`), drop the old sections
   and the now-unused `three` dependency.
3. **Remove the old people photos from `public/assets/`** (old gallery/pairs jpgs and the
   hero/web sets) — they are not in the owner's shareable set, so they must not stay reachable
   after go-live — and prune the old reels the new page no longer uses. Check first that
   nothing else links to them.
4. `npm run build` → check `dist/office/index.html` is byte-identical to `public/office/index.html`
   → `npx wrangler pages deploy dist` (expect to ask the owner; wait ~20 s before testing).
5. Verify: apex + www 200, `/office` still 302 to Access, one real test lead reaches the
   office with the right occasion + source, then delete the test row with the owner.
6. Pixel: confirm `PageView` arrives in Events Manager, and **remind the owner of the
   advanced-matching decision** (see "Meta Pixel" above) — still off, or time to turn it on?
6. Update this doc, `docs/05` (deploy log) and `SARAB-CONTEXT/admin.md`.

### Go-live record — 2026-12-11 (deploy `6c1cf0df`, replaces `ba3a5015`)

- Owner, after the styles-wall question: "keep for now. Deploy the new website."
  Same evening: the wall's button changed from "See all 20 portraits" to "See 10 more
  portraits" (AR/HE/EN) — it opened a selection of 20 while the style chips hold all 39,
  so "all" was wrong. Chips + the 19 chip-only portraits stay (owner: keep for now).
- **Promoted:** `v2/src` → `src`, `v2/index.html` → `index.html`, `v2/tools` → `tools`,
  `v2/privacy.html` → `public/privacy.html`; root `vite.config.js` = the v2 config (dev on
  5180 — the port his phone is allowed through the firewall; review-copy plugin kept; the
  v2-privacy plugin dropped). `package.json`: scripts back to `dev`/`build`/`preview`;
  dropped `three` and three unused fonts. `_vv2.mjs` kept its name, now checks the main
  layout (63/63 PASS before deploy).
- **Old media out of the served site:** all of `public/assets/` (old before/after faces,
  old reels, brand art, old logo) moved to `media-originals/old-site-assets/` (git-ignored,
  still in git history). `tools/brand.py` reads the brand art from there now. Nothing on the
  page or in the office linked to them. Live: those old addresses now return the page, not
  the files.
- **Build:** `dist/office/index.html` byte-identical to `public/office/index.html`;
  `functions/` unchanged since the 12-01 deploy; form not in demo mode; pixel ID present;
  23 MB in all.
- **Verified live:** apex + www 200 on the new bundle; `/privacy` serves the new page;
  `/office` and `/office/api/bookings` 302 to Access; Pages secrets unchanged
  (`EMAIL_API_TOKEN`, `INVOICE4U_API_KEY`, `WA_WEBHOOK_TOKEN`); `edit.sarabaibooth.com`
  answers (separate service, untouched; no DNS change). Browser on the live site, with
  `/api/book` + `/api/hit` answered inside the test browser (nothing written to the
  office): AR/HE rtl, EN ltr, 37 images, 0 broken, 0 old paths, no page errors; phone form
  (HE, utm tags) sends exactly the 8 fields `book.js` reads, occasion in the office word,
  campaign attached; no sideways scroll at 390 px.
- **Meta Pixel:** nothing loads before the visitor answers; after OK, `fbevents.js` + the
  pixel's config load. Meta drops events from a browser that announces itself as
  HeadlessChrome (nothing reached `/tr`); with an ordinary phone user-agent the `PageView`
  went out and Meta answered 200. Events Manager, read-only: pixel `last_fired_time`
  2026-12-11 21:43 (first event ever), automatic advanced matching still **off**.
- **Not done on purpose:** no real test lead was sent (it would write a row to the office
  and e-mail the owner) — the request shape is proven by the check, `book.js` is unchanged.
  The owner can send one from his phone; delete the row afterwards.
- Private review copy `--delete`d (project gone; the live site carries the same page).
- Rollback, if ever needed: Cloudflare dashboard → Pages → sarab-website → Deployments →
  `ba3a5015` → "Rollback to this deployment" (the old page with the old photos).
