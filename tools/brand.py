#!/usr/bin/env python3
"""v2 brand assets — the logo and the silk, taken from the owner's own artwork.

  logo  : media-originals/old-site-assets/brand/brand-name-logo.jpg  (gold foil on a white silk card, 2160²)
          → the gold is lifted off the silk into transparent WebP files:
            logo-lockup (mark + SARAB + AI PHOTOBOOTH) · logo-mark · logo-word · logo-tag
          The artwork is not redrawn: every pixel of gold is the original's.
  silk  : media-originals/old-site-assets/brand/final.jpg  (bottom band = pure silk, no type)
          → a pale pearl version for page backgrounds: silk-wide (landscape), silk-tall (phones)

Run from the repo root:  python3 -I tools/brand.py      (needs Pillow + numpy)
"""
from PIL import Image, ImageFilter
import numpy as np

OUT = 'src/assets/brand/'


def logo():
    im = Image.open('media-originals/old-site-assets/brand/brand-name-logo.jpg').convert('RGB')
    a = np.asarray(im).astype(np.float32) / 255.0
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / (mx + 1e-6)
    # gold is saturated, the silk is not → saturation becomes the alpha
    alpha = np.clip((sat - 0.28) / (0.48 - 0.28), 0, 1)
    keep = np.zeros_like(alpha)
    keep[500:1900, 250:1910] = 1  # drop the thin gold frame around the card
    alpha *= keep
    ys, xs = np.where(alpha > 0.5)
    # un-mix the pale ground from edge pixels so the edges stay gold on any background
    bg = np.array([0.975, 0.955, 0.93], dtype=np.float32)
    al = alpha[..., None]
    col = np.clip(np.where(al > 0.02, (a - (1 - al) * bg) / np.maximum(al, 0.02), a), 0, 1)
    rgba = Image.fromarray((np.dstack([col, alpha]) * 255).astype(np.uint8), 'RGBA')

    pad = 24
    oy = ys.min() - pad
    lock = rgba.crop((xs.min() - pad, oy, xs.max() + pad, ys.max() + pad))
    W = lock.size[0]

    # the three stacked pieces, found from the empty rows between them
    rows = (np.asarray(lock)[..., 3] > 128).sum(1)
    segs, on, start = [], False, 0
    for y, v in enumerate(rows):
        if v > 0 and not on:
            on, start = True, y
        if v == 0 and on:
            on = False
            segs.append((start, y))
    if on:
        segs.append((start, len(rows)))
    assert len(segs) == 3, f'expected mark / wordmark / tagline, found {len(segs)} bands'

    def piece(seg, p=14):
        c = lock.crop((0, seg[0] - p, W, seg[1] + p))
        cols = np.where(np.asarray(c)[..., 3].max(0) > 40)[0]
        return c.crop((cols.min() - p, 0, cols.max() + p, c.size[1]))

    def save(img, name, w):
        h = round(img.size[1] * w / img.size[0])
        img.resize((w, h), Image.LANCZOS).save(OUT + name, 'WEBP', quality=92, method=6, alpha_quality=95)
        print(f'{name:18} {w}x{h}')

    save(lock, 'logo-lockup.webp', 760)
    save(piece(segs[0]), 'logo-mark.webp', 300)
    save(piece(segs[1]), 'logo-word.webp', 520)
    save(piece(segs[2]), 'logo-tag.webp', 520)


def silk():
    f = Image.open('media-originals/old-site-assets/brand/final.jpg').convert('RGB')
    strip = f.crop((14, 2372, 2146, 3226))  # below the phone number: silk only
    a = np.asarray(strip).astype(np.float32) / 255.0
    lum = (a * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
    d = lum - lum.mean()
    d = np.where(d < 0, d * 0.62, d * 1.25)  # soften dark creases, keep the sheen
    pearl = np.array([0.975, 0.957, 0.928], dtype=np.float32)
    # shadows fall toward champagne (less blue), highlights toward white
    out = np.clip(pearl + d * np.array([0.95, 1.12, 1.62], dtype=np.float32), 0, 1)
    img = Image.fromarray((out * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))
    w, h = img.size
    img.resize((1920, round(h * 1920 / w)), Image.LANCZOS).save(OUT + 'silk-wide.webp', 'WEBP', quality=74, method=6)
    tall = img.rotate(90, expand=True)
    tw, th = tall.size
    tall.resize((900, round(th * 900 / tw)), Image.LANCZOS).save(OUT + 'silk-tall.webp', 'WEBP', quality=72, method=6)
    print('silk-wide.webp / silk-tall.webp')


if __name__ == '__main__':
    logo()
    silk()
