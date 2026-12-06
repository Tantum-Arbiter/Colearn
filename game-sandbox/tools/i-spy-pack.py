#!/usr/bin/env python3
"""Generate concepts/popular-games/packs/i-spy: "I Spy" as a full experience pack for the
app's place engine — a whole round of the game, not a single beat. Olly the Owl spies a
colour from his branch; the child hunts the dusk garden for it and pops it in the spy
basket. Youngest band names the thing itself, middle band calls the colour, oldest gets
riddles and finishes by finding TWO blues. Art is generated for both crops; sounds are
borrowed from the bundled wombat pack. Prompt keys are literal English on purpose: a
served dev pack shows them as written, and a graduating pack gets real i18n keys then
(and its own bridges entry — it borrows the counting one meanwhile).

    python3 tools/i-spy-pack.py
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
COLEARN = os.path.join(HERE, '..', '..')
OUT = os.path.join(HERE, '..', 'concepts', 'popular-games', 'packs', 'i-spy')
WOMBAT_SOUNDS = os.path.join(COLEARN, 'grow-with-freya', 'assets', 'packs', 'wombat-picnic', 'sounds')

SS = 2  # supersample for smooth edges

SKY_TOP, SKY_BOTTOM = (24, 22, 64), (168, 98, 86)
MOON = (255, 243, 214)
HEDGE, HEDGE_DARK = (44, 82, 70), (34, 64, 56)
TRUNK, CANOPY, CANOPY_DARK = (94, 66, 50), (40, 76, 64), (32, 62, 54)
LAWN, LAWN_DARK = (50, 86, 68), (42, 72, 58)
SOIL = (76, 56, 46)
TULIP = (196, 128, 128)
WICKER, WICKER_DARK = (170, 124, 72), (126, 88, 52)
OWL_BODY, OWL_DARK, OWL_BELLY = (142, 104, 76), (108, 78, 58), (236, 218, 186)
BALL_RED, KITE_YELLOW = (216, 76, 70), (240, 198, 76)
FROG_GREEN, FROG_DARK = (104, 174, 94), (76, 136, 70)
BUTTERFLY_BLUE, CUP_BLUE = (104, 154, 226), (88, 132, 212)
FLOWER_PURPLE, STEM = (162, 108, 198), (70, 118, 78)
INK = (38, 34, 62)
CREAM = (255, 246, 227)


def canvas(w, h):
    img = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img, 'RGBA')


def save(img, *parts):
    path = os.path.join(OUT, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.resize((img.width // SS, img.height // SS), Image.LANCZOS).save(path, quality=88)


# --- painters (local coords, supersampled) --------------------------------------------

def paint_sky(w, h):
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        row = tuple(int(SKY_TOP[c] + (SKY_BOTTOM[c] - SKY_TOP[c]) * (t ** 1.4)) for c in range(3))
        for x in range(w):
            px[x, y] = row
    d = ImageDraw.Draw(img, 'RGBA')
    # a thin crescent, high in the dusk
    mx, my, mr = w * 0.2, h * 0.15, min(w, h) * 0.06
    d.ellipse([mx - mr * 1.6, my - mr * 1.6, mx + mr * 1.6, my + mr * 1.6], fill=(*MOON, 22))
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=MOON)
    bite = tuple(int(SKY_TOP[c] + (SKY_BOTTOM[c] - SKY_TOP[c]) * ((my / h) ** 1.4)) for c in range(3))
    d.ellipse([mx - mr * 0.55, my - mr * 1.05, mx + mr * 1.45, my + mr * 0.95], fill=bite)
    # dusk cloud streaks catching the last light
    for cx, cy, cw in [(w * 0.62, h * 0.3, w * 0.16), (w * 0.56, h * 0.33, w * 0.1), (w * 0.3, h * 0.42, w * 0.12), (w * 0.36, h * 0.445, w * 0.07), (w * 0.82, h * 0.48, w * 0.1)]:
        d.ellipse([cx - cw, cy - cw * 0.045, cx + cw, cy + cw * 0.045], fill=(224, 150, 128, 60))
    return img


def paint_stars(w, h, seed):
    import random
    rng = random.Random(seed)
    img, d = canvas(w // SS, h // SS)
    for _ in range(18):
        x, y = rng.randint(0, w - 1), rng.randint(0, h - 1)
        r = rng.choice([2, 2, 3]) * SS
        d.ellipse([x - r, y - r, x + r, y + r], fill=(*CREAM, rng.randint(90, 180)))
    return img


def paint_hedge(w, h):
    img, d = canvas(w // SS, h // SS)
    d.rectangle([0, h * 0.45, w, h], fill=HEDGE)
    for k in range(9):
        cx = w * (k / 8)
        r = w * (0.075 + 0.02 * (k % 3))
        d.ellipse([cx - r, h * 0.45 - r, cx + r, h * 0.45 + r], fill=HEDGE)
    for k in range(10):
        cx = w * (0.05 + k * 0.1)
        d.ellipse([cx - w * 0.012, h * 0.55, cx + w * 0.012, h * 0.92], fill=(*HEDGE_DARK, 110))
    return img


def paint_tree(w, h):
    img, d = canvas(w // SS, h // SS)
    # trunk, rooted low
    d.polygon([(w * 0.5, h), (w * 0.44, h * 0.98), (w * 0.47, h * 0.5), (w * 0.44, h * 0.3), (w * 0.56, h * 0.3), (w * 0.55, h * 0.5), (w * 0.6, h * 0.98)], fill=TRUNK)
    # the owl's branch, jutting left
    d.line([w * 0.47, h * 0.56, w * 0.04, h * 0.545], fill=TRUNK, width=int(h * 0.028))
    d.ellipse([w * 0.0, h * 0.5, w * 0.1, h * 0.58], fill=(*CANOPY_DARK, 220))
    # canopy
    for cx, cy, r in [(0.5, 0.2, 0.34), (0.26, 0.3, 0.24), (0.76, 0.3, 0.26), (0.5, 0.4, 0.3)]:
        d.ellipse([w * (cx - r), h * (cy - r * 0.8), w * (cx + r), h * (cy + r * 0.8)], fill=CANOPY)
    for cx, cy, r in [(0.36, 0.38, 0.14), (0.66, 0.42, 0.13)]:
        d.ellipse([w * (cx - r), h * (cy - r * 0.8), w * (cx + r), h * (cy + r * 0.8)], fill=(*CANOPY_DARK, 60))
    return img


def paint_ground(w, h):
    img, d = canvas(w // SS, h // SS)
    d.ellipse([-w * 0.25, -h * 0.3, w * 1.25, h * 1.5], fill=LAWN)
    d.rectangle([0, h * 0.35, w, h], fill=LAWN)
    for k, (rx, ry, rw) in enumerate([(0.24, 0.4, 0.2), (0.6, 0.55, 0.26), (0.84, 0.3, 0.16)]):
        d.arc([w * (rx - rw), h * (ry - 0.1), w * (rx + rw), h * (ry + 0.12)], 10, 170, fill=(*LAWN_DARK, 160), width=2 * SS)
    for dx, dy in [(0.12, 0.62), (0.4, 0.3), (0.55, 0.75), (0.9, 0.6), (0.72, 0.25)]:
        d.ellipse([w * dx - 3 * SS, h * dy - 3 * SS, w * dx + 3 * SS, h * dy + 3 * SS], fill=(*CREAM, 150))
    return img


def paint_flowerbed(w, h):
    img, d = canvas(w // SS, h // SS)
    d.rounded_rectangle([0, h * 0.42, w, h], radius=h * 0.2, fill=SOIL)
    for k in range(5):
        x = w * (0.12 + k * 0.19)
        top = h * (0.12 + 0.08 * (k % 2))
        d.line([x, h * 0.55, x, top + h * 0.12], fill=STEM, width=2 * SS)
        d.ellipse([x - w * 0.035, top, x + w * 0.035, top + h * 0.22], fill=(*TULIP, 235))
    return img


def paint_basket(w, h, sparkle):
    img, d = canvas(w // SS, h // SS)
    # bowl
    d.polygon([(w * 0.06, h * 0.4), (w * 0.94, h * 0.4), (w * 0.82, h * 0.95), (w * 0.18, h * 0.95)], fill=WICKER)
    for k in range(3):
        y = h * (0.52 + k * 0.14)
        inset = w * (0.09 + k * 0.03)
        d.arc([inset, y - h * 0.05, w - inset, y + h * 0.08], 10, 170, fill=(*WICKER_DARK, 220), width=2 * SS)
    # rim and handle
    d.rounded_rectangle([w * 0.04, h * 0.34, w * 0.96, h * 0.46], radius=h * 0.06, fill=WICKER_DARK)
    d.arc([w * 0.3, h * 0.02, w * 0.7, h * 0.56], 180, 360, fill=WICKER_DARK, width=int(h * 0.05))
    if sparkle:
        for sx, sy, r in [(0.16, 0.16, 0.1), (0.85, 0.1, 0.08), (0.55, 0.0, 0.07), (0.95, 0.4, 0.06)]:
            x, y, s = w * sx, h * (sy + 0.1), w * r
            d.line([x - s, y, x + s, y], fill=(*CREAM, 235), width=2 * SS)
            d.line([x, y - s, x, y + s], fill=(*CREAM, 235), width=2 * SS)
            d.ellipse([x - s * 0.2, y - s * 0.2, x + s * 0.2, y + s * 0.2], fill=CREAM)
    return img


def paint_owl(w, h, spying):
    img, d = canvas(w // SS, h // SS)
    s = min(w, h)
    cx, by = w * 0.5, h * 0.62
    # wings: folded at rest, thrown up mid-hoo when spying
    for flip in (-1, 1):
        wx = cx + flip * s * 0.3
        if spying:
            d.ellipse([wx - s * 0.1, by - s * 0.42, wx + s * 0.1, by - s * 0.02], fill=OWL_DARK)
        else:
            d.ellipse([wx - s * 0.1, by - s * 0.22, wx + s * 0.1, by + s * 0.22], fill=OWL_DARK)
    # body and belly
    d.ellipse([cx - s * 0.28, by - s * 0.3, cx + s * 0.28, by + s * 0.34], fill=OWL_BODY)
    d.ellipse([cx - s * 0.17, by - s * 0.12, cx + s * 0.17, by + s * 0.28], fill=OWL_BELLY)
    for k in range(3):
        y = by + s * (0.0 + k * 0.09)
        d.arc([cx - s * 0.12, y - s * 0.04, cx + s * 0.12, y + s * 0.05], 10, 170, fill=(*OWL_BODY, 180), width=2 * SS)
    # head with ear tufts
    hy = by - s * 0.36
    d.polygon([(cx - s * 0.2, hy - s * 0.1), (cx - s * 0.26, hy - s * 0.3), (cx - s * 0.08, hy - s * 0.16)], fill=OWL_BODY)
    d.polygon([(cx + s * 0.2, hy - s * 0.1), (cx + s * 0.26, hy - s * 0.3), (cx + s * 0.08, hy - s * 0.16)], fill=OWL_BODY)
    d.ellipse([cx - s * 0.24, hy - s * 0.22, cx + s * 0.24, hy + s * 0.2], fill=OWL_BODY)
    # the big spy eyes, wider still mid-spy
    er = s * (0.105 if spying else 0.09)
    for flip in (-1, 1):
        ex = cx + flip * s * 0.1
        d.ellipse([ex - er, hy - er, ex + er, hy + er], fill=CREAM)
        d.ellipse([ex - er * 0.45, hy - er * 0.45, ex + er * 0.45, hy + er * 0.45], fill=INK)
        d.ellipse([ex + er * 0.05, hy - er * 0.4, ex + er * 0.35, hy - er * 0.1], fill=CREAM)
    d.polygon([(cx - s * 0.035, hy + s * 0.04), (cx + s * 0.035, hy + s * 0.04), (cx, hy + s * 0.12)], fill=(206, 128, 54))
    # feet on the branch
    for flip in (-1, 1):
        fx = cx + flip * s * 0.1
        d.line([fx, by + s * 0.3, fx, by + s * 0.38], fill=(206, 128, 54), width=2 * SS)
    return img


def paint_ball(size):
    img, d = canvas(size, size)
    w = h = size * SS
    d.ellipse([w * 0.08, h * 0.08, w * 0.92, h * 0.92], fill=BALL_RED)
    d.pieslice([w * 0.08, h * 0.08, w * 0.92, h * 0.92], 200, 340, fill=CREAM)
    d.ellipse([w * 0.2, h * 0.2, w * 0.8, h * 0.8], fill=BALL_RED)
    d.ellipse([w * 0.26, h * 0.2, w * 0.44, h * 0.36], fill=(255, 255, 255, 110))
    return img


def paint_kite(w, h):
    img, d = canvas(w // SS, h // SS)
    top, cross, low = h * 0.04, h * 0.3, h * 0.62
    d.polygon([(w * 0.5, top), (w * 0.86, cross), (w * 0.5, low), (w * 0.14, cross)], fill=KITE_YELLOW)
    d.line([w * 0.5, top, w * 0.5, low], fill=(*INK, 160), width=2 * SS)
    d.line([w * 0.14, cross, w * 0.86, cross], fill=(*INK, 160), width=2 * SS)
    # a wavy tail hanging from the kite's tip, bows threaded on it
    tail = [(w * 0.5, low), (w * 0.4, h * 0.72), (w * 0.56, h * 0.82), (w * 0.44, h * 0.94)]
    d.line(tail, fill=(*CREAM, 220), width=2 * SS, joint='curve')
    for bx, by in tail[1:]:
        d.polygon([(bx - w * 0.07, by - h * 0.025), (bx, by), (bx - w * 0.07, by + h * 0.025)], fill=BALL_RED)
        d.polygon([(bx + w * 0.07, by - h * 0.025), (bx, by), (bx + w * 0.07, by + h * 0.025)], fill=BALL_RED)
    return img


def paint_frog(w, h):
    img, d = canvas(w // SS, h // SS)
    d.ellipse([w * 0.1, h * 0.3, w * 0.9, h * 0.95], fill=FROG_GREEN)
    for flip, ex in ((-1, 0.32), (1, 0.68)):
        d.ellipse([w * ex - w * 0.14, h * 0.08, w * ex + w * 0.14, h * 0.42], fill=FROG_GREEN)
        d.ellipse([w * ex - w * 0.07, h * 0.14, w * ex + w * 0.07, h * 0.32], fill=CREAM)
        d.ellipse([w * ex - w * 0.03, h * 0.18, w * ex + w * 0.03, h * 0.27], fill=INK)
    d.arc([w * 0.3, h * 0.5, w * 0.7, h * 0.78], 10, 170, fill=INK, width=2 * SS)
    for flip in (-1, 1):
        fx = w * 0.5 + flip * w * 0.34
        d.ellipse([fx - w * 0.12, h * 0.78, fx + w * 0.12, h * 0.98], fill=FROG_DARK)
    return img


def paint_butterfly(w, h):
    img, d = canvas(w // SS, h // SS)
    for flip in (-1, 1):
        cx = w * 0.5 + flip * w * 0.21
        d.ellipse([cx - w * 0.21, h * 0.04, cx + w * 0.21, h * 0.55], fill=BUTTERFLY_BLUE)
        d.ellipse([cx - w * 0.16, h * 0.5, cx + w * 0.16, h * 0.9], fill=(*BUTTERFLY_BLUE, 200))
        d.ellipse([cx - w * 0.07, h * 0.2, cx + w * 0.07, h * 0.36], fill=(*CREAM, 190))
    d.ellipse([w * 0.46, h * 0.16, w * 0.54, h * 0.78], fill=INK)
    for flip in (-1, 1):
        d.arc([w * 0.5 + (flip - 1) * w * 0.07, h * 0.0, w * 0.5 + (flip + 1) * w * 0.07, h * 0.2], 200 if flip < 0 else 280, 340 if flip < 0 else 60, fill=INK, width=2 * SS)
    return img


def paint_cup(w, h):
    img, d = canvas(w // SS, h // SS)
    d.polygon([(w * 0.14, h * 0.18), (w * 0.78, h * 0.18), (w * 0.7, h * 0.92), (w * 0.22, h * 0.92)], fill=CUP_BLUE)
    d.rounded_rectangle([w * 0.1, h * 0.12, w * 0.82, h * 0.26], radius=h * 0.06, fill=(*CUP_BLUE, 255))
    d.rectangle([w * 0.17, h * 0.42, w * 0.76, h * 0.56], fill=(*CREAM, 200))
    d.arc([w * 0.68, h * 0.3, w * 0.98, h * 0.7], 270, 90, fill=CUP_BLUE, width=int(w * 0.07))
    return img


def paint_flower(w, h):
    img, d = canvas(w // SS, h // SS)
    d.line([w * 0.5, h * 0.4, w * 0.5, h * 0.98], fill=STEM, width=int(w * 0.07))
    d.ellipse([w * 0.5, h * 0.66, w * 0.82, h * 0.8], fill=STEM)
    d.ellipse([w * 0.18, h * 0.58, w * 0.5, h * 0.72], fill=STEM)
    cx, cy, pr = w * 0.5, h * 0.26, w * 0.2
    for k in range(6):
        import math
        a = math.radians(k * 60)
        px, py = cx + math.cos(a) * pr * 1.15, cy + math.sin(a) * pr * 1.15
        d.ellipse([px - pr * 0.75, py - pr * 0.75, px + pr * 0.75, py + pr * 0.75], fill=FLOWER_PURPLE)
    d.ellipse([cx - pr * 0.5, cy - pr * 0.5, cx + pr * 0.5, cy + pr * 0.5], fill=KITE_YELLOW)
    return img


def paint_clear():
    return Image.new('RGBA', (8, 8), (0, 0, 0, 0))


def paint_cover(w, h):
    sky = paint_sky(w * SS, h * SS).convert('RGBA')
    d = ImageDraw.Draw(sky, 'RGBA')
    d.rectangle([0, h * SS * 0.72, w * SS, h * SS], fill=LAWN)
    owl = paint_owl(int(w * 0.42) * SS, int(h * 0.5) * SS, spying=True)
    sky.paste(owl, (int(w * SS * 0.29), int(h * SS * 0.3)), owl)
    ball = paint_ball(int(w * 0.16))
    sky.paste(ball, (int(w * SS * 0.1), int(h * SS * 0.76)), ball)
    flower = paint_flower(int(w * 0.14) * SS, int(h * 0.2) * SS)
    sky.paste(flower, (int(w * SS * 0.78), int(h * SS * 0.68)), flower)
    return sky


# --- the scene, per crop ---------------------------------------------------------------
# Frames are in art-space pixels; the engine scales the whole scene to the screen.

def layout_tablet():
    return {
        'width': 1448, 'height': 1086,
        'sky': {'x': 0, 'y': 0, 'w': 1448, 'h': 1086},
        'stars': {'x': 60, 'y': 20, 'w': 1320, 'h': 260},
        'hedge': {'x': 0, 'y': 430, 'w': 1448, 'h': 200},
        'ground': {'x': 0, 'y': 600, 'w': 1448, 'h': 486},
        'flowerbed': {'x': 40, 'y': 880, 'w': 520, 'h': 130},
        'tree': {'x': 980, 'y': 120, 'w': 468, 'h': 640},
        'basket': {'x': 560, 'y': 840, 'w': 440, 'h': 200},
        'owl': {'x': 1020, 'y': 300, 'w': 150, 'h': 170},
        'zone': {'x': 580, 'y': 850, 'w': 400, 'h': 120},
        'starts': {
            'ball': {'x': 150, 'y': 640, 'w': 95, 'h': 95},
            'kite': {'x': 1180, 'y': 180, 'w': 130, 'h': 150},
            'frog': {'x': 760, 'y': 700, 'w': 95, 'h': 85},
            'butterfly': {'x': 340, 'y': 790, 'w': 100, 'h': 85},
            'cup': {'x': 1250, 'y': 860, 'w': 90, 'h': 95},
            'flower': {'x': 120, 'y': 850, 'w': 90, 'h': 120},
        },
    }


def layout_phone():
    return {
        'width': 1086, 'height': 1448,
        'sky': {'x': 0, 'y': 0, 'w': 1086, 'h': 1448},
        'stars': {'x': 40, 'y': 30, 'w': 1000, 'h': 260},
        'hedge': {'x': 0, 'y': 560, 'w': 1086, 'h': 180},
        'ground': {'x': 0, 'y': 720, 'w': 1086, 'h': 728},
        'flowerbed': {'x': 30, 'y': 1150, 'w': 450, 'h': 140},
        'tree': {'x': 680, 'y': 260, 'w': 406, 'h': 640},
        'basket': {'x': 330, 'y': 950, 'w': 460, 'h': 200},
        'owl': {'x': 730, 'y': 446, 'w': 140, 'h': 160},
        'zone': {'x': 350, 'y': 960, 'w': 420, 'h': 110},
        'starts': {
            'ball': {'x': 90, 'y': 770, 'w': 92, 'h': 92},
            'kite': {'x': 850, 'y': 300, 'w': 120, 'h': 140},
            'frog': {'x': 560, 'y': 800, 'w': 92, 'h': 82},
            'butterfly': {'x': 200, 'y': 1000, 'w': 95, 'h': 80},
            'cup': {'x': 900, 'y': 1000, 'w': 88, 'h': 92},
            'flower': {'x': 95, 'y': 1130, 'w': 88, 'h': 118},
        },
    }


def art_for(crop, lay):
    base = f'art/{crop}'
    save(paint_sky(lay['sky']['w'], lay['sky']['h']).convert('RGBA'), base, 'sky.webp')
    save(paint_stars(lay['stars']['w'] * SS, lay['stars']['h'] * SS, 7), base, 'stars.webp')
    save(paint_hedge(lay['hedge']['w'] * SS, lay['hedge']['h'] * SS), base, 'hedge.webp')
    save(paint_ground(lay['ground']['w'] * SS, lay['ground']['h'] * SS), base, 'ground.webp')
    save(paint_flowerbed(lay['flowerbed']['w'] * SS, lay['flowerbed']['h'] * SS), base, 'flowerbed.webp')
    save(paint_tree(lay['tree']['w'] * SS, lay['tree']['h'] * SS), base, 'tree.webp')
    save(paint_basket(lay['basket']['w'] * SS, lay['basket']['h'] * SS, sparkle=False), base, 'basket.webp')
    save(paint_basket(lay['basket']['w'] * SS, lay['basket']['h'] * SS, sparkle=True), base, 'basket-sparkle.webp')
    save(paint_owl(lay['owl']['w'] * SS, lay['owl']['h'] * SS, spying=False), base, 'owl.webp')
    save(paint_owl(lay['owl']['w'] * SS, lay['owl']['h'] * SS, spying=True), base, 'owl-spying.webp')
    save(paint_ball(200), base, 'ball.webp')
    save(paint_kite(240 * SS, 280 * SS), base, 'kite.webp')
    save(paint_frog(220 * SS, 200 * SS), base, 'frog.webp')
    save(paint_butterfly(220 * SS, 190 * SS), base, 'butterfly.webp')
    save(paint_cup(200 * SS, 210 * SS), base, 'cup.webp')
    save(paint_flower(190 * SS, 250 * SS), base, 'flower.webp')
    save(paint_clear(), base, 'clear.webp')

    def layer(id, file, frame, z, clock=None):
        made = {'id': id, 'file': f'{base}/{file}', 'frame': frame, 'z': z}
        if clock:
            made['clock'] = clock
        return made

    sprite = {'x': 0, 'y': 0, 'w': 100, 'h': 100}
    return {
        'width': lay['width'],
        'height': lay['height'],
        'sky': '#181a48',
        'layers': [
            layer('sky', 'sky.webp', lay['sky'], 0),
            layer('stars', 'stars.webp', lay['stars'], 1, 'twinkle'),
            layer('hedge', 'hedge.webp', lay['hedge'], 2),
            layer('ground', 'ground.webp', lay['ground'], 3),
            layer('flowerbed', 'flowerbed.webp', lay['flowerbed'], 4),
            layer('tree', 'tree.webp', lay['tree'], 5),
            layer('basket', 'basket.webp', lay['basket'], 6),
            layer('basket-sparkle', 'basket-sparkle.webp', lay['basket'], 6),
            layer('owl', 'owl.webp', lay['owl'], 7),
            layer('owl-spying', 'owl-spying.webp', lay['owl'], 7),
            layer('ball', 'ball.webp', sprite, 8),
            layer('kite', 'kite.webp', sprite, 8),
            layer('frog', 'frog.webp', sprite, 8),
            layer('butterfly', 'butterfly.webp', sprite, 8),
            layer('cup', 'cup.webp', sprite, 8),
            layer('flower', 'flower.webp', sprite, 8),
        ],
        'starts': lay['starts'],
        'zones': {'basket': lay['zone']},
    }


# --- a round of I Spy as a mission -----------------------------------------------------

def stages(seq):
    """Cumulative goals: each stage keeps every earlier find, so the count badge
    counts the whole basket and an early find skips its verse gracefully."""
    goal = {}
    made = []
    for kind, need, prompt in seq:
        goal = {**goal, kind: need}
        made.append({'goal': dict(goal), 'promptKey': prompt})
    return made


THINGS = [
    ('ball', 'red', 'A red ball'),
    ('kite', 'yellow', 'A yellow kite'),
    ('frog', 'green', 'A green frog'),
    ('butterfly', 'blue', 'A blue butterfly'),
    ('cup', 'blue', 'A blue cup'),
    ('flower', 'purple', 'A purple flower'),
]


def manifest(art):
    things = [
        {
            'id': id,
            'kind': kind,
            'labelKey': label,
            'layerByState': {'waiting': id},
            'initial': 'waiting',
            'placeable': {'zones': ['basket']},
        }
        for id, kind, label in THINGS
    ]
    finale = [
        {'set': 'basket-art', 'state': 'sparkle'},
        {'set': 'owl', 'state': 'spying'},
        {'play': 'tada'},
        {'react': 'cheer'},
        {'complete': True},
    ]

    return {
        'id': 'i-spy',
        'version': 1,
        'checksum': 'dev',
        'engine': 'place',
        'world': 'garden',
        'minAppVersion': '1.0.0',
        'cover': 'cover.webp',
        'art': art,
        'host': {
            'objectId': 'owl',
            'reactions': {
                'hoot': {'move': 'bob', 'ms': 480, 'sound': 'hum'},
                'found': {'move': 'nod', 'ms': 460, 'sound': 'chime'},
                'wonder': {'move': 'turn', 'ms': 520, 'sound': 'bloop'},
                'cheer': {'move': 'cheer', 'ms': 900, 'sound': 'chime'},
            },
        },
        'objects': [
            {'id': 'owl', 'labelKey': 'Olly the Owl', 'layerByState': {'idle': 'owl', 'spying': 'owl-spying'}, 'initial': 'idle'},
            {'id': 'basket-art', 'labelKey': 'The spy basket', 'layerByState': {'plain': 'basket', 'sparkle': 'basket-sparkle'}, 'initial': 'plain'},
            *things,
        ],
        'zones': [{'id': 'basket', 'labelKey': 'The spy basket', 'accepts': ['red', 'yellow', 'green', 'blue', 'purple'], 'capacity': 6}],
        'rules': [
            {'when': {'tap': 'owl'}, 'then': [{'react': 'hoot'}]},
            {'when': {'hold': 'owl', 'ms': 500}, 'then': [{'react': 'cheer'}]},
            {'when': {'dropInto': {'zone': 'basket'}}, 'then': [{'play': 'pop'}]},
            {'when': {'refused': True}, 'then': [{'react': 'wonder'}]},
        ],
        'missions': [
            {
                'id': 'a-round',
                'titleKey': 'I Spy',
                'aimKey': 'Spy each colour hiding in the garden and pop it in the basket.',
                'promptKey': 'I spy, with my little eye…',
                'grownUpKey': 'Say the rhyme together — "I spy, with my little eye…" — and let your child hunt the garden. Name each colour as it lands in the basket.',
                'byAge': {
                    '1-2': {
                        'gesture': 'tap',
                        'stages': stages([
                            ('red', 1, 'I spy… a red ball! Can you tap it?'),
                            ('yellow', 1, 'Hoo! I spy a yellow kite, up in the tree. Tap the kite!'),
                            ('green', 1, 'One more: I spy a little green frog. Tap the frog!'),
                        ]),
                    },
                    '2-4': {
                        'gesture': 'tap',
                        'stages': stages([
                            ('red', 1, 'I spy, with my little eye… something RED!'),
                            ('yellow', 1, 'Hoo-hoo! Now I spy something YELLOW.'),
                            ('green', 1, 'I spy something GREEN — where is it hiding?'),
                            ('blue', 1, 'I spy something BLUE!'),
                            ('purple', 1, 'Last one: I spy something PURPLE.'),
                        ]),
                    },
                    '4+': {
                        'gesture': 'tap-place',
                        'stages': stages([
                            ('red', 1, 'I spy, with my little eye… something red that bounces! Tap it, then tap the basket.'),
                            ('yellow', 1, 'I spy something yellow, flying high in the tree.'),
                            ('green', 1, 'I spy something green that hops and says ribbit.'),
                            ('purple', 1, 'I spy something purple, growing by the flowerbed.'),
                            ('blue', 1, 'I spy something blue with wings.'),
                            ('blue', 2, 'One blue is in the basket — I spy ANOTHER blue! Can you find two?'),
                        ]),
                    },
                },
                'rules': [
                    {'when': {'stageMet': True}, 'then': [{'react': 'found'}]},
                    {'when': {'missionMet': True}, 'then': finale},
                ],
                'bridgeActivityId': 'counting',
                'minutes': [3, 6],
            }
        ],
        'sounds': {name: {'file': f'sounds/{name}.m4a'} for name in ('pop', 'bloop', 'hum', 'chime', 'tada')},
        'keys': [],
    }


def build():
    art = {'tablet': art_for('tablet', layout_tablet()), 'phone': art_for('phone', layout_phone())}
    save(paint_cover(420, 420), 'cover.webp')
    os.makedirs(os.path.join(OUT, 'sounds'), exist_ok=True)
    for name in ('pop', 'bloop', 'hum', 'chime', 'tada'):
        shutil.copyfile(os.path.join(WOMBAT_SOUNDS, f'{name}.m4a'), os.path.join(OUT, 'sounds', f'{name}.m4a'))
    with open(os.path.join(OUT, 'pack.json'), 'w') as f:
        json.dump(manifest(art), f, indent=2, ensure_ascii=False)
        f.write('\n')
    files = sum(len(names) for _, _, names in os.walk(OUT))
    print(f'i-spy pack: {files} files -> {os.path.relpath(OUT, os.path.join(HERE, ".."))}')


if __name__ == '__main__':
    sys.exit(build())
