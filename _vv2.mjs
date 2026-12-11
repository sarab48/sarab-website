/*
  The public site (redesign v2, live since 2026-12-11) — headless check (docs/08-REDESIGN-V2.md).
  Run from the repo root:   node _vv2.mjs
  Starts its own dev server (port 5180) if none is running, and builds a throw-away
  production copy in the OS temp folder for the form test — it never writes to dist/,
  never deploys, and every request the page would send to the backend
  (/api/book, /api/hit) is intercepted in the browser: nothing reaches the real office.
  The Meta Pixel is ON in the site, but it only runs on sarabaibooth.com — never from these
  local addresses. The part that exercises it uses a fake ID and blocks every request to
  Meta in the test browser: nothing reaches Meta.
  Stills land in docs/styleframes/v2/.
*/
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const OUT = 'docs/styleframes/v2/'
mkdirSync(OUT, { recursive: true })
const BASE = 'http://localhost:5180'
const PREVIEW = 'http://localhost:5181'
const up = async (url) => { try { return (await fetch(url)).ok } catch { return false } }
const waitUp = async (url) => { for (let i = 0; i < 60; i++) { if (await up(url)) return; await new Promise((r) => setTimeout(r, 500)) } throw new Error('server did not start: ' + url) }
const kids = []
if (!(await up(BASE))) { kids.push(spawn('npx', ['vite'], { stdio: 'ignore', detached: true })); await waitUp(BASE) }
const tmp = mkdtempSync(join(tmpdir(), 'sarab-v2-'))
execFileSync('npx', ['vite', 'build', '--outDir', tmp, '--emptyOutDir', '--logLevel', 'error'], { stdio: 'inherit' })
kids.push(spawn('npx', ['vite', 'preview', '--outDir', tmp, '--port', '5181', '--strictPort'], { stdio: 'ignore', detached: true }))
await waitUp(PREVIEW)

const b = await chromium.launch()
let fails = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
// ---------- desktop, Arabic ----------
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 860 } })
  const p = await ctx.newPage()
  const errs = []
  p.on('console', (m) => { if (m.type() === 'error' && !/api\/hit|Failed to load resource/.test(m.text())) errs.push(m.text()) })
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
  await p.goto(BASE + '/?lang=ar', { waitUntil: 'networkidle' })
  ok((await p.getAttribute('html', 'dir')) === 'rtl' && (await p.getAttribute('html', 'lang')) === 'ar', 'ar → rtl')
  ok((await p.title()).includes('SARAB'), 'title set: ' + (await p.title()))

  // occasion chip → headline, manifesto, form, WhatsApp text
  await p.click('.hero .chip:nth-child(3)') // henna
  await p.waitForTimeout(300)
  const word = await p.textContent('.hero__word')
  ok(word.includes('حنّتك'), 'chip → headline word = ' + word)
  ok((await p.textContent('.mf__l2')).includes('حنّتك'), 'manifesto follows occasion')
  ok((await p.inputValue('select[name=occasionId]')) === 'henna', 'form occasion prefilled')
  const wa = decodeURIComponent(await p.getAttribute('.hero__cta a[data-wa=hero]', 'href'))
  ok(wa.startsWith('https://wa.me/972544997768?text=') && wa.includes('حنّة'), 'hero WhatsApp carries occasion: ' + wa.slice(31, 90))

  // headline must not overflow its column
  const fit = await p.evaluate(() => { const t = document.querySelector('.hero__titleB').getBoundingClientRect(); const c = document.querySelector('.hero__text').getBoundingClientRect(); return [Math.round(t.left), Math.round(c.left), Math.round(t.right), Math.round(c.right)] })
  ok(fit[0] >= fit[1] - 1 && fit[2] <= fit[3] + 1, 'hero title fits its column ' + fit)

  // compare: drag changes --p (hero)
  const box = await p.locator('.stage .cmp').boundingBox()
  await p.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5)
  await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 5 }); await p.mouse.up()
  const pv = await p.evaluate(() => parseFloat(document.querySelector('.stage .cmp').style.getPropertyValue('--p')))
  ok(Math.abs(pv - 0.7) < 0.03, 'drag sets --p (rtl: 30% from left = 0.7 after) → ' + pv)

  // proof: pick another pair
  await p.locator('#proof').scrollIntoViewIfNeeded(); await p.waitForTimeout(700)
  const src0 = await p.getAttribute('#proof .cmp__after', 'src')
  await p.click('#proof .thumb:nth-child(5)'); await p.waitForTimeout(300)
  ok((await p.getAttribute('#proof .cmp__after', 'src')) !== src0, 'proof thumb switches pair')
  await p.waitForTimeout(2800)
  await p.screenshot({ path: OUT + 'proof.png' })

  // manifesto: no comparison table any more — one sentence and two prints of the same moment
  await p.locator('.duo').scrollIntoViewIfNeeded(); await p.waitForTimeout(900)
  ok((await p.locator('.cmpt').count()) === 0 && (await p.locator('.duo__card').count()) === 2, 'manifesto shows two prints, no table')
  const duo = await p.evaluate(() => [...document.querySelectorAll('.duo__card img')].map((i) => i.complete && i.naturalWidth > 0))
  ok(duo.length === 2 && duo.every(Boolean), 'both prints loaded')
  const txt = await p.evaluate(() => document.body.innerText)
  ok(!/كشك|بورتريه|ثواني/.test(txt) && txt.includes('زاوية') && txt.includes('بورتريت'), 'owner wording: zawye + portrait(t), no kiosk / no "seconds"')
  const all = await p.evaluate(() => document.body.textContent)
  ok(!/PayBox|Bit\b|كاش|مش كتير/.test(all) && all.includes('إيمتى بياخد الضيف صورته؟') && all.includes('عربون 300 ₪ بيحجز تاريخك. والباقي بيندفع يوم المناسبة.'),
    'owner wording 12-05: deposit names no payment method and no "cash"; the timing question asks when the guest gets the photo')
  const op = await p.evaluate(() => [...document.querySelectorAll('.mf__w')].map((w) => +getComputedStyle(w).opacity))
  ok(op.every((o) => o > 0.95), 'manifesto words fully lit once passed: min ' + Math.min(...op))
  await p.evaluate(() => window.scrollBy(0, -420)); await p.waitForTimeout(700)
  await p.screenshot({ path: OUT + 'manifesto.png' })

  // styles: filter + lightbox
  await p.locator('#styles .chips--filter').scrollIntoViewIfNeeded()
  await p.click('#styles .chips--filter .chip:nth-child(2)'); await p.waitForTimeout(500)
  ok((await p.locator('.wall__item').count()) === 6, 'candlelight filter → every candlelight portrait (6), not only the wall\'s')
  // hold the large file back for a moment: the frame must already be full-size, showing the tile, with no alt text
  const holdLg = async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue() }
  await p.route(/-lg[-.][^/]*webp/, holdLg)
  await p.click('.wall__item:nth-child(2) .wall__btn'); await p.waitForTimeout(350)
  ok(await p.locator('.lightbox').isVisible(), 'lightbox opens')
  const early = await p.evaluate(() => { const f = document.querySelector('.lightbox__frame'), i = f.querySelector('img'), r = f.getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height), done: i.complete && i.naturalWidth > 0, op: getComputedStyle(i).opacity, bg: getComputedStyle(f).backgroundImage !== 'none' } })
  await p.waitForFunction(() => document.querySelector('.lightbox__frame img.is-loaded')); await p.waitForTimeout(350)
  const late = await p.evaluate(() => { const f = document.querySelector('.lightbox__frame'), r = f.getBoundingClientRect()
    return { w: Math.round(r.width), h: Math.round(r.height), op: getComputedStyle(f.querySelector('img')).opacity } })
  await p.unroute(/-lg[-.][^/]*webp/, holdLg)
  ok(!early.done && early.op === '0' && early.bg && early.w > 200 && early.w === late.w && early.h === late.h && late.op === '1',
    `lightbox is full-size from the first moment (tile shown, large file hidden until loaded, no small box / alt text): ${early.w}×${early.h} → ${late.w}×${late.h}`)
  await p.waitForFunction(() => { const i = document.querySelector('.lightbox__fig img'); return i && i.complete && i.naturalWidth > 0 })
  ok((await p.evaluate(() => document.querySelector('.lightbox__fig img').naturalWidth)) === 1200, 'lightbox shows the large (1200px) portrait')
  await p.screenshot({ path: OUT + 'lightbox.png' })
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200)
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  ok((await p.locator('.lightbox').count()) === 0, 'Esc closes lightbox')
  await p.click('#styles .chips--filter .chip:nth-child(1)')
  await p.click('.styles__foot button'); await p.waitForTimeout(400)
  ok((await p.locator('.wall__item').count()) === 20, '"see all" shows the 20 chosen portraits')

  // in their words: clients' real WhatsApp messages (bubbles cut from the owner's screenshots)
  await p.locator('#words').scrollIntoViewIfNeeded(); await p.waitForTimeout(900)
  const wordsNow = () => p.evaluate(() => [...document.querySelectorAll('#words .word')].map((f) => {
    const i = f.querySelector('img')
    return { ok: i.complete && i.naturalWidth > 0, alt: i.alt, tr: !!f.querySelector('figcaption') }
  }))
  await p.waitForFunction(() => [...document.querySelectorAll('#words img')].every((i) => i.complete && i.naturalWidth > 0))
  let ws = await wordsNow()
  ok(ws.length === 6 && ws.every((w) => w.ok), 'words: six client messages shown, every image loaded')
  ok(ws.every((w) => /[\u0600-\u06FF]{3}/.test(w.alt) && w.alt.length > 40 && !w.tr), 'words (Arabic): each bubble carries its own text for screen readers, no translation line')
  await p.screenshot({ path: OUT + 'words.png' })
  await p.click('#words .words__foot button'); await p.waitForTimeout(500)
  await p.locator('#words-more').scrollIntoViewIfNeeded()
  await p.waitForFunction(() => [...document.querySelectorAll('#words img')].every((i) => i.complete && i.naturalWidth > 0))
  ws = await wordsNow()
  ok(ws.length === 14 && ws.every((w) => w.ok), '"read more" shows all fourteen messages')
  await p.click('#words .words__foot button'); await p.waitForTimeout(300)
  ok((await p.locator('#words .word').count()) === 6, '"show fewer" folds them back')
  {
    // the one screenshot that shows a client's phone number must never be in the pipeline
    const tool = readFileSync('tools/words.py', 'utf8')
    const list = tool.slice(tool.indexOf('ITEMS = {'), tool.indexOf('}', tool.indexOf('ITEMS = {')))
    ok(!list.includes('111638') && (list.match(/'w\d\d'/g) || []).length === 14, 'words: the conversation screenshot with a phone number is not among the 14 sources')
  }

  // faq
  await p.locator('#faq').scrollIntoViewIfNeeded()
  await p.click('.qa:nth-child(3) .qa__q'); await p.waitForTimeout(700)
  ok((await p.getAttribute('.qa:nth-child(3) .qa__q', 'aria-expanded')) === 'true' && (await p.getAttribute('.qa:nth-child(1) .qa__q', 'aria-expanded')) === 'false', 'faq accordion')

  // booking form (dev = demo mode, no network)
  await p.locator('#book').scrollIntoViewIfNeeded(); await p.waitForTimeout(600)
  await p.screenshot({ path: OUT + 'book.png' })
  let posted = false
  p.on('request', (r) => { if (r.url().includes('/api/book')) posted = true })
  await p.fill('input[name=date]', '2027-06-12')
  await p.fill('input[name=location]', 'الناصرة')
  await p.fill('input[name=name]', 'رنا')
  await p.fill('input[name=phone]', '0501234567')
  await p.click('.form__submit'); await p.waitForSelector('.done', { timeout: 5000 }); await p.waitForTimeout(900)
  ok(!posted, 'dev review mode sends nothing to /api/book')
  const done = await p.textContent('.done')
  ok(done.includes('رنا') && done.includes('12 حزيران 2027') && done.includes('الناصرة'), 'success card shows name/date/town')
  const wl = decodeURIComponent(await p.getAttribute('.done a[data-wa=after-form]', 'href'))
  ok(wl.includes('12 حزيران 2027') && wl.includes('الناصرة') && wl.includes('حنّة') && wl.includes('رنا'), 'follow-up WhatsApp carries the details')
  await p.screenshot({ path: OUT + 'done.png' })
  // saving a picture is made inconvenient (lib/protect.js): no menu on photos / clips, normal menu on text
  await p.evaluate(() => { window.addEventListener('contextmenu', (e) => { window.__cm = e.defaultPrevented }); window.addEventListener('dragstart', (e) => { window.__dg = e.defaultPrevented }) })
  const menuBlocked = async (sel) => {
    const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(500)
    const r = await l.boundingBox()
    await p.evaluate(() => { window.__cm = null })
    await p.mouse.click(r.x + r.width / 2, r.y + Math.min(r.height / 2, 300), { button: 'right' })
    await p.keyboard.press('Escape')
    return p.evaluate(() => window.__cm)
  }
  const cm = { compare: await menuBlocked('#proof .cmp'), wall: await menuBlocked('.wall__item img'), wallTag: await menuBlocked('.wall__tag'), clip: await menuBlocked('.clip video'), message: await menuBlocked('.word__img'), text: await menuBlocked('#faq h2') }
  await p.locator('.wall__btn').first().click(); await p.waitForSelector('.lightbox__fig img.is-loaded', { timeout: 8000 })
  cm.opened = await menuBlocked('.lightbox__fig img')
  if (await p.locator('.lightbox').count()) await p.keyboard.press('Escape')
  ok(cm.compare && cm.wall && cm.wallTag && cm.opened && cm.clip && cm.message && cm.text === false, 'right-click: no save menu on photos and clips, normal menu on text ' + JSON.stringify(cm))
  const dg = await p.evaluate(() => { const i = document.querySelector('.wall__item img'); i.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true })); return [window.__dg, getComputedStyle(i).webkitUserDrag, getComputedStyle(i).userSelect] })
  ok(dg[0] === true && dg[1] === 'none' && dg[2] === 'none', 'photos cannot be dragged out or selected ' + dg)
  console.log('desktop errors:', errs.length ? errs : 'none'); if (errs.length) fails++
  await ctx.close()
}

// ---------- links that pin the page ----------
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'he-IL' })
  const p = await ctx.newPage()
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  ok((await p.getAttribute('html', 'lang')) === 'he', 'Hebrew-only browser opens in Hebrew')
  await p.goto(BASE + '/?lang=en&o=bride&from=event&utm_source=event_card&utm_campaign=test', { waitUntil: 'networkidle' })
  ok((await p.getAttribute('html', 'dir')) === 'ltr', '?lang=en → ltr')
  ok((await p.textContent('.hero__word')).includes('bride'), '?o=bride pins the occasion')
  ok((await p.textContent('.hero__eyebrow')).includes('Loved your portrait'), '?from=event → guest welcome line')
  {
    // the messages are in Arabic: other languages get a translation under each bubble
    const tr = await p.evaluate(() => [...document.querySelectorAll('#words .word')].map((f) => [f.querySelector('img').alt, f.querySelector('figcaption')?.textContent || '']))
    ok(tr.length === 6 && tr.every(([alt, cap]) => cap.length > 40 && /^[\x20-\x7E’—]+$/.test(cap) && alt.includes('WhatsApp')), 'words (English): a translation under each of the six messages')
  }
  const attr = await p.evaluate(() => JSON.parse(sessionStorage.getItem('sarab-attr')))
  ok(attr.us === 'event_card' && attr.uc === 'test', 'utm captured for the office: ' + JSON.stringify(attr))
  await ctx.close()
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' })
  const p2 = await ctx2.newPage()
  await p2.goto(BASE + '/#styles', { waitUntil: 'networkidle' })
  ok((await p2.getAttribute('html', 'lang')) === 'ar', 'English-set browser still opens in Arabic')
  await p2.waitForTimeout(2600)
  const top = await p2.evaluate(() => Math.round(document.getElementById('styles').getBoundingClientRect().top))
  ok(top > -40 && top < 140, 'opening link with #styles lands on the styles (top=' + top + ')')
  await ctx2.close()
}

// ---------- phone ----------
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
  await p.goto(BASE + '/?lang=ar', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500)
  ok(await p.locator('.sticky.is-on').isVisible(), 'phone action bar visible from the start')
  ok(!(await p.locator('.hero__cta').isVisible()), 'hero buttons hidden on phone (bar carries them)')
  await p.waitForTimeout(4200)
  await p.screenshot({ path: OUT + 'm-hero.png' })
  await p.locator('.hero__occ').scrollIntoViewIfNeeded(); await p.waitForTimeout(500)
  await p.screenshot({ path: OUT + 'm-hero2.png' })
  await p.locator('#book .card').scrollIntoViewIfNeeded(); await p.waitForTimeout(900)
  ok(!(await p.locator('.sticky.is-on').count()), 'action bar steps aside at the form')
  await p.screenshot({ path: OUT + 'm-book.png' })
  {
    // phone: the three columns of messages become slides of near-equal height to swipe
    await p.locator('#words .words__row').scrollIntoViewIfNeeded(); await p.waitForTimeout(700)
    await p.waitForFunction(() => [...document.querySelectorAll('#words img')].every((i) => i.complete && i.naturalWidth > 0))
    const sl = await p.evaluate(() => {
      const row = document.querySelector('#words .words__row')
      const hs = [...row.children].map((c) => Math.round(c.getBoundingClientRect().height))
      return { swipe: row.scrollWidth > row.clientWidth + 100, hs }
    })
    ok(sl.swipe && sl.hs.length === 3 && Math.max(...sl.hs) - Math.min(...sl.hs) < 70, 'phone: messages are three slides to swipe, near-equal height ' + sl.hs)
    await p.screenshot({ path: OUT + 'm-words.png' })
  }
  const m = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  ok(m[0] === m[1], 'phone: no sideways scroll ' + m)
  console.log('phone errors:', errs.length ? errs : 'none'); if (errs.length) fails++
  await ctx.close()
}

// ---------- reduced motion ----------
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
  await p.goto(BASE + '/?lang=en', { waitUntil: 'networkidle' }); await p.waitForTimeout(800)
  const pv = await p.evaluate(() => parseFloat(document.querySelector('.stage .cmp').style.getPropertyValue('--p')))
  ok(pv === 1 && (await p.locator('.print.is-on').count()) === 1, 'reduced motion: hero rests on the result with its print')
  const hidden = await p.evaluate(() => [...document.querySelectorAll('[data-r]')].filter((e) => getComputedStyle(e).opacity !== '1').length)
  ok(hidden === 0, 'reduced motion: nothing left hidden')
  console.log('reduced-motion errors:', errs.length ? errs : 'none'); if (errs.length) fails++
  await ctx.close()
}

// ---------- the real submission path (production build, backend intercepted) ----------
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })
  const p = await ctx.newPage()
  let body = null
  const hits = []
  await p.route('**/api/book', async (r) => { body = JSON.parse(r.request().postData()); await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":1,"emailed":true}' }) })
  await p.route('**/api/hit', async (r) => { try { hits.push(JSON.parse(r.request().postData())) } catch { /* ignore */ } await r.fulfill({ status: 204, body: '' }) })
  const meta = []
  p.on('request', (r) => { if (/facebook\.(net|com)/.test(r.url())) meta.push(r.url()) })
  await p.goto(PREVIEW + '/?lang=he&utm_source=instagram&utm_medium=paid&utm_campaign=Henna-2027&fbclid=abc', { waitUntil: 'networkidle' })
  await p.locator('#book .card').scrollIntoViewIfNeeded(); await p.waitForTimeout(500)
  await p.fill('input[name=date]', '2027-09-03')
  await p.selectOption('select[name=occasionId]', 'bride')
  await p.fill('input[name=location]', 'Sakhnin')
  await p.fill('input[name=name]', '  Lina  ')
  await p.fill('input[name=phone]', '052-7654321')
  await p.click('.form__submit'); await p.waitForSelector('.done', { timeout: 6000 })
  ok(Object.keys(body).sort().join(',') === 'attr,company,date,lang,location,name,occasion,phone', 'POST /api/book keeps exactly the fields functions/api/book.js reads')
  ok(body.name === 'Lina' && body.phone === '052-7654321' && body.date === '2027-09-03' && body.location === 'Sakhnin' && body.company === '' && body.lang === 'he', 'values pass through')
  ok(body.occasion === 'سهرة عروس', 'occasion goes out in the office vocabulary whatever the page language')
  ok(body.attr.us === 'instagram' && body.attr.uc === 'Henna-2027' && body.attr.f === 1, 'ad attribution attached')
  const TYPES = new Set(['view', 'scroll', 'wa', 'submit', 'time', 'section', 'form_start', 'reel'])
  ok(hits.length > 3 && hits.every((h) => TYPES.has(h.t)), 'every analytics beacon is a type functions/api/hit.js already accepts')
  ok(meta.length === 0 && (await p.locator('.cnote').count()) === 0 && !(await p.evaluate(() => 'fbq' in window)), 'Meta Pixel stays silent off sarabaibooth.com (this is a preview address): no notice, nothing loaded, nothing sent')
  const js = readdirSync(join(tmp, 'assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(tmp, 'assets', f), 'utf8')).join('')
  ok(js.includes('1016998854003703'), 'Meta Pixel is ON in the build: it carries the owner\'s pixel ID')
  const priv = await (await fetch(PREVIEW + '/privacy.html')).text()
  const privDev = await (await fetch(BASE + '/privacy.html')).text()
  ok(priv.includes('data-cookie-reset') && priv === privDev && priv === readFileSync('public/privacy.html', 'utf8'),
    'privacy page: build and local preview both serve public/privacy.html (with the Meta-cookie part)')
  const p2 = await ctx.newPage()
  await p2.route('**/api/book', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' }))
  await p2.route('**/api/hit', (r) => r.fulfill({ status: 204, body: '' }))
  await p2.goto(PREVIEW + '/?lang=ar', { waitUntil: 'networkidle' })
  await p2.locator('#book .card').scrollIntoViewIfNeeded()
  await p2.fill('input[name=name]', 'x'); await p2.fill('input[name=phone]', '0500000000'); await p2.fill('input[name=date]', '2027-01-01')
  await p2.click('.form__submit'); await p2.waitForSelector('.form__error', { timeout: 6000 })
  ok(await p2.locator('.form').isVisible(), 'backend error → message shown, form kept')
  await ctx.close()
}

// ---------- Meta Pixel switched ON (test ID; every request to Meta is blocked here) ----------
{
  const tmp2 = mkdtempSync(join(tmpdir(), 'sarab-v2px-'))
  execFileSync('npx', ['vite', 'build', '--outDir', tmp2, '--emptyOutDir', '--logLevel', 'error'],
    { stdio: 'inherit', env: { ...process.env, VITE_META_PIXEL_ID: '000TEST000', VITE_PIXEL_TEST: '1' } })
  kids.push(spawn('npx', ['vite', 'preview', '--outDir', tmp2, '--port', '5182', '--strictPort'], { stdio: 'ignore', detached: true }))
  const PX = 'http://localhost:5182'
  await waitUp(PX)
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })
    const p = await ctx.newPage()
    const meta = []
    await p.route(/facebook\.(net|com)/, (r) => { meta.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }) })
    await p.route('**/api/book', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":1}' }))
    await p.route('**/api/hit', (r) => r.fulfill({ status: 204, body: '' }))
    await p.goto(PX + '/?lang=ar', { waitUntil: 'networkidle' })
    const sent = () => p.evaluate(() => (window.fbq?.queue || []).map((a) => [...a].join(':')))
    return { ctx, p, meta, sent }
  }

  // visitor says no
  let v = await open()
  await v.p.waitForSelector('.cnote', { timeout: 6000 })
  ok(v.meta.length === 0 && !(await v.p.evaluate(() => 'fbq' in window)), 'pixel on: nothing loads before the visitor answers')
  const nb = await v.p.locator('.cnote').boundingBox(); const ab = await v.p.locator('.a11y__btn').boundingBox()
  ok(nb.x >= ab.x + ab.width && nb.x + nb.width <= 390, 'notice sits beside the accessibility button, inside the screen')
  await v.p.waitForTimeout(900) // let it finish fading in
  await v.p.screenshot({ path: OUT + 'm-cookie.png' })
  await v.p.click('.cnote__no'); await v.p.waitForTimeout(300)
  await v.p.reload({ waitUntil: 'networkidle' }); await v.p.waitForTimeout(3200)
  ok(v.meta.length === 0 && (await v.p.locator('.cnote').count()) === 0, '"No thanks" → never loaded, not asked again')
  await v.ctx.close()

  // visitor says OK
  v = await open()
  await v.p.waitForSelector('.cnote', { timeout: 6000 })
  await v.p.click('.cnote__ok'); await v.p.waitForTimeout(400)
  let q = await v.sent()
  ok(v.meta.some((u) => u.includes('fbevents.js')) && q.includes('init:000TEST000') && q.includes('track:PageView'), '"OK" → pixel loads, PageView: ' + q.join(' | '))
  await v.p.locator('#book .card').scrollIntoViewIfNeeded(); await v.p.waitForTimeout(400)
  await v.p.fill('input[name=date]', '2027-09-03'); await v.p.fill('input[name=name]', 'Test'); await v.p.fill('input[name=phone]', '0500000000')
  await v.p.click('.form__submit'); await v.p.waitForSelector('.done', { timeout: 6000 })
  q = await v.sent()
  ok(q.filter((x) => x === 'track:Lead').length === 1, 'form sent → one Lead event, no personal details in it: ' + q.join(' | '))
  await v.p.evaluate(() => { const a = document.querySelector('.done a[href*="wa.me"]'); a.addEventListener('click', (e) => e.preventDefault()); a.click() })
  ok((await v.sent()).includes('track:Contact'), 'WhatsApp tap → Contact event')
  // changes their mind on the privacy page
  await v.p.goto(PX + '/privacy.html', { waitUntil: 'load' })
  ok((await v.p.locator('#cookies').count()) === 1 && (await v.p.locator('[data-cookie-reset]').count()) === 3, 'privacy page explains the Meta cookie in the three languages')
  await v.p.screenshot({ path: OUT + 'm-privacy.png' })
  const before = v.meta.length
  await v.p.click('section[lang=en] [data-cookie-reset]')
  await v.p.waitForSelector('.cnote', { timeout: 9000 })
  ok(new URL(v.p.url()).pathname === '/' && v.meta.length === before && !(await v.p.evaluate(() => 'fbq' in window)),
    '"Ask me again" → answer forgotten: back on the site, asked again, pixel not loaded meanwhile')
  await v.ctx.close()
}

// ---------- stills for the record ----------
for (const lang of ['ar', 'en', 'he']) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 860 } })
  const p = await ctx.newPage()
  await p.goto(`${BASE}/?lang=${lang}`, { waitUntil: 'networkidle' }); await p.waitForTimeout(5300)
  await p.screenshot({ path: `${OUT}hero-${lang}.png` })
  await ctx.close()
}

await b.close()
for (const k of kids) { try { process.kill(-k.pid) } catch { /* already gone */ } } // whole process group (npx → vite)
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED')
process.exit(fails ? 1 : 0)
