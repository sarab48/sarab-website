import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { copyFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))

// VITE_PREVIEW=1 → a private review copy (tools/preview.sh), see `reviewCopy` below.
const PREVIEW = process.env.VITE_PREVIEW === '1'

/*
  SARAB — the public site (redesign v2, live since 2026-12-11; docs/08-REDESIGN-V2.md).
  `npm run build` → dist/ = what `wrangler pages deploy dist` publishes, together with
  functions/. `public/` is copied as is: the office dashboard (public/office/), the privacy
  page, the icons and the link-preview image.
*/

/*
  A private review copy — a separate, unlisted address for the owner to look at a change
  away from home. It must carry NOTHING but the page:
    - `public/` is not copied (it holds the office dashboard's files) — only the icon files;
    - search engines and crawlers are told to stay out (`_headers`, `robots.txt`).
  The form and the visit counter are switched off for it in src/config.js (`preview`).
*/
const reviewCopy = () => {
  let cfg
  return {
    name: 'sarab-review-copy',
    configResolved(c) { cfg = c },
    closeBundle() {
      if (!PREVIEW || cfg.command !== 'build') return
      const out = resolve(cfg.root, cfg.build.outDir)
      for (const f of ['favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'og-brand.jpg', 'privacy.html']) {
        copyFileSync(here(`./public/${f}`), resolve(out, f))
      }
      writeFileSync(resolve(out, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n')
      writeFileSync(resolve(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
    },
  }
}

export default defineConfig({
  root: here('.'),
  publicDir: PREVIEW ? false : here('./public'),
  plugins: [react(), reviewCopy()],
  // 5180: the port the owner's computer lets his phone reach on the home network.
  server: { host: true, port: 5180, strictPort: true },
  preview: { host: true, port: 5181 },
  build: {
    outDir: here('./dist'),
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0, // never inline media; keep assets cacheable
  },
})
