# 05 — Deploy & Backend

The website is built. This document covers wiring the booking form to a backend, building
a private admin dashboard for bookings, and deploying — all on Cloudflare, on the same
account as `sarabaibooth.com`.

> **Scope & safety.** Work only inside this website project. SARAB's **live photobooth app
> is a separate project and is out of scope — never open or modify it** (see the safety
> boundaries in `CLAUDE.md`). This doc is the *only* source you need for how the domain
> works; you do not need — and must not use — access to the live app's files to deploy.
> When touching Cloudflare DNS, **only add the new site's hostname; never edit or delete any
> existing record**, and confirm with the owner first.

## How the domain is used today (do not disturb)

`sarabaibooth.com` is already on Cloudflare. Its subdomains are in **production**:

- `edit.sarabaibooth.com` — delivers result images to guests at events via QR-code scan.
- Other subdomains — digital galleries sent to customers after events.
- The domain may also route email.

All of the above must keep working untouched. Adding this website is **purely additive** —
it only creates records for this site's own hostname and changes nothing else.

## Architecture (everything on Cloudflare)

- **Hosting** — Cloudflare Pages. Vite + React SPA. Build command `npm run build`, output
  directory `dist`. Auto-deploys on every push to the connected GitHub repo.
- **Form backend** — a Cloudflare Pages Function (file under `/functions`, e.g.
  `/functions/api/book`). On submit it does two things:
  1. Writes the booking to the database (Cloudflare D1).
  2. Emails the owner a notification.
- **Database** — Cloudflare D1 (SQL, on the same platform). Stores every booking.
- **Admin dashboard** — a private route with a custom UI that reads bookings from D1
  (filter by date, mark confirmed/paid, search by name, etc.). Not a spreadsheet.
- **Access control** — Cloudflare Access (Zero Trust) gates the dashboard route so only the
  owner's email can open it. No password logic in the code. Free for up to 50 users.

## Email — Cloudflare Email Service (decided)

The owner wants a notification **to himself only** ("someone is interested, reply fast") —
no customer-facing email. Use **Cloudflare Email Service**: sending to the owner's own
verified destination address is free on all plans, with no third-party account or API key,
all on Cloudflare. Set up the owner's address as a verified destination, and have the
Function send the booking notification there on each submit.

(If the owner ever wants to email the *customer* too — e.g. an auto-confirmation — that
would need the Workers Paid plan, or switch that piece to Resend. Not needed now.)

## Existing booking data — migrate, preserving everything

The owner will provide his current booking file. It is **one workbook with several sheets
and real data already in it**. This data is important.

- **Preserve every row. Do not lose or overwrite any existing data.**
- **Back up the original before migrating** (keep an untouched copy of the workbook and an
  export of what gets loaded).
- Read all sheets, map them into the D1 schema, and import. Confirm the columns/sheets with
  the owner before importing.
- **Where to put the file:** in a dedicated folder at the project root such as `migration/`
  — **never** inside `public/` (that would publish private customer data on the live site)
  and never committed to the repo. Add it to `.gitignore` so it can't be pushed to GitHub.
  After a verified import into D1, the file no longer needs to live in the project; keep the
  owner's own backup copy outside the project.

## Domain — serve on the apex (decided), safely

The owner wants the marketing site on the **root domain itself**, `sarabaibooth.com` (plus
`www`), **not** a subdomain — and without affecting anything already running.

This is safe because the apex is a **separate DNS record** from the production subdomains.
Attaching the site touches only the apex/`www` records; `edit.sarabaibooth.com`, the gallery
subdomains, and email are untouched.

- Attach `sarabaibooth.com` (and `www.sarabaibooth.com`) as **custom domains on the Pages
  project**. This creates/updates only those records — the scoped, safe way to do it.
- **Precondition:** confirm the apex is currently free (not already serving something). If
  something is on it, stop and ask the owner before changing it.
- **Never** edit or delete `edit.`, gallery, or email records. List all DNS records before
  and after, and confirm the production ones are unchanged.
- **Admin dashboard:** to avoid adding to the subdomain space, serve it as a **protected path
  on the same site** (e.g. `sarabaibooth.com/office`) behind Cloudflare Access. A dedicated
  `admin.` subdomain is also fine (still additive/safe) if cleaner — recommend one to the owner.

## Cost / free-tier ceilings (stays free at this scale)

- Cloudflare Pages: unlimited bandwidth, 500 builds/month, one concurrent build.
- Workers / Functions: 100,000 requests/day.
- D1: 5 GB storage, 5M rows read/day, 100K rows written/day.
- Cloudflare Access: free up to 50 users.

A booking site is nowhere near these limits; paid ($5/mo Workers Paid) only becomes relevant
at very high daily volume. **One caveat:** Cloudflare's terms discourage serving large video
files over the CDN (512 MB per-file cache limit). Keep the reels short and compressed; if
video grows heavy, move it to Cloudflare Stream or R2 rather than serving big files from Pages.

## Build order (careful, step by step — check in with the owner at each stage)

1. Set up D1 and the form → Function (write to D1 + email the owner via Cloudflare Email
   Service). Test one real submission reaches the inbox and lands in D1.
2. Confirm the WhatsApp button uses the owner's real number in the `wa.me` link.
3. Back up, then import the owner's existing bookings (all sheets → D1), preserving every
   row. Verify the data after import.
4. Build the private admin dashboard and put it behind Cloudflare Access.
5. Create the Pages project, connect the GitHub repo, deploy. **Before** attaching the
   domain, list the existing DNS records. Attach `sarabaibooth.com` + `www` as custom
   domains on the Pages project. Afterward, verify `edit.` / gallery / email records are
   unchanged.

## Credentials & permissions

Deploying via Wrangler needs a **Cloudflare API token**. Important:

- Create a **brand-new token dedicated to this project** — do **not** reuse, read, or copy
  the live photobooth app's token or credentials. A separate token keeps this project's
  blast radius isolated from the live app. (Reusing the old one is *more* dangerous, not
  less.) Store it as a local secret, never in the repo.
- The owner is new to this. **Claude Code should tell the owner the exact minimal set of
  permissions the token needs** (based on the operations it will run — Pages, D1, Workers,
  and DNS:Edit scoped to the single zone `sarabaibooth.com`), then **walk the owner
  click-by-click** through creating it in the Cloudflare dashboard (My Profile → API Tokens →
  Create Token). This is the one step only the owner can do; it takes a couple of minutes.
- **Listing the DNS records is Claude Code's job, not the owner's** — with the token, Claude
  Code lists them via the API (a safe read) before and after attaching the domain, and
  confirms the production records (`edit.`, galleries, email) are unchanged.
- Because a zone DNS-edit token can touch every record in the zone, treat DNS as the
  sensitive step: use the Pages custom-domain flow (scoped to the one hostname) and the
  "only add, never edit/delete" rule. If any action would modify an existing record, stop
  and ask the owner.

## What the owner needs to provide

- The email address to receive booking notifications (verified as a Cloudflare destination).
- WhatsApp number for the button.
- Confirmation that the apex `sarabaibooth.com` is free to use for the site.
- His current booking workbook (multiple sheets, with data) for migration.
- A scoped Cloudflare API token (for Wrangler deployment).

## Progress log (sessions append here)

### 2026-07-03 — Step 1 ✅ (booking backend) + reels slimdown
- **D1** `sarab-bookings` (EEUR, id `1557e480-9c59-4264-a363-183580c00156`), schema in
  `db/schema.sql` — form fields + `status`/`source` + an `extra` JSON catch-all so the
  Step-3 workbook import can be lossless.
- **Function** `functions/api/book.js`: validation + length caps + honeypot (`company`)
  → D1 insert → Email Service REST notify (best-effort: a mail failure never loses a
  booking already saved).
- **Form wired**: `src/config.js` → `formEndpoint: '/api/book'`; UI error state added with
  a trilingual `booking.form.error` string (⚠ draft copy — owner sign-off pending).
- **Email**: destination `sarabtech8@gmail.com` verified; owner ran the Email **Routing**
  onboarding (adds apex MX ×3 + SPF TXT + DKIM TXT — **additive only**; all 10 pre-existing
  records verified byte-identical via the `ops/dns-snapshots/` diff). That state suffices
  for REST sends to verified destinations from `bookings@sarabaibooth.com`. Full chain
  verified live: POST → D1 → `emailed:true` → `delivered:[sarabtech8@gmail.com]`.
  (Without any onboarding the REST send returns 500 `email.sending.error.internal_server`.)
- **Preview deploy** (throwaway; no DNS, no GitHub): `sarab-preview.pages.dev` via
  `wrangler pages deploy dist` (direct upload; bindings from `wrangler.toml` — its `name`
  must change when the real Step-5 project exists, then delete `sarab-preview`).
  Secret `EMAIL_API_TOKEN` set via `wrangler pages secret put`.
- **Reels (owner directive)**: ship only the 3 current videos, re-encoded **muted** (audio
  stripped): printed-1 6.6 MB · printed-2 4.0 MB · lv_0_20260522135817 9.4 MB — all under
  Pages' 25 MiB/file limit. Sound toggle removed (JSX + CSS + i18n keys). The 7 unused
  videos + pre-encode sources are preserved in `media-originals/` (gitignored). dist
  weight: 413 MB → 62 MB.
- **Tokens** (owner's `~/.secrets/`, outside the repo): `sarab-cf-token` (Pages/D1 edit,
  DNS **read-only**), `sarab-email-token` (Email Sending only; lives as the Pages secret).
- **Cleanup owed before the Step-3 import**: delete D1 test rows ids 1–3 (`TEST - *` /
  email tests).

### 2026-07-03 — Step 2 ✅ (WhatsApp) · Step 3 ✅ (workbook migration)
- **WhatsApp confirmed by owner**: `972544997768` (already wired in `src/config.js`).
- **Workbook** `migration/SARAB_Bookings.xlsx` (12 sheets, Arabic) backed up first
  (`migration/backup/…backup-2026-07-03.xlsx`, sha256-verified) + all sheets exported to
  CSV (`migration/backup/sheets-csv/`). Workbook anatomy: master sheet **الحجوزات** +
  operational sheets (أسعار المدن، الأرباح والمصاريف، مصاريف عامة، المخزون، القوائم) +
  6 formula-derived views (dashboard/confirmed/finished/search/CAPI/callback) that the
  Step-4 dashboard recreates live.
- **Schema v2** (`db/schema.sql`): `bookings` widened to the real business fields
  (booking_no SARAB-NNN, first/last name, city/region/venue, times, price/deposit/
  remaining, payment_status, lead_source, interest, callback, notes, status in the
  **owner's Arabic vocabulary** — site leads default to `استفسار`); new tables
  `city_prices`, `event_finances`, `general_expenses`, `inventory`, `options`
  (vocabularies from القوائم), `import_archive` (every non-empty raw row of all 12
  sheets — lossless regardless of mapping). Old v1 table dropped (removed the 3 test
  rows); form function now writes `venue` (was `location`).
- **Import** via D1 HTTP API with bound params (`migration/import_to_d1.py`, gitignored):
  bookings **56** · city_prices **37** · event_finances **6** · general_expenses **5**
  (an earlier "6" count had included the header row) · inventory **4** · options **38** ·
  archive **327**. **Verified: 56/56 bookings × 29 fields — 0 mismatches**; status
  distribution matches the workbook exactly (عرض سعر 23، مؤكد 17، مكتمل 6، ملغي 6،
  استفسار 2، دفع العربون 2). Live form probe on v2 (`emailed:true`, venue mapped,
  status استفسار) then deleted — final count exactly 56.
- **Next (Step 4)**: admin dashboard at a protected path (`/office`) reading D1, behind
  Cloudflare Access (owner email only; one-time-PIN login). Data endpoints must also
  validate the Access JWT themselves — never deploy them unprotected, the data is real.

### 2026-07-03 — Step 4 ✅ (private dashboard behind Cloudflare Access)
- **Zero Trust team already existed** (`sarabtech.cloudflareaccess.com` — presumably from
  the live app's tunnels), so no onboarding was needed. Owner added token permission
  `Access: Apps and Policies → Edit`; org/IdP endpoints remain outside the token's reach.
- **Access app** "SARAB Office (preview)" (id `4613ab44-db54-4ce7-96b1-ae900d9b82b8`,
  aud `c15f0846…9ff8`) walls `sarab-preview.pages.dev/office`; policy allows only
  `sarabtech8@gmail.com`; 24 h sessions. Existing Access apps at creation time: none.
  **Re-scope at Step 5** (add `sarabaibooth.com/office` app or update domain) and update
  `ACCESS_AUD`/`ACCESS_TEAM_DOMAIN` in `wrangler.toml` `[vars]`.
- **Defense in depth**: `functions/office/_middleware.js` verifies the Access JWT
  (signature vs team certs, aud, iss, exp) on every `/office` request including static
  assets; `.dev.vars` `ACCESS_DEV_BYPASS=1` works on localhost only.
- **API** (`functions/office/api/`): `meta` (options/cities/KPIs/months/email),
  `bookings` GET filtered list + POST create (auto-continues `SARAB-NNN` numbering,
  `source='office'`), `bookings/[id]` GET/PATCH (whitelisted fields; **no DELETE** —
  cancellation is the `ملغي` status, history is never erased).
- **UI** `public/office/index.html` — self-contained Arabic RTL page, SARAB dark-gold
  theme: KPI cards (مواعيد قادمة، استفسارات، عروض سعر، مبالغ متبقية), tabs الحجوزات /
  إعادة الاتصال / أسعار المدن, live search + status chips + month/upcoming filters,
  row → edit drawer (all fields, auto `remaining = price − deposit` until manually
  overridden), new-booking drawer, tap-to-WhatsApp everywhere, `noindex`.
- **Verified**: local CRUD green; production `/office` + `/office/api/*` 302 → Access
  login (no data ever served anonymously); tokenless/forged-JWT/hashed-deployment-URL
  requests all 403. Public site + booking form unaffected. Owner login test pending
  (one-time PIN to the allowed email). If the login page offers no email option:
  Zero Trust → Settings → Authentication → Login methods → add **One-time PIN**.
### 2026-07-03 — Step 4.1 ✅ (owner requests: price tiers + booking intel)
- **Price tiers** (owner's design, distance/region-based): new tables `price_tiers` +
  `cities` (migration `db/migrations/2026-07-03-pricing.sql`, idempotent) — seeded from
  the imported `city_prices` (kept untouched): 7 tiers auto-detected from the 7 distinct
  prices, 37 cities mapped, verified. Changing a tier's price re-prices all its cities.
- **أسعار المدن tab** is now a manager: tiers sorted price-ASC with editable name/price,
  add/delete tier (delete only when empty), cities list with a tier `select` to move a
  city, add/delete city. All through `functions/office/api/pricing.js` (GET/POST/PATCH/
  DELETE, `{type:'tier'|'city'}`).
- **Booking intel** (`shared/intel.js`, used by both the public form and the office):
  `dateConflicts` (bookings on the same event_date with مؤكد/دفع العربون/مكتمل) +
  `cityMatch` (free-text location → normalized city → tier price; containment match only
  for names ≥3 chars). Surfaced in three places:
  1. the owner's **notification email** (— فحص تلقائي — block: ⚠ date taken by whom / ✅
     available + 💰 suggested price);
  2. the booking's `extra.auto` JSON (permanent record of what was known at submit);
  3. the **drawer intel strip** (`/office/api/intel`, live re-check on date/city edits)
     with one-tap **اعتماد السعر** (fills price, recalcs remaining) and **رد جاهز عبر
     واتساب** — a pre-filled reply in the lead's own site language (ar/he/en templates in
     `REPLY`, ⚠ draft copy pending owner sign-off).
- **Verified**: local curls (pricing CRUD, intel, form-with-intel) + headless browser
  (`_vintel.mjs`: pricing tab renders, intel strip shows conflict + price, اعتماد السعر
  fills 1800, reply button present, zero console errors; shots `voffice-pricing.png`,
  `voffice-intel.png`). Live demo lead #59 (date 2026-07-18 + الناصرة) stored
  `extra.auto` = conflict SARAB-030 + 1800 ₪ and emailed the enriched notification.
  **Gotcha logged:** a POST fired seconds after `wrangler pages deploy` hit the previous
  function version (propagation) — wait ~20 s before end-to-end tests. Demo row #59 to
  delete before Step 5.
### 2026-07-03 — Step 4.2 ✅ (owner requests: full workbook surface + pro polish)
- **المالية tab**: finance KPIs (revenue over مؤكد/دفع العربون/مكتمل, collected deposits,
  total expenses, approximate net) + the two imported tables now fully editable:
  per-event الأرباح والمصاريف (expand-row editor; `total_expenses`/`net_profit`
  recomputed server-side — the workbook's own formula: net = price − Σcosts) and
  مصاريف عامة (with the imported expense-category vocabulary as a datalist).
  API `functions/office/api/finance.js` (GET/POST/PATCH/DELETE, `{table:'event'|'general'}`).
- **المخزون tab**: items editable via the same expand-row editor; `qty_left` and
  `state` (منخفض when ≤ alert_at) computed server-side. `functions/office/api/inventory.js`.
- **Date-conflict red flags**: `/office/api/bookings` returns `conflict_dates` (dates
  with 2+ non-ملغي bookings); the table paints those date cells red with ⚠ on every
  affected row. (In prod today: 2026-07-18 = SARAB-030 + demo lead #59.)
- **Booking delete** (owner's explicit request, overriding the earlier no-delete
  stance): DELETE `/office/api/bookings/:id` + a confirm-guarded حذف button in the
  drawer footer. Recommended habit stays "mark ملغي"; delete is for junk/test rows.
- **CSV export** of the current filter (BOM'd UTF-8 → Excel-safe Arabic) + the count
  line now shows Σ remaining for the visible rows.
- **Smartphone layout**: ≤720px the bookings table becomes labeled cards
  (`td::before = attr(data-l)`), tab bar scrolls, drawer is full-width. Desktop keeps
  the dense table.
- **Verified** (`_venhance.mjs`, headless desktop + 390×844 mobile): conflict flags ×2
  on both form factors, card layout active (thead hidden), finance/general/inventory
  rows render + editor expands, drawer delete visible, zero console errors. Shots:
  `venh-finance/inventory/mobile/mobile-drawer.png`. API round-trips all green
  (totals recompute, low-stock flip, delete→404).
### 2026-07-03 — Step 4.3 ✅ (analytics · Meta attribution & CAPI · privacy+נגישות · dynamic filters)
- **Analytics, self-hosted in D1** (`events` table; no cookies, no IPs, per-tab session id,
  Do-Not-Track honored): `src/lib/analytics.js` beacon → `POST /api/hit` (always 204) logs
  view / scroll-depth 25-100 / wa taps / form submits / visible-time, with edge geo
  (request.cf country+city), referrer host, utm_*, fbclid, device, lang. **الزوار tab**
  (`/office/api/stats?days=7|30|90`): KPI cards + daily/sources/countries/scroll-funnel/
  lang/device bars + "Meta leads" counter. Live-verified (geo captured).
- **Meta attribution (owner-critical)**: the site captures `utm_*`+`fbclid` per visit
  (sessionStorage); the booking POST attaches them; `functions/api/book.js` auto-sets
  `lead_source` in the owner's vocabulary (fbclid/utm→`إعلان ممول (Meta)`, referrer→
  انستغرام/فيسبوك/واتساب), stores raw attribution in `extra.attribution`, and the email
  gained a `Source:` line with the campaign. **ميتا CAPI tab**: qualifying bookings
  (مؤكد/عربون/مكتمل) with intl phones + "من ميتا؟" badge + CSV in the workbook's exact
  Meta Events-Manager format (order_id…data_processing_options).
- **Privacy & نگישות**: `public/privacy.html` (trilingual, ⚠ draft template — owner
  review; linked from footer ×3 langs) + `A11yWidget.jsx` floating button: text size,
  high contrast (`html.a11y-contrast` var overrides), stop-motion (localStorage flag read
  by `capability.prefersReducedMotion()`, applied via reload), statement link.
- **Dynamic filters**: status chips are 3-state (tap: include → exclude(✕ red) → off,
  multi-select; server takes `status=`/`xstatus=` CSV) + "إخفاء الماضية" (`nopast=1`,
  keeps undated rows).
- **Verified**: local API round-trips (beacon 204×5, stats aggregates, Meta-attributed
  booking → lead_source auto + attribution JSON, exclude/multi filters) + headless
  click-through (chips cycle classes on→ex→off, visitors 6 KPIs, CAPI table+CSV btn,
  a11y panel opens, privacy links ×2, zero console errors) + live smoke (beacon wrote
  event with IL geo). NOTE: `/privacy.html` 308-redirects to `/privacy` (Pages pretty
  URLs) — fine.
### 2026-07-03 — Step 4.4 ✅ (workbook-faithful CAPI + venue list + privacy rewrite + IG pill)
- **CAPI = workbook rule** (owner correction): the tab now lists ONLY bookings whose
  مصدر العميل = `إعلان ممول (Meta)` (or fbclid-attributed) AND status مؤكد/عربون/مكتمل —
  set the source on a booking and it joins CAPI automatically. `lead_source` in the
  drawer is now a proper **select** of the imported vocabulary (manual choice is the
  primary flow; website auto-attribution just pre-fills it).
- **Venue reuse list**: `meta.venues` = DISTINCT used venues → القاعة/المكان datalist,
  like the workbook's hall list. (Workbook functionality coverage otherwise: status/
  payment/interest pick-lists, callback list, date search, city list with add-by-typing,
  KPIs, finance auto-totals — all present.)
- **Privacy rewritten** to be CAPI-compatible + future-proof: standard wording — use for
  service/operations/marketing improvement; no selling; limited sharing with service
  providers and ad/measurement platforms (Meta) for conversion measurement & campaign
  optimization; rights + policy-may-update clause. (Beacon still honors DNT in code —
  doing more than promised.) ⚠ Template, not legal advice; owner may want counsel review.
- **Footer Instagram**: gold pill + inline IG glyph (`.site-footer__ig`/`__igicon`).
- **Post-login fix (owner report)**: the edit drawer sat stuck mid-screen — the
  ASSET-ANALYSIS §5.1 RTL bug again (logical `inset-inline-end` + physical
  `translateX`; the RTL override pushed the drawer INTO view). Drawer + toast now use
  physical `left` + `visibility` gating. Selects also surface stored values missing
  from the options list instead of blanking them (a save could have wiped the field).
  Verified headless (`_voffice.mjs`: hidden on load → opens at left edge → closes via
  إغلاق/Escape, zero console errors; shots `docs/styleframes/voffice-{closed,open}.png`),
  playwright uninstalled after per the recipe, redeployed.

### 2026-07-03 — Step 5 ✅ LAUNCHED 🎉
- Production Pages project **sarab-website** (direct upload via wrangler; secret + D1
  bound; `og:image` absolute). Access app "SARAB Office" `7a7535fe…` covers
  apex/www/pages.dev `/office` (aud in `wrangler.toml`).
- Owner attached **sarabaibooth.com + www** via the Pages custom-domain flow.
  **DNS verified vs baseline: 0 removed/changed** — all 10 original production records
  byte-identical; total additions across the whole session: 5 email records (approved
  wizard) + 2 CNAMEs (apex/www → sarab-website.pages.dev). Snapshots in `ops/dns-snapshots/`.
- Live probes: apex 200, www 200, `/api/book` ok, `/office` → Access 302,
  `edit.sarabaibooth.com` alive/untouched. Bookings table = exactly the 56 real rows.
- Code on GitHub (private): https://github.com/sarab48/sarab-website (deploys stay via
  `wrangler pages deploy dist`; the repo is versioned backup).
- Throwaway `sarab-preview` project + its Access app deleted.
- Open (non-blocking): owner copy sign-offs — form error string, WhatsApp reply
  templates (deferred by owner), privacy page wording.

### 2026-07-03 — post-launch polish
- **Arabic type rule (permanent lesson):** letter-spacing breaks cursive joining —
  "التقط" collapsed on mobile AR. Zeroed tracking for AR/HE on `.step__t` +
  `.promise__lead`; audit any future display text the same way. Verified live.
- **Analytics semantics fixed:** "Meta leads" now windows on
  `COALESCE(booked_at,event_date,created_at)` — the 33 were REAL imported Meta-sourced
  bookings mis-windowed by import-date, not bad data (beacon events were never wrong).
- **Returning visitors:** persistent first-party pseudonymous id (`localStorage sarab-vid`
  → `events.visitor`); KPI "زوار عائدون" counts ids with 2+ sessions. Identifies no one;
  covered by the privacy wording (usage data/statistics). DNT still honored.
- **a11y button:** smaller + translucent at rest (opacity .55 → 1 on hover/open) so it
  no longer covers the scroll cue.

### 2026-07-21 — office dash: paid-based net, clash colors, totals, التحليلات tab
- **Net income = money actually received** (owner rule): per-event `net_profit = paid −
  total_expenses` (was price-based) in finance API + `ensureEventFinance` seeding; the
  المالية KPI row now shows إيرادات متوقعة (prices) vs محصّل فعلياً (Σ event paid +
  advances in hand) and صافي الدخل computed from the latter.
- **Date-clash severity**: bookings API returns `confirmed_clash_dates` beside
  `conflict_dates`; the grid flags a clash date red only when a مؤكد/مكتمل booking sits
  on it (real double-booking danger), amber (`.dateflag--soft`) when only unconfirmed
  requests compete.
- **Totals rows**: `<tfoot>` المجموع on all three finance tables (advances / event P&L /
  general expenses).
- **New التحليلات tab** backed by `/office/api/insights`: KPIs (clients, actual bookings,
  conversion %, avg price, top city by clients/bookings/revenue), city + occasion tables,
  bars for months, lead sources, weekdays, venues. "Actual booking" = مؤكد/عربون/مكتمل.
- **Data migration**: `UPDATE event_finances SET net_profit = COALESCE(paid,0) −
  COALESCE(total_expenses,0)` — applied locally; remote pending owner run (permission
  gate). Full remote backup first: `ops/db-backups/2026-07-21-pre-netprofit-recompute/`
  (per-table JSON dumps — the D1 export endpoint was erroring CF-side, 10001).
- Verified: headless (red/amber flags per status mix, finance net 1,280 = 1,500+500−720,
  3 tfoots, insights renders, zero console errors) + live probes (apex/www 200, office
  Access-walled, `edit.` Worker alive, DNS read-back: all prod records present,
  EMAIL_API_TOKEN intact).

### 2026-07-22 — Meta campaign sources: per-campaign CAPI tracking
- **Why**: a second Meta ad campaign is launching; the owner needs to see which campaign
  each booking came from while everything still feeds the same CAPI sheet.
- **Owner-managed campaign list**: new `options` kind `meta_campaign` (no schema change).
  Managed from the ميتا CAPI tab (add / delete, confirm-guarded); campaign names appear
  in the «مصدر العميل» dropdown automatically (merged after «إعلان ممول (Meta)» by
  `/office/api/meta`). New endpoint `functions/office/api/options.js` (POST/DELETE,
  kind-allowlisted; 409 on any name that already exists as a lead_source or campaign —
  a collision would silently re-label old bookings as Meta conversions).
- **CAPI counts every campaign**: `fromMeta` now matches the base source OR any listed
  campaign (fbclid auto-attribution fallback unchanged), so all campaigns flow into the
  confirmed/advance tables and the single Events-Manager CSV — one offline-events sheet
  for all campaigns, exactly as Meta expects (Meta attributes offline conversions to the
  right campaign by user matching; the per-campaign split here is for the owner's eyes).
- **Per-campaign funnel table** in the CAPI tab: عملاء (all statuses) / مؤكد+مكتمل /
  confirmed value / عرابين / conversion % per campaign; deleting a campaign keeps the
  bookings' lead_source text but removes them from CAPI (stated in the confirm).
  التحليلات lead-source bars split per campaign automatically (groups by lead_source).
- Verified headless (`_vcampaign.mjs`): API validation (400 bad kind/empty, 409 clash),
  UI add → dropdown + table row, booking on campaign → CAPI KPI +1 + row funnel
  (1 lead / 1 conf / 2,600 ₪ / 100%), duplicate rejected, delete → out of CAPI, zero
  console errors. Local-only test data; no remote D1 writes.

### 2026-07-22 — auto-city pricing: unknown city on a booking joins the price list
- **Owner rule**: saving a booking (create or edit) whose city isn't priced yet, with a
  price on the booking, adds that city to أسعار المدن at that price — reusing a tier
  that already carries the exact price, else creating one named `فئة {price} ₪`
  (renameable in the pricing tab). Next client from the city gets the اعتماد السعر
  suggestion automatically. `ensureCityPrice` in `functions/office/api/bookings.js`,
  called from POST + PATCH; response carries `city_added` and the drawer toast says so.
- Normalized-name dedup (same `normalizeCity` as the intel match) so «الناصرة»/«ناصرة»
  never become two cities; no price → no add; UNIQUE race swallowed.
- Verified headless (`_vcity.mjs`): add at new price 3100 → new tier; normalized
  duplicate + different price skipped (no stray tier); PATCH city at existing tier price
  1800 → joined that tier (no new tier); no-price city not added; drawer intel then
  offers اعتماد السعر 3,100 for the next client; `_vcampaign.mjs` re-run green; zero
  console errors. Local-only test data, cleaned up.

### 2026-07-23 — WhatsApp Cloud API ingestion: every message lands in D1 automatically
- **Goal (owner)**: stop losing WhatsApp leads from Meta click-to-WhatsApp campaigns —
  every message auto-recorded, new numbers auto-become استفسار bookings, no manual copying.
- **Path chosen**: WhatsApp **coexistence** (Meta, GA since 2025) — the number stays on
  the owner's phone app exactly as today; the Cloud API additionally delivers every
  message to our webhook. Coexistence onboarding runs through a provider's Embedded
  Signup (Meta-direct requires Tech Provider verification + app review — weeks); the
  webhook is provider-agnostic so any Meta-format forwarder works (360dialog, Dualhook,
  or Meta-direct later). Sync on onboarding: up to 6 months of 1:1 chat history
  (media >14 days and groups excluded) via `history` webhooks + contact names via
  `smb_app_state_sync`.
- **`functions/api/wa-webhook.js`**: GET = Meta hub.challenge handshake; POST auth =
  `?token=` (secret `WA_WEBHOOK_TOKEN`, generated, also at
  `~/.secrets/sarab-wa-webhook-token`) OR X-Hub-Signature-256 HMAC (`WA_APP_SECRET`,
  optional, for Meta-direct). Handles `messages` (live, incl. CTWA `referral` with
  ctwa_clid/ad id/headline), `smb_message_echoes` (owner's phone replies),
  `history` (back-sync), `smb_app_state_sync` (address-book names); anything
  unrecognized is kept verbatim as a `log` row — nothing dropped, always 200 once
  authorized (Meta disables failing webhooks). Dedupe by `wamid` UNIQUE.
- **Auto-lead rule**: live inbound from unknown number → new استفسار booking
  (source `whatsapp`, lead_source «إعلان ممول (Meta)» when the message carries an ad
  referral else «واتساب», profile name, local 05x phone, first message in notes,
  referral JSON in extra.wa). Known number → message linked to its booking; empty
  lead_source gets filled when a referral proves Meta. **History never auto-creates
  bookings** (old chats include non-leads) — the واتساب tab has أضف كاستفسار per contact.
- **Schema** (`db/migrations/2026-07-23-whatsapp.sql`, additive only): `wa_messages`
  (wamid UNIQUE, ts, direction in/out/log, origin live/history, phone, name, type,
  body, referral JSON, booking_id, raw JSON) + `wa_contacts` (phone PK, name).
- **Office واتساب tab** (`/office/api/whatsapp`): KPIs (contacts / messages / from-ads /
  7-day inbound / auto-created leads), contact table (name, wa.me link, count, last
  message, إعلان ميتا chip with ad headline in the title, first inbound snippet,
  booking chip or أضف كاستفسار), click a name → full conversation view (أرشيف mark on
  history rows). POST `to-booking` dedupes against existing bookings by last-9-digits
  phone match before creating.
- Verified headless (`_vwa.mjs`, port 8792): handshake echo, bad-token 403, unauthed
  POST 403, live CTWA message → booking with Meta source + notes, wamid retry fully
  deduped, second message no duplicate booking, echo stored `out`, history stored
  without bookings, state_sync names history contacts, unknown field raw-logged,
  office summary + UI KPIs/chips/conversation, history contact → booking via button,
  zero console errors. Local-only test data, bookings cleaned.
- **Deploy note**: remote migration + `wrangler pages secret put WA_WEBHOOK_TOKEN` (and
  re-put EMAIL_API_TOKEN — the known redeploy gotcha) + `pages deploy` were
  classifier-blocked in the autonomous session — run with the owner present.
  Meta-side onboarding checklist lives in the session handoff (provider signup →
  coexistence QR scan from the phone app → opt IN to chat-history share → webhook URL
  `https://sarabaibooth.com/api/wa-webhook?token=<value of ~/.secrets/sarab-wa-webhook-token>`).

### 2026-07-23 (later) — WhatsApp LIVE via Dualhook; real history-sync shapes fixed
- Owner connected the business number through **Dualhook** (coexistence QR onboarding,
  chat history shared). Deploys + remote migration + secret puts ran owner-approved;
  fresh pre-connect backup at `ops/db-backups/2026-07-23-pre-whatsapp/` (9 tables,
  85 bookings verified before/after — untouched).
- **Meta's history sync uses 3 shapes in practice**, two undocumented in our first cut:
  sent messages arrive as `value.message_echoes` and received ones as `value.messages`,
  both under `field:"history"` (only some chunks use the documented
  `history[].threads[]`). Handler rewritten shape-driven (field only decides
  origin/lead-eligibility); 137 raw-logged payloads from onboarding parsed and
  backfilled (105 out + 32 in), log emptied — the raw-log safety net did its job,
  zero messages lost. Regression tests for all shapes in `_vwa.mjs`.
- First real live message minutes after connect: existing client (SARAB-082,
  دفع العربون) — linked to her booking, no duplicate, lead_source untouched. Confirms
  the no-overwrite guarantee on production data.

### 2026-07-23 (3rd) — ad→campaign mapping · تاريخ الإضافة/تاريخ الحجز split · inline conversations
- **Ad mapping**: CTWA referrals carry ad id + headline, never the campaign name. New
  واتساب-tab box «ربط الإعلانات بالحملات»: distinct ads seen (headline, contact count)
  with a campaign select (sources from meta_campaign options; empty = unmap). Stored as
  options kind `wa_ad_map` value `adId|campaign`; webhook + to-booking resolve it via
  `campaignForAd` so future leads from a mapped ad get lead_source = campaign directly;
  mapping retro-tags that ad's WhatsApp bookings still on generic «إعلان ممول (Meta)»
  (owner-set sources untouched). Unknown campaign → 400.
- **Date semantics** (owner request): new `added_at` = first contact, on every creation
  path (site form, office add, webhook lead, واتساب to-booking uses first message date);
  `booked_at` = real booking date, auto-stamped `COALESCE(booked_at, date('now'))` when
  status turns مؤكد/دفع العربون/مكتمل (PATCH + office POST; explicit value always wins).
  Migration `2026-07-23-added-at.sql`: backfill added_at from old booked_at
  (owner had used it as "added") else created_at date, then NULL booked_at on non-booked
  rows. Remote run verified: 87/87 added_at, 14 booked kept, 0 wrong. Backup
  `ops/db-backups/2026-07-23-pre-added-at/`. Drawer: added_at field + relabeled booked_at.
- **Inline conversations**: clicking a contact opens the thread in an accordion row
  directly under it (WhatsApp-style bubbles: customer start-aligned panel, owner
  gold-tinted end-aligned, timestamps + أرشيف mark, newest scrolled into view, ✕ to
  close, click name again toggles). No more jump-to-bottom.
- `_vwa.mjs` green across all: added/booked semantics, booked-stamp on confirm,
  map-ad 400/retag/auto-tag-next-lead, inline thread open/close, zero console errors.

### 2026-07-23 (4th) — status reactions no longer become استفسارات
- Owner spotted a lead from a number that "never texted": Meta error 131060
  (`type:"unsupported"` — a WhatsApp Status reaction or an instantly-deleted message)
  arrives as a live inbound message. Now stored in wa_messages but skips auto-lead;
  a later real message still creates the استفسار. Regression in `_vwa.mjs`. The one
  such booking already created (#90) was left for the owner to keep or delete.

### 2026-07-23 (5th) — clean notes + edit bookings straight from the واتساب tab
- **Notes**: WhatsApp lead creation (webhook auto + أضف كاستفسار) no longer pre-fills
  ملاحظات with the first message (owner request) — the conversation is always in the
  tab itself. Production cleanup: exact-match auto-copied notes cleared (1 row, #95);
  owner-written notes untouched by design (exact-match rule).
- **Editing from the tab**: new `openDrawerById` (GETs the booking when it isn't in
  the loaded grid rows and joins it to state.rows); booking chips in واتساب are now
  edit links (✎), and أضف كاستفسار opens the drawer immediately after creating, so
  labeling (الحالة/الاهتمام/المصدر…) happens in place. Drawer save/delete re-renders
  the واتساب tab when it's the active one. `_vwa.mjs`: notes-empty assertion,
  drawer-auto-open + chip-edit UI checks — all green.

### 2026-07-23 (6th) — واتساب contacts now recognize manually-added clients
- Owner found history-only contacts showing أضف كاستفسار despite having bookings
  (added manually pre-automation; e.g. 0526439666 → SARAB-081 مؤكد). Scan found 66
  such contacts. Contact summary now COALESCEs the explicit link with a phone match
  (normalized bookings.phone LIKE %last-9-digits, latest booking wins), so any typing
  style matches and the case can't recur; production wa_messages backfilled
  (152 rows → 70 linked contacts, 0 matching-unlinked left). Bookings table untouched.

### 2026-07-26 — طاقم المناسبة: who works the event and how many
- **Owner request**: every booking now records the worker(s) going to the event and the
  number of workers. Two additive columns on `bookings` — `staff` (اسم العامل / أسماء
  العمال, free text) and `staff_count` (عدد العمال, whole number) — migration
  `db/migrations/2026-07-26-staff.sql`. Both writable through the office booking API
  (POST + PATCH); `staff_count` is coerced to a non-negative integer (`3.4` → `3`,
  empty → NULL), so a stray keystroke can't store a decimal head-count.
- **Drawer**: the two fields sit side by side under المنطقة. عدد العمال follows the names
  written in الطاقم — one per separator (`، , ; / +`) — until it is typed by hand, after
  which the manual number wins for the rest of that drawer session (same idiom as
  المتبقي following السعر − العربون). The names already used come back as a datalist:
  `meta.staff` splits stored strings apart so each worker is offered individually
  («ندى / رامي» → ندى, رامي), deduped case-insensitively.
- **Grid**: new الطاقم column at the end — worker name plus `×n` when the count is more
  than one, or `n عمال` when only a count was recorded. Deliberately last so the phone
  layout's `nth-child` rules (name+date / city+status) are untouched; the column is
  hidden ≤720px and the drawer carries it there. CSV export includes both fields.
- **Remote migration** run with a fresh backup first (`ops/db-backups/2026-07-26-pre-staff/`):
  124/124 rows present afterwards, **0 pre-existing values changed**, both columns NULL
  everywhere (nothing invented). Pages secrets verified intact after the deploy.
- Tests: new `_vstaff.mjs` (API round-trip, integer coercion, datalist splitting, grid
  column, drawer auto-count + manual override, phone layout unchanged) — green; whole
  existing suite re-run green (`_voffice`, `_venhance`, `_vcity`, `_vcampaign`, `_vwa`).
- Gotcha for future sessions: `_vwa.mjs` deliberately leaves its `wa_messages` rows in the
  local DB, and the webhook dedupes on `wamid` — so a **second run crashes** at the
  added_at assertion (no lead created). Clear the local wa tables before re-running:
  `wrangler d1 execute sarab-bookings --local --command "DELETE FROM wa_messages; DELETE FROM wa_contacts; DELETE FROM bookings WHERE source='whatsapp'"`.

### 2026-07-28 — completed events could silently miss the finance list (fixed + backfilled)

The owner spotted it on a real client: **רודינה חלאילה** (سخنين, 28/07/2026, 850 ₪ paid in
full) was marked **مكتمل** but never appeared in **الأرباح والمصاريف**, so it was missing from
the profit calculation.

- **Cause**: `ensureEventFinance` seeds the P&L row keyed on `booking_no` and bailed out on
  `!row.booking_no`. Leads that arrive on their own — website form and واتساب — are created
  **without** a number (numbering is for real bookings). Confirming such a lead never gave it
  one, so the moment it turned مكتمل the seed silently did nothing. 56 of the 140 bookings
  (3 website + 53 WhatsApp) were numberless; 8 of them had already become real bookings.
- **Fix**: new `ensureBookingNo` in `functions/office/api/bookings.js` — a booking reaching
  مؤكد / دفع العربون / مكتمل without a number gets the next `SARAB-NNN` (same counter as the
  office "+ حجز جديد"; existing numbers never change; retries the UNIQUE clash two concurrent
  saves could cause). The PATCH handler runs it **before** `ensureEventFinance`. The other 7
  numberless real bookings pick their number up on their next save — no migration needed.
- **Safety net**: `/office/api/finance` now returns `missing` — مكتمل bookings with no P&L row
  — and the المالية tab shows them in a red banner above the table with an **«أضف للمالية»**
  button per row. The button POSTs `{ from_booking: id }`, which the API serves through the
  *same* two helpers as the automatic path, so a manual catch-up and an automatic seed can
  never disagree. Zero rows in `missing` = nothing to see, banner hidden.
- **Backfill** (`ops/db-backups/2026-07-28-pre-finance-backfill/` taken first): guarded,
  insert-only SQL gave booking 112 the number `SARAB-088` and seeded its finance row
  (price 850, paid 850, expenses 0, net 850 — costs for the owner to fill in). Diffed against
  the backup: bookings 140 → 140 with **exactly one** field changed (`#112.booking_no`
  null → SARAB-088), event_finances 10 → 11 with **one** row added, nothing deleted, nothing
  else touched. All 11 مكتمل bookings now have a P&L row.
- Tests: new `_vfinance.mjs` (port 8793) — numberless lead → مكتمل → numbered + seeded,
  idempotent re-save, owner's hand-entered costs survive it, gap reported in `missing`, the
  button closes it, non-completed bookings stay out (advances only), UI + no console errors.
  Green, plus `_venhance`, `_voffice`, `_vdeposit`, `_vstaff`, `_vcity`, `_vcampaign` re-run
  green. Pages secrets verified intact after the deploy.

### 2026-07-29 — confirmed bookings go straight into the owner's Google Calendar

Owner request: confirming a booking should put it in Google Calendar automatically, with a
reminder. Built end to end; **inert until the owner completes the Google-side setup** in the
new `docs/06-GOOGLE-CALENDAR.md` (service-account JSON + Calendar ID → three Pages secrets).

- **Auth = service account, not OAuth.** The owner shares one calendar with a service
  account address; `shared/gcal.js` signs its own RS256 JWT with Web Crypto and trades it
  for an access token (cached per isolate). No consent screen, no refresh token, nothing
  that expires or needs re-login — the failure mode OAuth would have brought (7-day test
  tokens, "unverified app" screens, silent revocation) simply doesn't exist here.
- **Reminders are deliberately `useDefault: true`.** Google: *"Reminders are private
  information, specific to an authenticated user."* Overrides written by the service account
  would belong to the service account and the owner's phone would never ring. The reminders
  that fire are the calendar's own default notifications, which the owner sets (and retunes)
  in Google Calendar — better for them, no deploy involved. Documented in the module header
  so nobody "fixes" it back to overrides.
- **Lifecycle**: create on مؤكد/دفع العربون/مكتمل with a date; PATCH the same event on every
  later edit (never a duplicate; PATCH not PUT, so hand-added guests/attachments survive);
  delete on ملغي, on a cleared date, and on booking DELETE. A confirmed booking whose date
  already passed is never newly created. An event deleted by hand in Google is detected
  (404) and recreated on the next save. Whether a booking belongs on the calendar is decided
  in exactly one place — `BOOKED_STATUSES` — passed in as `onCalendar`.
- **Nothing can cost a booking.** Every entry point returns `{ok, action, error}` and never
  throws; unconfigured → an immediate no-op with zero latency. Save responses carry
  `calendar`, and the drawer toast says «أُضيف لتقويم Google 🗓» or, in red, «تم الحفظ ✓ —
  لكنه لم يصل للتقويم». Verified under a simulated Google outage: booking saved in full.
- **Dashboard**: 🗓 تقويم Google button in الحجوزات → a panel with the connection state,
  the linked count, what is out of step, and **مزامنة الآن** (`/office/api/calendar`
  GET status · POST catch-up, idempotent, capped at 200 per press). Drawer footer gains a
  «🗓 في التقويم» link on any synced booking.
- **Migration** `db/migrations/2026-07-29-gcal.sql` — three additive nullable columns
  (`gcal_event_id`, `gcal_link`, `gcal_synced_at`). Nothing existing read, changed or dropped.
- **Tests** `_vcal.mjs` (port 8797, self-contained — starts its own dev server and a stub
  Google that verifies our JWT with the real public key): 19 checks green twice in a row —
  connect, create, event shape (times/all-day/colour/description/reminders), update-not-
  duplicate, remove on cancel, re-add, past-skipped, save-survives-outage, gap reported,
  backfill, idempotent re-press, delete-with-booking, panel UI, zero console errors. Whole
  existing suite re-run green (`_voffice`, `_vdeposit`, `_vcity`, `_vcampaign`, `_vstaff`,
  `_vfinance`, `_venhance`, `_vwa`, `_vintel`).
- Gotchas for future sessions: (a) in `wrangler pages dev`, **`--env-file` is parsed but
  never reaches the Worker's `env`** — only `--binding KEY=VALUE` does; (b) `_vfinance.mjs`
  has the same leftover-rows trap as `_vwa.mjs` — its `رودينا اختبار` / `حجز قادم اختبار`
  rows stay in the local DB and a later run picks the *old* one, failing the first assertion.
  Clear them first: `wrangler d1 execute sarab-bookings --local --command "DELETE FROM
  event_finances WHERE booking_no IN (SELECT booking_no FROM bookings WHERE name IN
  ('رودينا اختبار','حجز قادم اختبار') AND booking_no IS NOT NULL); DELETE FROM bookings
  WHERE name IN ('رودينا اختبار','حجز قادم اختبار');"`

### 2026-07-29 (2nd) — التقويم tab: the month, built from the bookings themselves

Owner's call after weighing the options: build our own calendar view now, keep the Google
link on the shelf. No second source of truth was introduced — **every dated booking already
is a calendar entry**; the tab just draws them.

- **New التقويم tab**, second after الحجوزات. Month grid, Sunday-first (the document's
  `dir=rtl` puts أحد in the rightmost column on its own — the grid is written in reading
  order and the direction does the mirroring). Each booking is a chip coloured by its
  الحالة from the same `STATUS_COLORS` the grid badges use, ملغي struck through; a day shows
  three and counts the rest behind a `+N` that opens it in place (CSS `nth-child(n+4)`, no
  re-render). Today is ringed gold, past days dimmed, and a date carrying 2+ live bookings
  gets the existing red/amber `dateflag` plus a bar on its start edge — the same
  double-booking warning the grid already gives, now visible a month at a time.
- **Two ways in, one drawer**: a chip or an agenda row opens `openDrawerById` (the same path
  the واتساب tab uses, so a booking outside the loaded rows still opens). Clicking the empty
  part of a day opens **a new booking already carrying that date** — `openDrawer(id,
  presetDate)`, which also means the availability/price intel strip is populated on open.
- **Agenda under the grid**: the same month as a time-ordered list (date → time, name,
  city/venue/occasion, طاقم, status). On a phone the grid's chips collapse to coloured bars
  (7 columns can't hold Arabic names at 390px) and the agenda becomes the real interface —
  one render, density handled entirely in CSS.
- **اليوم / غداً strip** above the grid, fetched independently of the displayed month so it
  still shows on the 31st. This is as close to a reminder as anything gets without
  notification infrastructure — deliberately, and it is not a substitute for one.
- **Local dates, not UTC**: `localISO()` derives today from the browser's own offset. With
  `toISOString()` the اليوم ring lands on the wrong square between midnight and 03:00
  Asia/Jerusalem.
- **Month data** comes from the existing `?month=` filter — no new endpoint, no new table,
  no migration. `state.calRows` is kept separate from `state.rows` so the الحجوزات grid's
  filters are never disturbed.
- **Google Calendar is now hidden unless configured**: `/office/api/meta` returns
  `google_calendar` (`calendarConfigured(env)`) and the dashboard shows the 🗓 button only
  when it's true. The code and the three `gcal_*` columns stay in place, completely inert,
  ready if the owner comes back to it — nothing to undo.
- Tests: new `_vmonth.mjs` (port 8791) — 18 checks: opens on the current month, 7 columns,
  correct weekday padding, today ringed on the right square, chip content, hard-clash flag,
  agenda order, «المؤكدة فقط» filter, chip→drawer, empty-day→prefilled new booking, month
  navigation + اليوم, phone bars/agenda/no-overflow, Google button hidden, zero console
  errors. Whole suite re-run green (`_voffice`, `_vdeposit`, `_vcity`, `_vcampaign`,
  `_vstaff`, `_vfinance`, `_venhance`, `_vwa`, `_vintel`, `_vcal`).
- RTL gotcha worth remembering: `‹` and `›` are `Bidi_Mirrored`, so in an RTL context the
  browser flips them and both month arrows end up pointing the same way. The nav uses
  `▶`/`◀` (geometric shapes, never mirrored), with ▶ = back because time runs
  right-to-left here.

### 2026-07-29 (3rd) — التقويم opens on real bookings · one clearer status palette

Owner feedback after using the tab: it should default to confirmed bookings rather than
everything, and on a phone the colours were indistinct and the calendar showed no names.

- **Default is now real bookings only** (`state.calRealOnly` starts `true`): the calendar
  answers "what am I actually committed to?", so استفسارات and عروض السعر stay out until the
  المؤكدة فقط tick is cleared. The double-booking flag still comes from the server's
  `conflict_dates` (all statuses), so **a hidden استفسار still raises the warning** — the
  owner sees the danger and can untick to see what's causing it. The header says
  «N معروضة من M مناسبة» whenever the filter is holding something back; a bare count beside
  a thinner grid would have read as "that's all there is".
- **Names on the phone.** The chips were `font-size:0` colour bars — a 7-column month at
  390px gives each cell ~50px, where a full name truncates to nothing. Each chip now carries
  two labels and CSS picks one: `.cvfull` (time + full name) on a desktop column,
  `.cvshort` (first name alone) on a phone. Cell height 4rem, chip 0.6rem, and the
  surrounding chrome (dow row, day numbers, agenda padding) gives up a little size to fund it.
- **One status palette for the whole dashboard**, now `[fill, text, pure hue]`. The old ~16%
  fills with the hue itself as the text were tuned for a wide desktop table cell; at badge
  size on a dark phone card all six read as the same brown. Fills roughly doubled, text
  lifted to a near-white tint, and — doing most of the work — `badge()` gained a 1px outline
  in the pure hue. Calendar chips and agenda rows use the third value as a solid bar on their
  start edge, so the status survives even when the name beside it is truncated away.
  `STATUS_COLORS` is the single source; `calColor()` is the accessor with the fallback.
- Tests: `_vmonth.mjs` now 20 checks (added `defaultRealOnly`, `countAdmitsHiding`,
  `filterReveals`, `phoneNameVisible` — asserting `.cvshort` is the visible label, `.cvfull`
  is not, and the chip is tall enough to hold text). Full suite re-run green. Deployed
  `8d132bcb`; secrets intact, apex 200, /office still 302 to Access, prod 154 bookings.

### 2026-08-01 — التحليلات: confirmed-bookings totals with year/month filtering

Owner request: "the total number of confirmed bookings (done and future), filterable to
years and months, so I know what we have and how we are doing."

- **`/office/api/insights` takes `?year=YYYY` / `?month=YYYY-MM`** (month wins; both
  regex-validated before being inlined as an `event_date` prefix). Every aggregate in the
  tab — KPIs, cities, occasions, sources, weekdays, venues — is scoped to the period, so
  a year/month click turns the whole tab into "how did we do then". Two lists deliberately
  ignore the scope so the filter bar never collapses: `years` (always all years) and
  `months` (always the whole selected year).
- **New `booked` summary** — the headline numbers: total confirmed (مؤكد/عربون/مكتمل),
  split **قادمة / أُقيمت by event date** (not status — a مؤكد whose date passed counts as
  held), plus revenue, upcoming revenue, and **المتبقي للتحصيل** (Σremaining on upcoming
  confirmed — money still to collect, the most actionable number on the page).
- **Tab UI**: period chips (year row + month row once a year is chosen, counts in the
  labels, Levantine month names reused from `AR_MONTHS`), a السنوات comparison table and
  an أشهر drill-down table — rows click to filter, clicking the active row clears that
  level. Section headers carry the active scope so a filtered view can't be misread as
  the all-time one. The all-months bar chart only shows unfiltered (the أشهر table
  replaces it when a year is chosen).
- Live-data check (read-only) while building: 183 rows, 47 confirmed (2026: 34 — 13 held,
  21 upcoming; 2027: 13), every confirmed row has event_date + price + city. Gaps noted
  for the owner: SARAB-090 missing نوع المناسبة; 28/47 confirmed missing تاريخ الحجز
  (legacy import — self-heals on save); 15/167 non-cancelled missing مصدر العميل.
- Test: `_vinsights.mjs` (port 8794) — 14 checks: KPI arithmetic per scope (seeds in 2003
  and 2031, years no real data touches), chip/table filtering both directions, overview
  rescoping, phone no-overflow. Screenshots `docs/styleframes/vinsights-*.png`.

### 2026-08-01 (2nd) — العربون is not confirmed · booked_at backfilled · the call list

Owner rulings on the morning's release: **دفع العربون must not count as confirmed**
("they are not yet"), backfill the missing booking dates, and build the suggested
features. The CAPI tab already lived by that rule ("خارج العدّ المؤكد") — the التحليلات
tab and the header KPI were the two places still merging them.

- **Confirmed = مؤكد / مكتمل everywhere in analytics.** `/office/api/insights` now
  aggregates on that pair; دفع العربون gets its own strip (count / upcoming / full value
  if confirmed / deposits in hand), its own column in the السنوات and أشهر tables, and
  its own header tile («عربون مدفوع — بانتظار التأكيد» — meta.js `deposit_upcoming`,
  split out of `upcoming`). Operational logic is untouched **by design**: bookings.js
  `BOOKED_STATUSES` still numbers, stamps and calendar-syncs all three statuses.
  Label honesty pass: calendar toggle renamed «الحجوزات الفعلية فقط» (it always included
  عربون), finance advances note no longer calls its rows مؤكدة.
- **booked_at backfill (remote, owner-approved).** The 28 booked rows missing تاريخ الحجز
  → `COALESCE(added_at, created_at)`. Backup
  `ops/db-backups/2026-08-01-pre-bookedat-backfill/`; diff-verified 177/177 rows, exactly
  28 changed, only booked_at, none deleted. Caveat recorded: the 17 oldest are workbook
  imports whose true signing date was never recorded — they carry the import day
  (2026-07-03), so the demand chart shows a July-2026 lump.
- **New in التحليلات**: 💰 للتحصيل (upcoming events still owing money, confirmed + عربون
  with the status shown, soonest first, rows open the drawer — the actionable version of
  the outstanding KPI); 🧩 بيانات ناقصة (records missing occasion/source/phone/booking
  date, always global, rows open the drawer to be completed); 📈 حجوزات جديدة بالشهر
  (bookings *signed* per month via booked_at — sales pace, not event load; scoped by
  booked_at prefix when a period is chosen); CSV ⬇ exporting every table with the active
  scope in the filename.
- Tests: `_vinsights.mjs` now 21 checks (deposit strip arithmetic, split columns, header
  tile, call-list totals incl. drawer click-through, gaps flags, demand chart, CSV
  filename); `_vmonth.mjs` re-run green after the toggle rename.

### 2026-08-11 — سجل المدفوعات: a payments ledger + سجّل دفعة (receipts groundwork)

Owner approved building the enhanced payment recording now, ahead of the Invoice4U
receipt automation (research report 2026-08-10). Owner's answers that reshape that plan:
SARAB is registered as **עסק זעיר** (already configured in Invoice4U, two receipts made
manually), and the document is **קבלה only** — receipt per payment, no tax invoice, no
VAT, and therefore **no allocation numbers at all**. The automation's hardest part fell
away; what it still needs is exactly this ledger.

- **New `payments` table** (migration `2026-08-11-payments.sql`, purely additive): one
  row per payment — booking_id, amount, kind (عربون/دفعة), method, paid_on, note,
  source — plus dormant `doc_*` columns (type/number/PDF/status/error/api_identifier/
  issued_at) so issued receipts can attach without another migration. `payment_method`
  vocabulary seeded into options (نقداً، تحويل بنكي، Bit، بطاقة ائتمان، شيك، PayBox،
  أخرى) — D1 gotcha: compound SELECT terms are capped, so the seed is one guarded
  INSERT per value.
- **Backfill (remote, verified)**: every deposit became an عربون row dated by
  `booked_at` (approximate, and the rows say so in their note); a completed event that
  collected beyond its deposit would get a دفعة row for the difference (price −
  remaining − deposit — the finance tab's own «محصّل» rule; zero such rows existed).
  Result: 44 rows, Σ 32,950 ₪ — matches Σdeposit exactly, **0 per-booking mismatches,
  bookings and event_finances byte-identical to the backup**
  (`ops/db-backups/2026-08-11-pre-payments/`).
- **`/office/api/payments`** — GET per-booking / global (ledger + Σ by month/method +
  KPIs + المتأخرات), POST/PATCH/DELETE. The stored totals are synced by **exact deltas**,
  never rebuilt: a دفعة decrements `remaining`, an عربون also increments `deposit`, the
  booking's `event_finances` row follows (`paid += amount`, `net_profit` recomputed by
  finance.js's own rule), and a NULL `remaining` with a known price derives from
  price − Σledger. Delete/edit reverse precisely; a payment carrying a `doc_number`
  (future) refuses delete and amount/kind edits — a real tax document is undone with a
  credit note, not a row delete. Deleting a booking now deletes its payments too.
- **Drawer**: a المدفوعات panel under حالة الدفع — history (date · kind · method ·
  amount · note), Σ, per-row delete, and the سجّل دفعة form (amount, عربون/دفعة, method,
  date defaulting to today, note). Payments save on their own button, independent of the
  drawer's حفظ; the fresh العربون/المتبقي land back in the open form, the cached grid
  row, and the header KPIs. Once a booking has ledger rows, المتبقي auto-recalc follows
  price − Σالمدفوعات instead of price − العربون (and عربون edits stop recomputing it) —
  the ledger is the truer source. A hint appears when a payment lands on a booking still
  marked استفسار/عرض سعر.
- **المالية tab**: new «محصّل هذا الشهر» KPI tile; **⏰ المتأخرات** — events already held
  that still owe money, previously surfaced *nowhere* (advances and the التحليلات call
  list only look forward), rows open the drawer; **💳 سجل المدفوعات** (latest 120, rows
  open the drawer); المقبوضات بالشهر and طرق الدفع bars (`bars()` grew an optional
  formatter for ₪ values).
- Tests: `_vpayments.mjs` (port 8795) — 16 checks: the five delta rules, P&L seed+follow,
  NULL-remaining derivation, global ledger/متأخرات membership, drawer record/delete with
  in-place field refresh, finance sections, click-throughs, no console errors.
  Screenshots `docs/styleframes/vpayments-*.png` (desktop + phone).
- Deployed 94815d5c; probes: site 200, /office + API 302 behind Access as expected.
- **Receipts next step** (when the owner says go): Invoice4U worker endpoint issuing a
  קבלה per recorded payment (document type 2, `ApiIdentifier = sarab-pay-<id>`, Errors
  array checked despite HTTP 200), key in a Pages secret, doc columns + retry state
  already waiting in the ledger and the panel. Check in the Invoice4U account first:
  the plan's document quota, and the exact type of the two hand-made receipts.

### 2026-08-12 — إعادة تنظيم المالية والتحليلات + من دفع فعلياً (owner request)

The two money tabs had become long stacks of always-open tables ("a lot to scroll and
to search in" — the owner). Reorganized around the owner's stated priorities: per-year
expected vs. actually collected, per-month cash + net income + bookings, the payments
ledger, and filters everywhere. Nothing was removed — every table is still there, now
inside collapsible sections.

- **Collapsible sections** (`details.sec` + `sec()`/`wireSecs()` helpers): every long
  table in المالية and التحليلات lives in a `<details>` whose summary carries the
  bottom line (count + totals), so a closed section still answers the question.
  Open/closed is remembered per section in `localStorage` (`sec_<key>`). Alert boxes
  (المتأخرات, مكتملة غير مُدرجة) stay always-visible on purpose.
- **المالية: 📊 السنوات — مالياً** (new, `byYear` in finance.js): per event year —
  confirmed bookings (مؤكد/مكتمل), قادمة, expected ₪ (prices), **collected ₪**
  (price − remaining per booking, deposit when no price — the tab's own «محصّل» rule),
  **due ₪**, and دفع العربون apart (count · cash taken). tfoot totals.
- **المالية: 🗓 الأشهر — المقبوضات وصافي الدخل** (new, `byMonth` in finance.js): per
  month — events held (confirmed, by event month), **cash received** (the ledger, by
  paid_on), **expenses** (event expenses by event month + general by their date),
  **net = received − expenses**. Year chips scope the table (default: current year).
  Four grouped queries merged in JS — no schema change.
- **سجل المدفوعات filters** (server-side, they scale as the table grows): `q=` matches
  client / payer / note / booking_no / method_ref, plus `method=`, `kind=`,
  `month=YYYY-MM`. Only the `rows` list narrows; sums/KPIs/متأخرات stay whole. New
  `matched` (count + Σ of the whole match) → the UI totals the match and says
  «معروض N من M» when clipped (limit 200, was 120). Typing re-renders only the rows.
- **من دفع فعلياً** (migration `2026-08-12-payments-payer.sql`, **purely additive**):
  `payments.payer` (اسم الدافع — empty = the client themselves) + `payments.method_ref`
  (مرجع الدفع: bank account / transfer reference / check no. / last-4). Drawer form
  gained both fields — the مرجع placeholder follows the chosen طريقة الدفع (bank
  transfer → payer's account/ref number, check → its number…). Shown in the drawer
  history and the ledger (payer under the client, ref under the method). PATCH allows
  payer/ref edits even on doc-carrying payments (amounts stay locked). The future
  Invoice4U receipt will name the actual payer.
- **التحليلات**: السنوات/الأشهر tables gained **محصّل فعلياً** and **متبقٍ** columns
  (same rule, in insights.js) + CSV columns; sections became collapsible — the
  headline ones open (المؤكدة, العربون, السنوات, الأشهر, للتحصيل), the analytical ones
  closed with informative headers (نظرة عامة, المدن, المناسبات, رسوم بيانية, بيانات
  ناقصة). Filter chips + clickable year/month rows unchanged.
- **Remote migration verified**: backup `ops/db-backups/2026-08-12-pre-payer/`
  (payments 46, bookings 276, event_finances 17, general_expenses 5, options 47);
  after ALTER: 46/46 payments byte-identical on every pre-existing field, new columns
  all NULL, bookings count unchanged.
- Tests: `_vpayments.mjs` grew to 24 checks (payer/ref store + echo with no delta,
  the three ledger filters + matched, ref-hint follows method, payer chip in drawer +
  ledger, السنوات/الأشهر sections render, closed-by-default section, live search
  narrowing); `_vfinance.mjs` + `_vinsights.mjs` pass unchanged (their clickable rows
  deliberately live in open-by-default sections). Verified in-browser desktop + phone
  (no horizontal overflow, RTL correct).
- Deployed 03114bc4; probes: apex/www 200, /office + API 302 behind Access, both Pages
  secrets intact.

### 2026-08-12 (2nd) — الأشهر table refined to the owner's monthly rule

Owner feedback on the first cut: a month must show its **expected income** (the prices
of that month's events — August looked tiny because only recorded cash showed), the
**cash actually received during the month** (advance or full payment, whichever event
it belongs to), and **net = received − event expenses ONLY** — general expenses are out
of the monthly net for now (they keep their own section; may join later).

- finance.js `byMonth` gained `expected` (Σ price of confirmed/completed by event
  month — future months now appear as soon as they hold bookings) and `net` dropped
  `gen_expenses` from the subtraction (still returned per month, just not in net).
- الأشهر table columns now: month (with a «هذا الشهر» marker) · events · expected ·
  received-in-month · event expenses · net. Section head pins the CURRENT month
  (bm[0] can be a future month now), tfoot totals follow, and the footnote spells out
  every rule incl. "an unrecorded payment shows nothing here — held events still owed
  live in المتأخرات".
- Also from this exchange: **never write Arabic script in terminal answers** — the
  owner's terminal renders RTL backward (memory `no-arabic-in-terminal`).
- `_vpayments.mjs` all 24 checks pass; deployed b443d284, apex 200 + office 302.

### 2026-08-12 (3rd) — إكرامية payment kind + the split-transfer data fix

Owner asked for (a) a **tip** option in المدفوعات — tips received at events must be
recorded as cash in hand but never billed to the client, and (b) the right way to
record one 600 ₪ bank transfer that paid the advances of TWO bookings (SARAB-024
event 29.07 + SARAB-025 event 02.08, 300 ₪ each).

- New payment kind **إكرامية** (tip), third in `PAY_KINDS`. Server rule (payments.js):
  a tip's effective amount toward the booking is **zero** — POST/PATCH/DELETE never
  move deposit/remaining/event-P&L for it, kind flips دفعة↔إكرامية re-sync by exact
  delta, and the derived-remaining subquery (price − Σledger) excludes tips. Tips DO
  count in the ledger sums/byMonth/byMethod and in the monthly المقبوض (real cash in),
  plus their own `kpi.tips`. UI: tip rows wear 🎁, the drawer panel counts المجموع
  from real payments only and shows الإكرامية apart (same in the سجل المدفوعات section
  head + a KPI tile that appears only when tips exist), toast/delete-confirm wording
  matches, and the future receipt automation must SKIP tips (noted in payments.js).
- **Split transfer recorded (remote data fix, backup first)**: the owner had recorded
  the whole 600 ₪ on SARAB-024 (remaining −300) and nothing of it on SARAB-025
  (remaining +300). Fix (`ops/db-backups/2026-08-12-pre-transfer-split/fix.sql`, every
  statement guarded to exact row+value): payment 63 → 300 ₪, new payment 74 = 300 ₪
  عربون on SARAB-025 sharing paid_on 2026-06-24 + payer + method_ref 063195749 — the
  ledger convention for one real transfer across bookings is **same method_ref on all
  its halves** (search the ref → both rows, matched Σ = 600). Also corrected two slips
  in the same day's entries: payment 64 paid_on 2026-08-29 (impossible future date) →
  2026-07-29 (event day), payment 65 kind عربون (form default) → دفعة. Totals set to
  what the API deltas would have produced: both bookings deposit 300 / remaining 0,
  both P&L rows paid 1800 (net 1151 / 1172). Diff-verified vs backup: exactly rows
  63/64/65 changed + row 74 added, 277 bookings untouched.
- Tests: `_vpayments.mjs` grew to 35 checks (tip inert on POST/PATCH/DELETE, kind-flip
  deltas both ways, derived remaining skips tips, tip never enters P&L, kpi.tips,
  kind=إكرامية filter, UI tip record leaves العربون/المتبقي standing + header shows
  the tip apart). All pass locally.

### 2026-08-24 — مدينة العميل (السكن) + city/source analytics + expandable CAPI campaign rows

Owner asked for (a) city analytics that show **where bookings come from** per city (to
steer ad spend), (b) a new per-client field for the city the client **lives in** — the
event's city stays in `city` and keeps driving pricing, but "people from one city book
a hall in another" was being lost — added empty, the owner fills it by hand, and (c)
campaign rows in the ميتا CAPI tab that **expand on click** with useful detail.

- Migration `db/migrations/2026-08-24-client-city.sql`: `bookings.client_city TEXT`
  (additive only). Remote apply on backup `ops/db-backups/2026-08-24-pre-client-city/`
  — diff-verified 352/352 rows byte-identical, new column all NULL.
- Drawer: `city` relabeled «مدينة المناسبة (مكان الحدث)», new «مدينة العميل (السكن)»
  right beside it (both share the cities datalist; datalist ids are now per-field).
  Both offices' WRITABLE lists + the bookings CSV export carry `client_city`.
  Website/WhatsApp lead creation never fills it — hand-entry only, by design.
- `/office/api/insights` grew `city_sources` (city × lead_source: clients, booked,
  revenue — same scope as the المدن table) and `client_cities` (only rows where the
  new field is filled). التحليلات: each city row in المدن now unfolds a per-source
  breakdown ("أين تنجح الإعلانات؟"), new 🏠 «مدن العملاء — أين يسكنون؟» section
  (self-explaining empty state until the field is filled), both in the insights CSV.
- ميتا CAPI: clicking a campaign row unfolds (lazily) its detail panel — status chips,
  event-city table (leads/confirmed/deposits/value per city), client home-city table
  once filled, occasion table, and the 8 latest clients (each opens the drawer). The
  ✕ delete button stops propagation so it no longer competes with the row click.
- Tests: `_vinsights.mjs` (21) + `_vcampaign.mjs` still pass; new `_vccity.mjs`
  (port 8794, 13 checks): client_city POST/PATCH round-trip, insights city_sources /
  client_cities math, drawer field + labels, city-row expansion, 🏠 section, CAPI
  campaign expansion content + toggle + drawer click-through.
- Deploy `cbc0f0a2` verified: apex/www 200, /office + API 302 to Access, both Pages
  secrets intact.

**2026-08-27 — photos_taken + BANK on the event P&L (owner request).** Two info-only
fields per event in «أرباح ومصاريف المناسبات»:

- `event_finances.photos_taken` («📷 عدد الصور الملتقطة» — photos the booth TOOK, not
  printed) and `event_finances.bank` (labeled just «BANK» by the owner's request — ₪
  he moved to the bank from that event's money). Both are the owner's own records:
  accepted/stored/edited like any field but **deliberately absent from COSTS**, so
  they never move `total_expenses` or `net_profit`. The table shows them as two
  trailing muted columns with tfoot sums; the row editor carries both inputs; the
  hint under the table says they're outside the math.
- Additive migration `db/migrations/2026-08-27-photos-bank.sql` applied local +
  remote on backup `ops/db-backups/2026-08-27-pre-photos-bank/` — diff-verified
  21/21 rows byte-identical on all 18 original columns, new columns all NULL.
- New test `_vphotos.mjs` (port 8796, 8 checks): POST stores both while totals count
  costs only, PATCH edits/clears with net stable, table columns + values + tfoot
  sums render, editor inputs present, no page errors.
- Deploy `de79a666` verified: apex 200, /office API 302 to Access.

**2026-08-28 — halls organized by city + city regions (owner request: "make adding a
client easier").** Two efficiency features in the office dashboard:

- **Halls by city (drawer).** `/office/api/meta` now returns `venue_cities`
  (venue × event-city × count from booking history) alongside the flat `venues`
  list. In the booking drawer, typing/choosing مدينة المناسبة instantly (client-side)
  reorders the القاعة datalist — that city's known halls first, most-used first —
  and shows them as one-tap `.vchip` chips under the field («قاعات X المعروفة»);
  tapping a chip fills القاعة and re-runs the intel strip. Normalization matches the
  server's `cityMatch` (`normCity` in the dashboard — keep in sync with
  `shared/intel.js`).
- **City regions (أسعار المدن).** Additive `cities.region` column (migration
  `db/migrations/2026-08-28-city-regions.sql`) with canonical vocabulary
  الشمال/المثلث/المركز/القدس/الجنوب; the seed classified all 74 existing cities by
  name (50/13/4/4/3), guarded `WHERE region IS NULL` so it never overwrites later
  owner edits. Applied local + remote on backup
  `ops/db-backups/2026-08-28-pre-city-regions/` — diff-verified 74/74 rows, zero
  name/tier changes. Tab UI: region filter chips with counts (+ «بدون منطقة» only
  when non-empty), live city search box (`normCity` matching; re-renders tbody only
  so focus survives), «الكل» groups rows under 🧭 region header rows, each row gets
  a region `<select>` (PATCH `{type:'city', region}`), add-city row gets a region
  select preset to the active filter. `/office/api/pricing` validates region against
  the canonical list (`invalid-region`), empty string clears to NULL. Cities auto-
  added by `ensureCityPrice` start region-less and surface under «بدون منطقة».
- **Region auto-fill (drawer).** المنطقة became a `list:regions` datalist; when the
  owner picks a city whose pricing entry has a region, an empty المنطقة auto-fills
  (tracked via `state.regionAuto` — a hand-typed value is never overwritten).
- New test `_vregion.mjs` (port 8799, 17 checks): pricing region POST/PATCH/clear +
  invalid-region rejection, meta `venue_cities`/region payloads, drawer hall chips +
  datalist order + chip fill + region auto-fill + manual-region wins, tab chips/
  grouping/filter/search/row-select. `_vccity.mjs` + `_vcity.mjs` re-run clean.
- Deploy `774f7127` verified: apex 200, /office API 302 to Access.

**2026-09-03 — الإلغاءات: clients who paid an advance, then cancelled (owner request:
"a special status or tab to find them; for some I return the advance, for some not;
all recorded; refunds calculated in the finance section").**

- **Model.** The status stays `ملغي` (the owner's vocabulary; every `!= 'ملغي'` rule in
  insights/calendar/conflicts keeps working). Three additive columns on `bookings`
  (migration `db/migrations/2026-09-03-cancellations.sql`): `cancelled_at` (auto-
  stamped `COALESCE(cancelled_at, date('now'))` when a PATCH/POST lands on ملغي without
  an explicit date; cleared together with `cancel_decision` when the status leaves
  ملغي — the reason survives), `cancel_decision` (`kept` | `refund` | NULL = undecided;
  any other value is stored as NULL), `cancel_reason` (free text). `cleanValue` +
  both WRITABLE lists accept them; the `[id].js` PATCH now builds a field map first so
  the stamp/clear rules can adjust it before the SET list is rendered.
- **A refund is a ledger row.** `payments.kind = 'استرداد'` (4th PAY_KIND) — the server
  stores the amount NEGATIVE whatever sign was sent (`signed()`), so every existing
  `SUM(amount)` (cash by month, by method, ledger totals, finance `byMonth.collected`
  and monthly net) nets it out with no special casing. Toward the booking it is the
  exact reverse of an advance (`depositPart()`: deposit AND remaining move back by it;
  the P&L `paid` follows through `applyDelta`); PATCH kind flips keep the sign rule,
  DELETE restores. Recording a refund on a cancelled booking with NO decision yet sets
  `cancel_decision='refund'` (a refund IS the decision); a prior `kept` decision stands
  (goodwill partial refund). New `kpi.refunds` in the payments payload.
- **Read model `GET /office/api/cancellations`** (`cancellationRows` +
  `cancellationSummary`, imported by finance.js so the tab and the finance tile can
  never disagree): per ملغي booking `paid_in` (Σ positive non-tip ledger rows),
  `refunded` (Σ negative rows), `kept = paid_in − refunded`, `state` ∈ pending /
  refund_due (+`due`) / refunded / partial / kept / none, the booking's payment trail,
  and `no_ledger` when the advance was only ever typed into the deposit field — then
  `paid_in = deposit + refunded` (refunds reduce the field by exactly their amount, so
  the original advance is reconstructable). Summary: `kept` counts only settled money
  (kept/partial) — that is SARAB's income; `pending` = cash in hand whose fate is open
  (undecided or refund still to be paid out).
- **Finance.** `محصّل فعلياً` (and hence صافي الدخل) = ev_paid + advances in hand +
  **kept cancellation advances**; new 🚫 tile (kept · refunded · N pending, click →
  the tab); ledger section head shows `↩ مسترد`; kind filter offers استرداد.
- **Dashboard.** New tab **الإلغاءات** (after إعادة الاتصال): 5 KPIs, state chips (الكل
  بدفعات / لم يُقرَّر / يُسترد / مسترد / محتفظ به / كل الإلغاءات incl. money-less),
  table (paid / refunded / kept / state badge / reason, ⚠ on no-ledger rows), tfoot
  sums; a row expands (lazy, survives re-render via `canOpen`) into: decision chips
  (PATCH cancel_decision), refund form prefilled with what is still refundable (POST
  payments kind استرداد), cancel date + reason editor, payment trail, «فتح الحجز».
  Drawer: a tinted `.cancel-only` strip (تاريخ الإلغاء / مصير العربون / سبب الإلغاء)
  shown only while الحالة = ملغي, today pre-filled on switching; the payments panel
  gains the استرداد kind with its own toast/confirm wording and a `↩ مسترد` sum. Grid:
  `cancelMark()` next to the ملغي badge (💰؟ undecided with deposit, 💰 kept, ↩ refund).
  Header: `kpi.cancel_pending` tile (undecided cancellations with money) that jumps to
  the tab. CSV export carries the three columns.
- **Prod state at build time**: 394 bookings / 29 ملغي, of which **2 carry an advance**
  (SARAB-020 and SARAB-039, 300 ₪ each, both already ledger rows) — they show up as
  «لم يُقرَّر» the moment this deploys; the owner decides from the tab.
- **Test** `_vcancel.mjs` (port 8789, 49 checks — API arithmetic, states, sign rules,
  un-cancel, fallback, summary; UI tab/chips/panel/decision/refund/details/drawer strip/
  grid mark/finance tile/ledger filter). `_vpayments.mjs`, `_vfinance.mjs`, `_vevpay.mjs`
  re-run clean. Gotcha: starting several `wrangler pages dev` at once collides on the
  inspector port (9230) — pass distinct `--inspector-port`s or start them one by one.
- **Remote migration** applied on backup `ops/db-backups/2026-09-03-pre-cancellations/`
  (bookings 394 rows × 39 cols + payments 77 rows, JSON dumps) — diff-verified 394/394
  rows, 0 pre-existing values changed, new columns all NULL. Gotcha: `d1 execute
  --remote --file` now fails with `Authentication error [code: 10000]` on the D1
  **import** endpoint for this login; `--command` (query endpoint) works — apply
  multi-statement migrations one `--command` per statement.
- Deploy `3699e349` verified: apex + www 200, `/office` and its API 302 to Access,
  both Pages secrets intact. Screens: `docs/styleframes/office-cancellations*.png`,
  `office-finance-cancellations.png`.

**2026-09-16 — الوقت الإضافي: extra time charged on the spot (owner request: "clients
ask us to stay additional time, we charge extra on the spot — SARAB-064 was 200 ₪. How
best to record it: a specific box, or write it into the full amount?").**

- **Decision.** A dedicated box, never the full amount. Two things happen on the day and
  they belong in two places: the *charge* is a change to the deal → recorded on the
  booking beside the agreed price; the *cash* is a payment → an ordinary دفعة in سجل
  المدفوعات, as before. Folding the 200 into السعر would lose the fact for good (how often
  clients extend, what overtime earns, the true base price behind the city tiers). A new
  payment *kind* would not work either: a 200 «extra» payment without a raised price drives
  المتبقي to −200. Time is recorded as **extra hours**, not by editing وقت النهاية — the
  booked hours/end time stay the agreed plan (the calendar event is built from them);
  extra hours is what actually happened.
- **Model** (`db/migrations/2026-09-16-extra-time.sql`, additive): `bookings.extra_hours`
  (REAL, 0.5 allowed), `extra_amount` (₪), `extra_note`. **Total owed = price +
  COALESCE(extra_amount, 0)** — `totalSql(prefix)` exported from `bookings.js` (NULL when
  price is NULL, exactly like `price` was, so every `COALESCE(…, deposit)` fallback still
  works). Every sum that read `price` now reads the total: finance `kpi.revenue`,
  `COLLECTED`, السنوات `expected`/`collected` (+ new `extra`, `extra_n` per year), الأشهر
  `expected`, advances/missing rows (`total` + `extra_amount`); payments' derived-remaining
  branch (NULL remaining → total − Σ ledger) and المتأخرات rows; insights — every `revenue`
  / `upcoming_revenue` / `value` sum (`avg_price` deliberately stays on the base price:
  that is what the city tiers are set against). New finance KPIs `extra_total`,
  `extra_hours`, `extra_n`, `extra_year` (real statuses only). `cleanValue` + both WRITABLE
  lists accept the three fields; the drawer's CSV carries them.
- **المتبقي rule** (unchanged pattern): the API never moves `remaining` on a price/extra
  edit — the drawer recomputes it client-side against the *total* (ledger-aware:
  total − Σ payments once payments exist, else total − العربون; a hand edit wins) and sends
  it with the save. So typing an extra hour after a fully-paid event reopens exactly its
  amount until the دفعة for it is recorded; recording the payment first then adding the
  extra lands on 0 too (order doesn't matter). «اعتماد السعر» now dispatches the same
  input rule instead of its own arithmetic.
- **«ساعات» on the P&L row is information, not a cost.** Every row held the hours WORKED
  (2/3/4) while `hours_cost` sat in `COSTS` — a fake ₪2–4 expense per event. Dropped from
  `COSTS`; the migration recomputes `total_expenses`/`net_profit` for all rows; the label
  reads «ساعات العمل (للمعلومات)». `ensureEventFinance` now seeds `paid = total −
  remaining` and `hours_cost = hours + extra_hours` (when either is known). The events
  payload joins `b.extra_hours, b.extra_amount, b.hours AS booked_hours` read-only — the
  row's own `price` stays the base price, the extra is recorded once, on the booking.
- **Dashboard.** Drawer: a gold-tinted `.extra-time` strip after السعر/العربون — ⏱ ساعات
  إضافية · رسوم الوقت الإضافي ₪ · ملاحظة · **الإجمالي** (read-only, computed). Finance:
  ⏱ tile `#finextra` (Σ · N events · Σ hours · this year), السنوات gains «⏱ منها وقت
  إضافي» (8 cols), the P&L table gains «⏱ إضافي» (amount + hours) and «ساعات» (12 cols,
  tfoot sums), the expanded row opens with a `.evextra` line (hours · ₪ · booked · total),
  price cells in المتأخرات / غير مُدرجة / عرابين show `+200 ₪` beside the price
  (`priceCell`), the advances tfoot sums `total`. Calendar description gains «وقت إضافي»
  and «الإجمالي» lines when present (`shared/gcal.js`).
- **Test** `_vextra.mjs` (port 8788, 26 checks: fields on POST/PATCH + numeric cleaning,
  advances/overdue `total`, KPIs, year/month expected, insights revenue delta = total,
  payment clears, P&L seed (paid/price/ساعات/join), hours not a cost, NULL-remaining
  derivation from total, total = price when no extra; UI strip + الإجمالي + recalc +
  manual-wins, tile, column counts, row/expanded/price cells, years cell). Re-run clean:
  `_vpayments`, `_vcancel`, `_vevpay`, `_vinsights`, `_vdeposit`, `_vmonth`; `_vphotos`
  updated for the 12-column tfoot. `_vfinance.mjs` has one stale check («lead starts with
  no رقم حجز») failing since `9c7ce70` numbered leads at creation — unrelated, left as is.
- **Data.** SARAB-064 (2026-09-12, price 1800, paid 300 + 1500): the owner confirmed the
  200 was *not* yet in the records, so the migration script records `extra_hours = 1,
  extra_amount = 200` and reopens `remaining` 0 → 200; the 200 cash itself is for the owner
  to log as a دفعة from the drawer (the event sits in المتأخرات until then). P&L row 26
  keeps its typed 4 hours (3 + 1). Backup `ops/db-backups/2026-09-16-pre-extra-time/`
  (bookings 413 × 42, event_finances 25, payments 81).
- **Remote migration applied + deploy `b79c79b4` verified** (apex + www 200, `/office` API
  302 to Access). The classifier had blocked `d1 execute --remote` on the first pass; on the
  owner's "proceed" `ops/migrate-2026-09-16-extra-time.sh` ran clean: 3 columns added, 25
  P&L rows recomputed, SARAB-064 recorded, diff-verified 413/413 bookings · 25 P&L · 82
  payments with nothing pre-existing moved. Between the two passes the owner had already
  logged the 200 ₪ دفعة on SARAB-064 (remaining 0 → −200 with no charge to match); the
  charge landing brought it to **0** — price 1800 · extra 1 h / 200 · total 2000 · paid 2000.
  The backup was re-taken right before the migration so the diff matched that state.
  Commit `f211e75` (feature) + the docs follow-up.

**2026-10-20 — مناسبات العميل: one client, several dates (owner request: "some clients
book more than one date — the bride-only event and the groom-and-bride event; today I
have to create a new booking for the second date; the dates don't have to be in the same
location").**

- **Decision: keep one booking row per event date, and link the client's dates.** Every
  part of the office is built per event — the city-tier price, hours and times, the hall,
  the staff, the payments ledger, the P&L row (keyed on the SARAB number), the calendar
  entry, the date-clash flag, the month/year analytics. Folding two dates into one row
  would have to split every one of those again. What was missing was only the *link*, so
  the office could see "this is the same client" and work with the dates together.
- **Model** (`db/migrations/2026-10-20-booking-groups.sql`, additive): `bookings.group_id`
  INTEGER + `idx_bookings_group`. A group is the set of rows sharing the token; the token is
  the id of the booking the group was started from and stays valid if that row is later
  deleted (it is a shared token, not a foreign key). NULL = a booking on its own. A group
  left with one member dissolves (unlink or delete clears the token — `tidyGroup`).
- **API** (`bookings.js`, `bookings/[id].js`): list rows carry `group_n` (counted over the
  whole table, so the chip is right under any filter) and `?group=<token>` lists one
  client's dates; GET one returns `group` (every linked date with date/occasion/city/hall/
  status/total/remaining) and `same_phone` (unlinked bookings on the same number, last 9
  digits however typed — a suggestion, never automatic: a hall manager can book for several
  couples); POST `group_with` makes the new row join that booking's group; PATCH
  `group_with` links (a booking id, `#id`, or a SARAB number in any spelling — `SARAB-012`,
  `sarab-12`, `12`), `null` unlinks; a PATCH may carry only the link. `linkBooking` keeps an
  existing group's token stable: a lone booking joins the other's group whichever side it
  is on; two groups merge into the target's. Errors: `link-target-not-found`, `link-self`.
- **Dashboard.** Grid: a `🔗 N` chip beside the name of any client with 2+ dates (also on
  the phone layout); tapping it switches the list to that client's dates with a closable
  `#groupChip` (same pattern as فحص تاريخ; any other filter clears it). Drawer: a
  `#groupbox` strip under the intel — count + الإجمالي + المتبقي over the live (non-ملغي)
  dates, one line per date (SARAB no · date · occasion · city — hall · time · status · total
  · متبقٍ; this booking marked, the others open on click), then «📞 نفس رقم الهاتف — نفس
  العميل؟» suggestions with a one-tap «اربط», and the actions: **➕ تاريخ آخر لهذا العميل**
  (opens the new-booking form with the client's details prefilled — names, phone, email,
  مدينة العميل, المصدر, الاهتمام, تاريخ الإضافة, status (مكتمل→مؤكد, ملغي→استفسار) — while
  every event field starts empty; saving posts `group_with` and the toast says it joined),
  **⇅ نسخ بيانات العميل لباقي التواريخ** (confirm-guarded; PATCHes the client fields as they
  stand in the form to the other dates — nothing else), **✂ فصل هذا التاريخ** (confirm), and
  «ربط بحجز موجود: SARAB-012» for linking by number. The strip ends with the rule in one
  line: each date is an independent booking (price, hall, staff, payments, finance row);
  one transfer for two dates = one payment per booking with the same reference (the
  existing split-transfer convention). CSV gains `group_id`.
- **What deliberately did not change.** Numbering (each date keeps its own SARAB-NNN —
  the finance row and the ledger hang on it), payments (per date; combined totals shown in
  the strip), calendar (one entry per date, as before), analytics (events are still counted
  per date). Nothing links automatically — not WhatsApp leads, not the website form; the
  owner links from the drawer, where the same-phone suggestion makes it one tap.
- **Test** `_vgroup.mjs` (port 8787, 34 checks: POST joins + anchor token, group rows'
  fields, list `group_n` + `?group=`, same-phone both ways, link by SARAB number in another
  spelling, suggestion disappears once linked, bad/self refs rejected, field+link in one
  PATCH, unlink, second group, merge; UI chip text, client view on/off, strip rows/marks/
  totals (cancelled date excluded, shown in the head), actions present, click-through both
  ways, add-date prefill (client fields in, event fields empty) → save joins (5), suggestion
  shown → one-tap link (6) → suggestion gone, copy client details (5 rows), unlink from the
  other drawer, delete keeps the rest linked, group of one dissolves, lone↔lone link,
  dissolve on delete, no page errors). Re-run clean: `_vextra`, `_vcancel`, `_vpayments`,
  `_vstaff`. Screens: `docs/styleframes/office-group-{grid,drawer,adddate}-{desktop,phone}.png`.
  Gotcha met while testing: the drawer slides in over .25 s — a screenshot right after the
  open shows it cut on the left edge; settle ~600 ms first.
- **Data.** Backup `ops/db-backups/2026-10-20-pre-booking-groups/bookings.json` (493 rows ×
  45 cols at backup time: 261 استفسار · 130 عرض سعر · 30 مؤكد · 3 دفع العربون · 38 مكتمل ·
  31 ملغي). Migration script `ops/migrate-2026-10-20-booking-groups.sh` (idempotent; adds the
  column + index, then diff-verifies every row and value against the backup and that
  `group_id` is NULL everywhere). No existing booking is linked by the migration — the owner
  links the clients who already have two bookings from the drawer (the same-phone
  suggestion surfaces them).
- **Remote migration applied + deploy `e9520d65` verified (2026-10-20).**
  `ops/migrate-2026-10-20-booking-groups.sh` ran clean on the first pass (no classifier
  block): column + index added, diff-verified **493/493 rows, 45 → 46 columns, 0
  pre-existing values changed, `group_id` NULL everywhere**. Deployed only after the
  migration (the list API selects the column — the 2026-09-16 lesson). Post-deploy: apex +
  www 200, `/office` and `/office/api/bookings` 302 to Access, both Pages secrets intact
  (`EMAIL_API_TOKEN`, `WA_WEBHOOK_TOKEN`). The `ops/` folder (script + backup) is
  git-ignored, as before. Next for the owner: open any client who already has two
  bookings — the drawer suggests the other one under «نفس رقم الهاتف» — and tap «اربط».

### 2026-12-01 — الإيصالات الرسمية: Invoice4U connected (deploy `ba3a5015`, commit `a324b37`)

- Key: Pages secret `INVOICE4U_API_KEY` + local `.env` `INVOICE_API_KEY` (gitignored, 600).
  Read-only check: key valid, org account expiry shown as 18/12/2026.
- Existing hand-made docs: invoice-receipts (type 3) 70001–70003, receipt (type 2) 30001,
  quotes 90001–90002. Owner chose **type 3** for automation; one-off GeneralCustomer,
  one item line, no VAT, no email unless ticked — mirrors 70001–70003.
- `functions/office/api/receipts.js` + `shared/invoice4u.js`: drawer panel «الإيصالات
  الرسمية» (tick payments → معاينة / أصدر / بلا إيصال), finance section «بانتظار إيصال
  رسمي». Nothing auto-issues. Cheques and «أخرى» stay manual (need structured bank data).
  Idempotent `ApiIdentifier = sarab-pay-<ids>`; a lost answer is adopted via
  GetDocumentByApiIdentifier, never re-issued. No schema change (dormant doc_* columns).
- No QA account: the first real document is issued deliberately on the owner's word.
  An issued document can't be deleted — only cancelled by a counter-document.
- Test `_vreceipts.mjs` (stub on 8799, pages dev 8798), 18 checks.

### 2026-12-11 — Redesign v2 go-live (deploy `6c1cf0df`, replaces `ba3a5015`)

- Public page only: the redesign (docs/08) is now `src/` + root `index.html`; `functions/`,
  `public/office/`, `db/`, `shared/` unchanged since `ba3a5015`. No migration, no DNS change.
- `dist/office/index.html` byte-identical to `public/office/index.html` before upload.
  Old `public/assets/` (old faces, reels, brand art) moved out of the served folder to
  `media-originals/old-site-assets/`.
- Post-deploy: apex + www 200 on the new bundle, `/office` + `/office/api/bookings` 302 to
  Access, secrets unchanged (`EMAIL_API_TOKEN`, `INVOICE4U_API_KEY`, `WA_WEBHOOK_TOKEN`),
  `edit.` answering. Form request shape verified in a browser on the live site with
  `/api/book` and `/api/hit` answered inside the browser — no office row written.
  Meta Pixel fired for the first time (PageView, 21:43). Full record: docs/08, end.
- Rollback: dashboard → Pages → sarab-website → Deployments → `ba3a5015` → Rollback.

### 2026-12-13 — الأسواق: rented market spots (Christmas market) — LIVE (deploy `7fcbee69`)

- Owner (12-13): a new kind of event — he was not booked, he **rents a spot at a market**
  (Christmas market) and sells images to walk-up customers; several products with
  different prices and costs. A booking row can't hold that (no client, no agreed price,
  many days, many small sales), so it gets its own tab, **الأسواق**.
- Migration `db/migrations/2026-12-13-markets.sql` — 4 NEW tables only (`markets`,
  `products`, `market_sales`, `market_costs`); no existing table or row touched.
- `functions/office/api/markets.js`. Bottom line, one formula (`bottomLine`):
  **net = sales − product costs (qty × unit cost) − rent (agreed, counted in full) − other
  costs**. Rent + rent_paid live on the market (rent_due shown). Paper/frames are counted
  through each product's unit cost — the costs list says not to enter them again.
- A sale copies name, price and cost when made (a later price change never rewrites an old
  market); a sale with no cost known falls back to the product's current cost (flagged
  until set). Sold products are hidden, never deleted. A market with data deletes only on
  `force` (the office confirms with counts).
- UI: market cards (state by dates: قادم / جارٍ الآن / انتهى), market view (tiles, covered /
  short-by line, by product / day / payment method / busy hours, costs, end-of-day count
  form, sales log with edit), product list, and **وضع البيع** — full-screen phone mode at
  the kiosk: one tap = one sale (qty 1, chosen payment method, optional one-off price),
  undo, today's totals + the market's net so far. Taps queue in localStorage first and
  are sent after (uid → INSERT OR IGNORE), so a weak signal at the market loses nothing and
  a resend never double-counts; queued taps also flush on page load. Screen wake lock.
- Test `_vmarkets.mjs` (port 8786, 27 checks: exact P&L arithmetic, dedupe, snapshots,
  cost fallback, undo, hide/force rules, phone sell mode incl. an offline tap that lands
  once). `_vphotos`, `_vpayments`, `_vevpay` re-run clean (the shared editor now also reads
  `<select>`s).
- Gotcha (local only): deleting a booking leaves its `event_finances` row; a later test
  booking can get the same SARAB number and find that stale row → `_vpayments` P&L checks
  fail on a dirty local DB. Delete orphan rows before re-running.
- **Live 2026-12-13 on the owner's OK** ("yes, put it live"). `ops/migrate-2026-12-13-markets.sh`
  (git-ignored, with its backup `ops/db-backups/2026-12-13-pre-markets/`: 10 business tables
  as JSON + counts) ran clean on the first pass, no classifier block: the 4 names were checked
  absent first, 6 CREATE statements, then verified — 4 new tables empty with 11/7/14/7
  columns + 2 indexes, every pre-existing table the same row count (bookings 603, payments
  117, event_finances 48, wa_messages 11044, events 3264 …), every backed-up row identical.
  Deployed after the migration: `7fcbee69` (1 changed file + functions bundle). Post-deploy:
  apex + www 200, `/office` + `/office/api/markets` 302 to Access, deployment URL 403,
  secrets unchanged (EMAIL_API_TOKEN, INVOICE4U_API_KEY, WA_WEBHOOK_TOKEN), `edit.` answering.
  Rollback: Pages → Deployments → `6c1cf0df` (the new tables stay, unused).
- Not in the Finance tab's totals and not in the date check yet (kept apart on purpose —
  offered as follow-ups).

### 2026-12-13 (2nd) — الأسواق SIMPLIFIED on the owner's word (deploy `47e07bd5`, replaces `7fcbee69`)

- Owner, after seeing the first version: "I don't like it, at all. I want it simpler — add
  new event/market, I add the date, place etc., rent, what product I had, what they cost,
  what I sold them for, how many I sold… no separate product section. Just the event, as
  usual, I add the data per event." **Decision, not to re-litigate: no shared product
  list, no sell mode / per-sale logging, no per-day or payment-method breakdowns.**
- Now: one table row per market (name, dates, place, pieces sold, sales, all costs, net);
  click → inline form: name, from/to date, city, place, rent, workers, transport, other,
  notes + the market's own product lines (product · cost per piece · sale price · how many
  sold), live summary while typing. net = Σqty×price − Σqty×cost − rent − workers −
  transport − other. Phone: list keeps name/date/sales/net, product lines keep the inputs.
- Schema (`db/migrations/2026-12-13-markets-simple.sql`): markets + `workers`/`transport`/
  `other`; new `market_items`; `products`/`market_sales`/`market_costs` dropped (verified
  empty first). `markets.organizer`/`rent_paid` kept as columns, not shown. API rewritten
  (`functions/office/api/markets.js`: GET list+totals; POST/PATCH with `items` replacing the
  lines in one batch; DELETE). Office page rebuilt from the pre-markets version + the tab —
  the shared editor helpers are back to unchanged.
- `ops/migrate-2026-12-13-markets-simple.sh` on backup `ops/db-backups/2026-12-13-pre-markets-simple/`:
  ran clean first pass; every table the same row count, the owner's one market (Bar'am,
  2026-12-12, rent 300, entered in the first version) kept byte-identical + 3 empty cost
  columns. Post-deploy: apex + www 200, `/office` + API 302 to Access, deployment URL 403,
  secrets unchanged, `edit.` answering. Test `_vmarkets.mjs` rewritten (port 8786, 18 checks).


### 2026-12-13 (3rd) — AI server cost relabel + «مصاريف أخرى» + market workers list (deploy `60a1e5ee`)

- Owner: the event P&L field «أخرى» has always held the **cost of running the AI on the
  servers** → relabelled «تشغيل AI (السيرفرات)» (column stays `other`, every value kept: 48
  rows, 25–184 ₪, Σ 2,376 ₪); new «مصاريف أخرى» = `event_finances.misc_cost`, in COSTS (counts
  in total_expenses / net). Markets got the same pair (`other` = AI, `misc_cost`).
- Market workers: a list per market (`market_workers`: name optional, amount) — "the number of
  workers and what each got paid (not the same)". Count + Σ shown in the form heading and a
  العمال column in the list; net subtracts Σ workers. `markets.workers` (one total) kept,
  unused — **no DROP**: the owner stopped an earlier attempt at a permission prompt ("we cannot
  afford data loss"), so this migration is additive only and its script refuses any
  DROP/DELETE/UPDATE statement; a non-NULL markets.workers would have been copied into the list
  (none existed).
- `ops/migrate-2026-12-13-ai-workers.sh`, backup `ops/db-backups/2026-12-13-pre-ai-workers/`:
  every table same count, every backed-up row identical (new columns NULL); event P&L sums
  before = after (48 rows, AI 2,376, expenses 32,113, net 56,737); the owner's market (Bar'am)
  and its 2 product lines untouched. Post-deploy checks as before, all fine.
- Tests: `_vmarkets.mjs` 23 checks (workers list, AI + other in markets and in the event P&L);
  `_vphotos`, `_vevpay`, `_vpayments`, `_vfinance` all pass (`_vfinance`'s first check needs
  the local DB free of old «رودينا اختبار» rows — a search hits the oldest one first).

### 2026-12-14 — 🖨 السعر حسب الصور المطبوعة: per-print pricing on a booking (deploy `6f052294`, rollback `60a1e5ee`)

- Owner: kindergarten events are charged **per print**, not a package — the price per print
  depends on the print size and changes by season / event, and the final count is known only
  after the event (children missing, others coming). Decision: it stays a **normal booking**
  (calendar, deposit, payments, receipts, Finance unchanged) — only the price is made
  differently. Not a market (markets have no client).
- New table `booking_prints` (booking_id, size, unit_price, expected_qty, actual_qty, pos).
  While a line has a price and a count, `bookings.price` = Σ unit_price × (actual, else
  expected) — computed by the server on POST/PATCH (`cleanPrints` / `printsPrice` in
  `functions/office/api/bookings.js`); `prints` not sent = lines untouched, `prints: []` =
  lines removed and the typed price stands. A completed booking's Finance row
  (`event_finances.price`) follows the lines on save (paid / costs untouched — net counts
  money received). GET one returns `prints`; DELETE takes the lines with the booking.
- Drawer: right under السعر الكامل + العربون, a one-line button «🖨 السعر حسب عدد الصور
  المطبوعة»; opened = a line per size (المقاس · سعر الصورة · العدد المتوقع · العدد الفعلي ·
  المجموع). The price fills itself and turns read-only, المتبقي follows through the usual
  rule, the sum says «تقدير» until the real counts are in. اعتماد السعر refuses while lines
  price the booking. Lines load with the drawer's existing GET (`loadGroup`) and are sent on
  save only once loaded and only when there are/were lines — a failed load never wipes them.
- Live: `ops/migrate-2026-12-14-booking-prints.sh` (backup `ops/db-backups/2026-12-14-pre-booking-prints/`,
  13 business tables + counts + money sums): 2 CREATE statements, refuses anything else;
  verified every table the same count (bookings 604, payments 117, event_finances 49,
  wa_messages 11071 …), every backed-up row identical, money sums equal (bookings price
  492,766 · payments 96,050 · Finance price 87,750 · net 56,737), new table empty. Deployed
  after: apex + www 200, `/office` + API 302 to Access, deployment URL 403, secrets
  unchanged, `edit.` answering.
- The first per-print event, SARAB-156 (2026-12-14, 20 × 15x20 at 18 = 360 ₪), was entered
  before the box existed: price + notes on the booking, its Finance row (seeded at مكتمل
  with no price) still shows price 0 until the owner fills the box once and saves.
- Tests: `_vprints.mjs` (port 8788, 28 checks: API rules, Finance follow, drawer on desktop
  and phone, cleanup); `_vextra` 26, `_vgroup` 34, `_vcancel` 48, `_vpayments` 42,
  `_vmarkets` all pass (run against 8788 by rewriting the port).

### 2026-12-14 (2nd) — Finance: «تكلفة الصورة الواحدة» — cost of one print (deploy `5f0678d9`, rollback `6f052294`)

- Owner: the event P&L field «طباعة صور» (`printing`) holds the NUMBER of prints and was summed
  as ₪ because one print cost 1 ₪. Now prints come in sizes and with frames, so it costs more
  for some events → new `event_finances.print_unit_cost`; printing cost = printing ×
  COALESCE(print_unit_cost, 1). Every other rule unchanged (total_expenses = Σ costs,
  net = paid − total_expenses). Live data before: 48 rows with a count, 74–514 prints, Σ 12,477.
- `finance.js`: `costOf` in `recomputeEvent` (only place the costs are summed; month / KPI
  figures read the stored total_expenses). Office: field relabelled «🖨 عدد الصور المطبوعة» +
  new «تكلفة الصورة الواحدة ₪» (placeholder 1) with a live «تكلفة الطباعة = …» line under it
  (`printCostHint`); the table note explains the rule.
- Live: `ops/migrate-2026-12-14-print-unit-cost.sh` (backup `ops/db-backups/2026-12-14-pre-print-unit-cost/`):
  one `ALTER … ADD COLUMN`, refuses anything else; verified every table the same count, every
  backed-up row identical (new column NULL), event P&L sums equal (49 rows, price 88,110,
  paid 88,850, printing 12,477, expenses 32,113, net 56,737). Deployed after; post-deploy
  checks as before, all fine. No stored number changes until the owner edits a row.
- Tests: `_vprintcost.mjs` (port 8788, 13 checks); `_vevpay`, `_vphotos`, `_vpayments`,
  `_vprints`, `_vmarkets` pass; `_vfinance` 10/11 — its first check fails only on the known
  dirty local DB (an old «رودينا اختبار» row, see the 12-13 note), unrelated.

### 2026-12-14 (3rd) — lead source, تاريخ الحجز, المتبقي (deploy `fc3c0e01`, rollback `5f0678d9`)

- Owner asked why a website client who booked on go-live day (SARAB-157) carried the Meta
  source when no ad runs. Cause: `book.js` read fbclid / `utm_source=ig` as a paid ad, but
  Instagram adds `utm_source=ig&utm_medium=social&fbclid` to every link tapped in the app.
  All 9 Meta-labelled website leads since July came from `l.instagram.com`; no ad has ever
  had a website destination (all are click-to-WhatsApp).
- `book.js`: paid = utm_medium paid/cpc/ppc/ad(s)/paid_social, or a utm_campaign on a Meta
  link; a utm_campaign equal to a `meta_campaign` option becomes that campaign. Otherwise
  ig / instagram ref → انستغرام, fb / facebook ref → فيسبوك, whatsapp ref → واتساب, fbclid
  alone → no source (owner picks). `stats.js` «زيارات من إعلانات ميتا» uses the same paid
  rule. Office `fromMeta` = مصدر العميل only (the fbclid fallback is gone, so relabelling a
  booking takes it out of the CAPI tab).
- تاريخ الحجز: the drawer always sends `booked_at` (blank → null), so the auto-stamp in
  `bookings/[id].js` never fired (25/38 bookings since 08-02 had none). Now a blank counts
  as not sent, and the stamp fires only when the status CHANGES into a booked one — an old
  booking re-saved never gets today as its signing date. The 25 old blanks are left as they
  are (real dates unknown).
- المتبقي: price typed + عربون recorded in the same drawer sitting → the payment response
  carried remaining NULL (server had no price yet) and wiped the field; the save stored
  NULL (SARAB-157: price 2100, عربون 300, المتبقي blank → «—» in the grid). Now the drawer
  recomputes after a payment when the server returns NULL, and `save()` fills a blank
  المتبقي on a booked status with a price (price + extra − Σledger, else − deposit) unless
  the owner edited the field. Only SARAB-157 was in that state live.
- Live data (owner OK in-message): `ops/sql/2026-12-14-source-fix.sql`, backup
  `ops/db-backups/2026-12-14-pre-source-fix/` (+ `-post-`). 9 rows lead_source → انستغرام
  (ids 66 70 71 228 304 346 520 541 610), SARAB-157 remaining → 1800. Verified: same count
  in every table, bookings 605/605 with only those columns on those rows changed, payments /
  event_finances / options identical, money sums equal except Σremaining +1,800.
- Deployed: apex + www 200, `/office` + API 302 to Access, secrets unchanged.
- Tests: `_vsource.mjs` (port 8798, 20 checks: sources, booked_at, المتبقي in the drawer,
  fromMeta; cleans its P&L rows too — a leftover one breaks `_vpayments` plSeeded on reuse
  of the booking number). `_vpayments`, `_vcampaign`, `_vdeposit`, `_vextra`, `_vcancel`,
  `_vinsights`, `_vgroup`, `_vprints`, `_vstaff` and `_vv2` (site, all) pass.

### 2026-12-19 — markets: expenses per day (deploy `8d1c5b78`, rollback `fc3c0e01`)
- Owner, about the 3-day Christmas Factory market: "add the expenses for each day alone and
  then we get also the total". A market whose dates span more than one day now shows a small
  table in its form: one column per day (rent / transport / AI servers / other), a column
  «للمعرض كله» (= the market's own fields: costs paid once, or entered before), a workers
  row and per-day + grand totals. Each worker line has a day picker (none = whole event; a
  new line copies the day above). One-day markets keep the plain fields. A day that holds a
  cost never disappears when the dates change (shown "خارج التواريخ").
- Data: new table `market_days` (market_id, day, rent, transport, other, misc_cost) + new
  column `market_workers.day`. Totals = whole event + Σ days, so nothing entered before
  changed. API `functions/office/api/markets.js`: `days` array replaces like `items`/`staff`;
  refuses a day with costs but no date (`day-date`) or a date twice (`day-twice`).
- Live migration `ops/migrate-2026-12-19-market-days.sh` (additive only, refuses anything
  else), backup `ops/db-backups/2026-12-19-pre-market-days/`: every table same count, every
  row identical, market sums equal (costs 469, workers 500, sales 2,230, goods 245.5).
- Phone: the market form no longer runs off the screen (wide tables scroll in their own box;
  this also fixed the product lines being cut).
- Tests: `_vmarketdays.mjs` (port 8786, 20 checks) + `_vmarkets.mjs` (23) pass.

### 2026-12-19 (2nd) — markets: products per day too (deploy `48f6f19d`, rollback `8d1c5b78`)
- Owner: "what about the products costs and earnings and selling … why we don't have it per
  day? make it better". A product is one row (name, cost of one piece, sale price) with a
  «كم بعت» box per day; saved as one `market_items` line per product per day (new column
  `market_items.day`; NULL = not split — old lines show under «بدون يوم» until moved). The
  day table is now «حساب كل يوم»: each day's costs (typed), workers, day expenses, pieces
  sold, sales, product costs and **net profit of the day**, plus whole-event and total
  columns. Form order: fields → products → workers → day account → summary.
- Live migration `ops/migrate-2026-12-19-market-item-days.sh` (one ADD COLUMN), backup
  `ops/db-backups/2026-12-19-pre-market-item-days/`: all identical, market sums equal (costs
  1,469 — the owner had already entered 2 days with the first version — workers 500, sales
  2,230, goods 245.5).
- Tests: `_vmarketdays.mjs` (32 checks) + `_vmarkets.mjs` (23) pass.

### 2026-12-19 — المالية: «🧾 إيصالات صدرت» (issued receipts list) — LIVE (deploy `0ed8686a`, rollback `48f6f19d`)

- Owner: a section showing the money he made receipts for — each amount, the total, and
  the event. `GET /office/api/receipts` (no `booking`) now also returns `issued` (one row
  per `doc_number` + booking: Σ amount of the payments it covers, n payments, doc_url,
  issued_at, booking no / client / occasion / city / event date) and `issued_total`.
  Read-only SELECT — no schema change, no migration, no write.
- Finance tab: new collapsible section under «بانتظار إيصال رسمي»: رقم الإيصال (PDF link),
  تاريخ الإصدار, الرقم, العميل, المناسبة (occasion · city + event date), المبلغ; head =
  count · total (+ this year's total when different); row click opens the booking, the 🧾
  link opens the PDF.
- Shows only documents issued from the office. The hand-made Invoice4U documents
  (70001–70003, 30001) are on no payment row, so they are not listed. Live at the time:
  1 office document (70004, ₪1,500).
- Tests: `_vreceipts.mjs` 20 checks (+ issuedList, uiIssuedSection; now also removes the
  P&L row its مكتمل booking seeds — it was breaking `_vpayments` plSeeded on reuse);
  `_vpayments` passes after it. `_vfinance` «lead starts with no رقم حجز» fails locally
  because of its own leftover test booking (رودينا اختبار, SARAB-912) — not this change.

### 2026-12-20 — «🧾 إيصالات صدرت» now shows the hand-made receipts too — LIVE (deploy `c1caf260`, rollback `0ed8686a`)

- Owner saw ₪1,500 in the office vs ₪6,200 in Invoice4U (the hand-made 70001 ₪1,200,
  70002 ₪300, 70003 ₪1,400, 30001 ₪1,800 + office 70004 ₪1,500) and asked to see all of
  them in the office "so I always know what I already have".
- `shared/invoice4u.js` `listDocuments()`: read-only `GetDocuments` search, one call per
  type (3 and 2 — a combined `MultipleTypes` returns nothing), 8 s timeout. Proformas (5)
  are left out — not money received. Search answers carry no PDF link field, the link is
  built from `CipherTextOriginal`.
- `receipts.js` `issuedList`: office rows (from payments, linked to the booking) + every
  Invoice4U receipt not issued from the office as `source: 'hand'` (number, Israel issue
  date, total, client name as printed, PDF; no booking). Matched on type+number, so an
  office document is never listed twice. Invoice4U unreachable → office rows still show,
  `hand_error` set, a ⚠ line in the section note. No DB write, no schema change.
- Finance: hand rows carry a «✍ يدوي» chip and «صُنع في Invoice4U» (+ קבלה for type 2),
  don't open a booking; total and year total include them. Live expected: 5 · ₪6,200.
- Tests: `_vreceipts.mjs` 23 checks (+ handListed, handDownDegrades, uiHandRows; the stub
  answers `GetDocuments` with two hand-made documents plus what it issued).

### 2026-12-20 — «بانتظار إيصال» payment-method filter — LIVE (deploy `9e9c5216`, rollback `c1caf260`)

- Owner: filter the waiting-for-receipt list by method (e.g. only bank transfers, or bank
  transfer + Bit) with the sum calculated automatically.
- Office only (`public/office/index.html`): a chip per method present in the list, each
  with its count and sum («بلا طريقة» for rows with no method); several can be on at once,
  «الكل» clears. Section head and a new table footer show the shown rows' count and sum
  (+ "of N · total" when filtered). Client-side; no API or DB change.
- Tests: `_vreceipts.mjs` 24 checks (+ uiMethodFilter: Bit alone, then Bit + نقداً, rows
  and footer sum match the API; seeds one cash booking, cleaned up).

### 2026-12-20 — hand-made Invoice4U receipts linked to their payments (live data) + ✍ mark

- Owner asked why receipts done (₪6,200) + waiting (₪95,760) = ₪101,960 > ledger ₪97,060:
  the payments behind the 4 hand-made receipts (₪4,700) were still «waiting»; plus tips
  (+400, no receipt) and refunds (−600) are in the ledger but not in the waiting list.
- Live data (owner OK in-message): `ops/sql/2026-12-20-link-hand-receipts.sql` — payment 52
  (SARAB-004) → 70001; 93 (SARAB-104) → 70002; 140 + 156 (SARAB-138, Bit 300 + cash 1,100)
  → 70003; 161 (SARAB-131, cheque) → 30001 (type 2). Only the empty doc_* fields + issued_at
  (= the receipt's Israel issue date) filled; each UPDATE guarded by id + booking + amount +
  method + still undocumented. Backup `ops/db-backups/2026-12-20-pre-hand-receipts-link/`
  (+ `-post-`, new `ops/db-snapshot.sh`): all 18 tables same count, every table except
  payments identical, only those 5 rows' doc fields changed; ledger Σ 97,060 both;
  waiting 95,760 → 91,060; receipted in ledger 6,200 (= Invoice4U).
- Code: `issuedList` returns `by_hand` (no api_identifier); Finance shows ✍ after the
  receipt number. LIVE deploy `0bd169b3` (rollback `9e9c5216`). Tests `_vreceipts.mjs` 24/24.

### 2026-12-20 — test: a receipt back-dated to the payment day is REFUSED by Invoice4U

- Owner asked to try one real receipt for SARAB-012 (payment 83, ₪300 bank transfer,
  2026-06-11) with the document date = the payment date. `buildDocument` gained an optional
  `issueDate` (→ doc.IssueDate). Sent once (ApiIdentifier sarab-pay-83): Invoice4U answered
  **`3 InvalidDateRange`** — no document made (GetDocumentByApiIdentifier null; account still
  70001–70004 + 30001). Payment 83 put back exactly as it was (identical to backup
  `ops/db-backups/2026-12-20-pre-receipt-sarab-012/`). The last type-3 document (70004) is
  dated 2026-12-01; dates from then to today are expected to pass, earlier ones not.
- Then (owner: "try 2 Dec"): same payment, IssueDate 2026-12-02 → **accepted: 70005**
  (₪300, item מקדמה עמדת צילום, payment line bank transfer on 2026-06-11, no tax, no email).
  Payment 83 marked issued (doc 70005, sarab-pay-83, issued_at set to the document date
  2026-12-02). Totals after: ledger 97,060 · receipted 6,500 · waiting 90,760 · none
  pending/failed. So: document date ≥ the last type-3 document's date passes.

### 2026-12-20 — إيصالات جماعية (bulk receipts from the filtered waiting list) — LIVE (deploy `76c74073`, rollback `0bd169b3`)

- Owner: after filtering «بانتظار إيصال» (e.g. bank transfers), make the receipts for all of
  them at once, with a chosen document date. Nothing is issued by this change itself.
- `receipts.js`: `action: 'plan'` (read-only, sends nothing) → one document per booking over
  the given payments' receiptable rows (blocked ones listed with the reason), default printed
  name = the payment's payer (the Hebrew name from the bank details) else the client, item,
  total, oldest payment first; `min_date` = the latest type-3 receipt date (ledger + live
  Invoice4U list) and `today` (Israel). `preview`/`issue` take `issue_date` (YYYY-MM-DD, not
  future → `future-issue-date`); `markIssued` stores issued_at = that date.
  `shared/invoice4u.js` `buildDocument` opts.issueDate → doc.IssueDate.
- Finance: «🧾 إيصالات لكل المعروض (N دفعة · ₪)» under the method chips → review window:
  one date for the batch (min = last receipt's date, max = today), a row per booking with
  tick, editable printed name, payments, amount, status. «أصدر N إيصالاً» → confirm → issued
  one by one through the normal `issue` (claim + ApiIdentifier, no doubles), stops at the
  first error showing Invoice4U's own text; then the Finance lists reload. No email.
- Tests: `_vreceipts.mjs` 28 checks (+ bulkPlan, issueDateGuards, uiBulkIssue, uiBulkStops;
  the stub now refuses a date before its latest document, like Invoice4U).

### 2026-12-20 — owner's first bulk batch (bank transfers) — reviewed read-only: all good

- Owner ran the bulk window on تحويل بنكي: **36 receipts, 70006–70041, document date
  2026-12-03, ₪20,450** (39 payments; 3 bookings with two payments each → one receipt:
  SARAB-097, -115, -127). Cross-check vs Invoice4U (GetDocuments + GetDocumentByNumber):
  every receipt linked to its payment rows, total = Σ linked, payment lines = ledger
  (method, amount, real paid date), no tax, no email, numbers and dates in order, names
  all Hebrew = the bank payer; no pending/failed rows; 0 bank transfers left waiting.
  SARAB-024 + SARAB-025 (70010, 70011) share a payer/phone — two events, not a duplicate.
- Totals after: ledger 97,060 · receipted 26,950 (42 receipts) · waiting 70,310
  (+400 tips −600 refunds = the ledger).
- Old, not from the batch: hand-made 70001 prints its payment line as 2026-08-10 while the
  receipt is dated 2026-06-21 and the ledger payment (SARAB-004) is 2026-06-21.
- Note: GetDocumentByNumber does not return ClientName; GetDocuments does.

### 2026-12-20 — Bit batch reviewed + «🧾 لها إيصال سابق» filter + refund/name warnings — LIVE (deploy `772de595`, rollback `76c74073`)

- Owner's Bit batch, reviewed read-only: **23 receipts 70042–70064, dated 2026-12-03, ₪8,250,
  26 Bit payments** (70044 SARAB-064 and 70059 SARAB-119 cover two each). All linked, totals
  = linked payments, payment lines = ledger, no tax/email, order fine, nothing pending/failed,
  0 Bit waiting. Two findings: (1) Bit payments carry no payer name → names fell back to the
  booking name: 21 Arabic, 1 Hebrew, 1 Latin (bank batch was all Hebrew). (2) **70054
  (SARAB-105) and 70060 (SARAB-120) are for ₪300 deposits later refunded** (both bookings
  ملغي) — told the owner to ask the accountant how to record it; nothing done.
- Totals after: ledger 97,060 · receipted 35,200 (65 receipts) · waiting 62,060 (all cash).
- Filter (owner: show the payments still waiting whose event already has a receipt, e.g. the
  deposit receipted, cash final waiting): `awaiting` rows carry `booking_docs` +
  `booking_refunds`; chip «🧾 لها إيصال سابق (n · ₪)», combinable with the method chips;
  rows show the booking's earlier receipt numbers and «↩ استرداد» when money was refunded.
  Live at the time: 29 payments, 29 bookings, ₪47,100, all cash.
- Bulk window: plan returns `refunds`, `docs`, `status`, `name_from`; a booking with a refund
  starts UNTICKED with «⚠ استرداد»; a name taken from the booking (no payer on the payment)
  says so under the name box.
- Tests `_vreceipts.mjs` 30 (+ uiHasDocFilter, uiRefundUnticked).

### 2026-12-26 — مصاريف خاصة (special expenses on an event's Finance row) — LIVE (deploy `e4b30342`, rollback `772de595`)

- Owner, about SARAB-163: a different kind of event with expenses the fixed boxes don't have —
  "like we had for the Christmas market … does not take space, only on special events".
- Finance → «أرباح ومصاريف المناسبات» → open an event: small closed button «+ مصاريف خاصة بهذه
  المناسبة». Opened: a line per expense (name, cost of one, count — empty = 1), live sum. An
  event that has lines opens with them showing, and its row says «منها خاصة …» under المصاريف.
- New table `event_costs` (finance_id, label, unit_cost, qty, pos). `total_expenses` = fixed
  costs + Σ unit_cost × COALESCE(qty, 1); net = paid − total, as always, so the month/year and
  tab totals follow. `costs` in the finance POST/PATCH replaces the row's lines; when it is not
  sent they stay. A line with numbers and no name is refused (`cost-name`), nothing is saved.
- Migration additive (one table + index): `ops/migrate-2026-12-26-event-costs.sh`, backup
  `ops/db-backups/2026-12-26-pre-event-costs/`; all rows identical, P&L sums equal (expenses
  32,794 · net 58,806 over 53 events). The owner fills SARAB-163's own lines himself.
- After a rollback to `772de595` the lines stay in the table, but editing an event there
  recomputes its total without them; saving it again on the new version restores it.
- Tests: `_vcosts.mjs` (port 8788, 22 checks). `_vfinance.mjs`'s «lead starts with no رقم حجز»
  is still the one known stale check.
