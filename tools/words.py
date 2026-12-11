#!/usr/bin/env python3
"""
v2 asset pipeline — client messages ("In their words", src/sections/Words.jsx).

Source: media-originals/feedback/ — the owner's own screenshots of WhatsApp messages
clients sent him after their events (added 2026-12-06). They are local originals,
gitignored, never deployed. What each one says: docs/ASSET-ANALYSIS.md §9.8.

What this does, and nothing more: lifts the message bubbles off the chat wallpaper so they
sit on the page's paper, and scales them down. The words, emoji, time stamps and the little
reaction heart are the screenshot's own pixels — nothing is retyped, recoloured or redrawn.

PRIVACY — the rule for this folder: a screenshot goes on the site only if it shows no
client name, no phone number and no profile photo. The fourteen below are message bubbles
only. `Screenshot_20261113_111638` is deliberately NOT listed: it is the whole conversation
and a client's phone number is visible in it (its first message is w12, cropped by the owner).
Before adding a new screenshot, look at it.

Run from the repo root:  python3 -I tools/words.py      (needs Pillow + numpy + scipy)
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

SRC = Path('media-originals/feedback')
OUT = Path('src/assets/words')

# id → (screenshot time stamp in the file name, rows to keep or None for all).
# Rows are cut only to leave out what is not the client's message: the owner's own
# reply bubble (w08) and the phone's typing bar (w01).
ITEMS = {
    'w01': ('20260903_170315', (30, 392)),
    'w02': ('20260924_133902', None),
    'w03': ('20261011_111940', None),
    'w04': ('20261011_112159', None),
    'w05': ('20261014_101921', None),
    'w06': ('20261014_101938', None),
    'w07': ('20261021_112440', None),
    'w08': ('20261024_122551', (0, 462)),
    'w09': ('20261024_122654', None),
    'w10': ('20261029_162403', None),
    'w11': ('20261105_090447', None),
    'w12': ('20261113_111710', None),
    'w13': ('20261118_191835', None),
    'w14': ('20261203_122027', None),
}

SCALE = 2 / 3      # 1440-px phone screenshots → 960: twice the size they are shown at
FULL = 1166        # width of a full-width bubble in the screenshots (source px)
RADIUS = 38        # a bubble's corner radius in the screenshots (source px)


def edge(first, lo, hi):
    """Where an edge really is: the median over the straight middle of that side, so a
    doodle touching the bubble, its little tail or the reaction chip can't move it."""
    mid = first[lo:hi] if hi - lo >= 8 else first
    return int(np.median(mid))


def bubbles(rgb):
    """Alpha mask of the message bubbles (+ the reaction chip) — everything but wallpaper.

    The wallpaper's doodles are thin lines of nearly the bubble's tone, so a colour cut-out
    leaves ragged edges. Instead each bubble is FOUND by tone and then DRAWN as what it is —
    a rounded rectangle on its own four edges — which gives clean edges and loses nothing:
    every pixel inside is still the screenshot's. (Where the owner's crop cut through a
    bubble, that side simply gets the same rounded corners as the others.)
    """
    a = np.asarray(rgb).astype(np.int16)
    lum = (a[..., 0] * 3 + a[..., 1] * 6 + a[..., 2]) // 10
    solid = lum > 27                                   # wallpaper ≈ 16, bubble ≈ 37, text ≈ 240
    opened = ndi.binary_opening(solid, structure=ndi.generate_binary_structure(2, 1), iterations=9)
    lab, _ = ndi.label(opened)
    h, w = solid.shape
    body = Image.new('L', (w, h), 0)
    chips = Image.new('L', (w, h), 0)
    ring = Image.new('L', (w, h), 0)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        part = lab[sl] == i
        area = int(part.sum())
        if area < 4000:
            continue                                   # a doodle
        ph, pw = part.shape
        r = min(RADIUS, pw // 2, ph // 2)
        x0 = sl[1].start + edge(part.argmax(axis=1), r, ph - r)
        x1 = sl[1].start + pw - edge(part[:, ::-1].argmax(axis=1), r, ph - r)
        y0 = sl[0].start + edge(part.argmax(axis=0), r, pw - r)
        y1 = sl[0].start + ph - edge(part[::-1, :].argmax(axis=0), r, pw - r)
        if area < 15000:                               # the reaction chip (≈ 105 × 85 px): a pill
            rr = min(x1 - x0, y1 - y0) // 2
            ImageDraw.Draw(chips).rounded_rectangle((x0 + 1, y0 + 1, x1 - 2, y1 - 2), radius=rr, fill=255)
            # WhatsApp draws it with a thin gap around it where it sits on the bubble
            ImageDraw.Draw(ring).rounded_rectangle((x0 - 5, y0 - 5, x1 + 4, y1 + 4), radius=rr + 5, fill=255)
        else:
            ImageDraw.Draw(body).rounded_rectangle((x0 + 1, y0 + 1, x1 - 2, y1 - 2), radius=r, fill=255)
    body, chips, ring = (np.asarray(m) > 0 for m in (body, chips, ring))
    return (body & ~ring) | chips


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.webp'):
        old.unlink()
    meta = {}
    for wid, (stamp, rows) in ITEMS.items():
        files = list(SRC.glob(f'Screenshot_{stamp}_*.jpg'))
        assert len(files) == 1, f'expected exactly one screenshot for {wid} ({stamp})'
        im = Image.open(files[0]).convert('RGB')
        if rows:
            im = im.crop((0, rows[0], im.width, rows[1]))
        mask = bubbles(im)
        ys, xs = np.where(mask)
        box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        im, mask = im.crop(box), mask[box[1]:box[3], box[0]:box[2]]
        alpha = ndi.gaussian_filter(mask.astype(np.float32), 0.9)          # soft edge
        rgba = np.dstack([np.asarray(im), (alpha * 255).astype(np.uint8)])
        out = Image.fromarray(rgba, 'RGBA')
        size = (round(out.width * SCALE), round(out.height * SCALE))
        out = out.resize(size, Image.LANCZOS)
        out.save(OUT / f'{wid}.webp', quality=84, method=6, exact=False)
        # `fill` = how much of a full-width bubble this one takes, so every message is shown
        # at the same text size (a short line stays a short bubble).
        meta[wid] = {'w': size[0], 'h': size[1], 'fill': round(min(1, im.width / FULL), 3)}
        print(wid, stamp, size, f"{(OUT / f'{wid}.webp').stat().st_size // 1024} kB", meta[wid]['fill'])
    (OUT / 'meta.json').write_text(json.dumps(meta, indent=2) + '\n')


if __name__ == '__main__':
    main()
