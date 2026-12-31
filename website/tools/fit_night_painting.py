"""Fits the operator's regenerated night scene to the screen-time band.

Run:  python3 tools/fit_night_painting.py <source image> public/art/mock/moonlit.webp
Cuts off the cream wave painted into the bottom of the picture (the page draws its own) and
melts the first few rows into the band's sky. Nothing else is touched: no resampling, no sharpening.
"""
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
image = Image.open(src).convert('RGB')
pixels = np.asarray(image).astype(np.int64)
h, w, _ = pixels.shape
R, G, B = pixels[..., 0], pixels[..., 1], pixels[..., 2]
cream = (R > 232) & (G > 222) & (B > 200) & (np.abs(R - G) < 22)
rows = np.arange(h)[:, None]
solid = cream & (rows > h * 0.86)
run = np.zeros(w, dtype=np.int64)
for x in range(w):
    column = solid[:, x]
    below = np.where(column)[0]
    start = h
    for y in below:
        if column[y:min(h, y + 6)].all():
            start = y
            break
    run[x] = start
cut = int(run.min()) - 2
keep = pixels[:cut]
ramp = np.clip(np.arange(cut) / (cut * 0.05), 0, 1)
ramp = ramp * ramp * (3 - 2 * ramp)
alpha = np.broadcast_to((ramp * 255)[:, None], (cut, w))
Image.fromarray(np.dstack([keep, alpha]).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=92, alpha_quality=100, method=6)
top = keep[int(cut * 0.02)].mean(axis=0)
print('size', w, cut, 'cut at', round(cut / h, 4), 'sky at top', [int(v) for v in top], 'hex #%02x%02x%02x' % tuple(int(v) for v in top))
