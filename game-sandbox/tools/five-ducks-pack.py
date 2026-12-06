#!/usr/bin/env python3
"""Generate concepts/popular-games/packs/five-little-ducks: "Five Little Ducks" as a full experience pack for
the app's place engine — the whole song, not a single beat. Tap a duckling and it swims over
the hill; mission stages count down the pond verse by verse; when the last one goes, Mama
Duck calls and all five come swimming back. Art is generated for both crops; sounds are
borrowed from the bundled wombat pack. Prompt keys are literal English on purpose: a served
dev pack shows them as written, and a graduating pack gets real i18n keys then.

    python3 tools/five-ducks-pack.py
"""
import json
import math
import os
import shutil
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
COLEARN = os.path.join(HERE, '..', '..')
OUT = os.path.join(HERE, '..', 'concepts', 'popular-games', 'packs', 'five-little-ducks')
WOMBAT_SOUNDS = os.path.join(COLEARN, 'grow-with-freya', 'assets', 'packs', 'wombat-picnic', 'sounds')

SS = 2  # supersample for smooth edges

SKY_TOP, SKY_BOTTOM = (18, 24, 66), (58, 44, 96)
MOON = (255, 243, 214)
HILL, HILL_DARK, PATH = (56, 92, 84), (42, 72, 66), (118, 142, 104)
POND, POND_DEEP, RIPPLE = (52, 84, 134), (38, 64, 108), (142, 176, 222)
DUCK, DUCK_DARK, BEAK = (244, 203, 92), (214, 168, 64), (206, 128, 54)
MAMA, MAMA_DARK = (238, 188, 96), (198, 148, 62)
REED, REED_HEAD = (48, 80, 70), (122, 86, 56)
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
        row = tuple(int(SKY_TOP[c] + (SKY_BOTTOM[c] - SKY_TOP[c]) * t) for c in range(3))
        for x in range(w):
            px[x, y] = row
    d = ImageDraw.Draw(img, 'RGBA')
    mx, my, mr = w * 0.78, h * 0.18, min(w, h) * 0.085
    d.ellipse([mx - mr * 1.9, my - mr * 1.9, mx + mr * 1.9, my + mr * 1.9], fill=(*MOON, 26))
    d.ellipse([mx - mr * 1.4, my - mr * 1.4, mx + mr * 1.4, my + mr * 1.4], fill=(*MOON, 36))
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=MOON)
    d.ellipse([mx - mr * 0.45, my - mr * 0.55, mx - mr * 0.05, my - mr * 0.15], fill=(240, 226, 192))
    d.ellipse([mx + mr * 0.1, my + mr * 0.1, mx + mr * 0.5, my + mr * 0.5], fill=(243, 229, 196))
    for cx, cy, cw in [(w * 0.2, h * 0.3, w * 0.16), (w * 0.55, h * 0.12, w * 0.12), (w * 0.08, h * 0.12, w * 0.1)]:
        for dx, dy, r in [(-0.5, 0.15, 0.42), (0.5, 0.15, 0.42), (0, 0, 0.55)]:
            d.ellipse([cx + (dx - r) * cw, cy + (dy - r) * cw * 0.5, cx + (dx + r) * cw, cy + (dy + r) * cw * 0.5], fill=(84, 78, 128, 70))
    return img


def paint_stars(w, h, seed):
    import random
    rng = random.Random(seed)
    img, d = canvas(w // SS, h // SS)
    for _ in range(26):
        x, y = rng.randint(0, w - 1), rng.randint(0, h - 1)
        r = rng.choice([2, 2, 3, 4]) * SS
        d.ellipse([x - r, y - r, x + r, y + r], fill=(*CREAM, rng.randint(120, 220)))
        if r > 2 * SS:
            d.line([x - r * 2, y, x + r * 2, y], fill=(*CREAM, 90), width=SS)
            d.line([x, y - r * 2, x, y + r * 2], fill=(*CREAM, 90), width=SS)
    return img


def paint_hill(w, h):
    img, d = canvas(w // SS, h // SS)
    d.ellipse([-w * 0.25, h * 0.12, w * 1.05, h * 1.9], fill=HILL)
    d.ellipse([-w * 0.25, h * 0.3, w * 0.7, h * 1.9], fill=(*HILL_DARK, 120))
    # the path the ducklings waddle along, over the crest
    d.arc([w * 0.1, h * 0.16, w * 0.86, h * 1.1], 215, 322, fill=(*PATH, 200), width=int(h * 0.05))
    for k in range(6):
        a = math.radians(222 + k * 18)
        px, py = w * 0.48 + math.cos(a) * w * 0.38, h * 0.63 + math.sin(a) * h * 0.47
        d.ellipse([px - w * 0.008, py - w * 0.008, px + w * 0.008, py + w * 0.008], fill=(*CREAM, 110))
    # tufts of grass
    for gx, gy in [(0.16, 0.5), (0.34, 0.32), (0.6, 0.3), (0.78, 0.5), (0.5, 0.56)]:
        for k in range(3):
            bx = w * gx + (k - 1) * w * 0.012
            d.line([bx, h * gy, bx + (k - 1) * w * 0.006, h * gy - h * 0.045], fill=(*HILL_DARK, 255), width=2 * SS)
    return img


def paint_meadow(w, h):
    img, d = canvas(w // SS, h // SS)
    d.ellipse([-w * 0.3, -h * 0.25, w * 1.3, h * 1.6], fill=(44, 62, 76))
    d.rectangle([0, h * 0.35, w, h], fill=(44, 62, 76))
    for gx, gy in [(0.08, 0.3), (0.3, 0.2), (0.52, 0.28), (0.72, 0.2), (0.9, 0.3), (0.2, 0.55), (0.85, 0.6)]:
        for k in range(3):
            bx = w * gx + (k - 1) * w * 0.008
            d.line([bx, h * gy, bx + (k - 1) * w * 0.004, h * gy - h * 0.06], fill=(58, 82, 90), width=2 * SS)
    return img


def paint_pond(w, h):
    img, d = canvas(w // SS, h // SS)
    d.ellipse([0, 0, w, h], fill=POND)
    d.ellipse([w * 0.08, h * 0.18, w * 0.92, h * 0.95], fill=(*POND_DEEP, 160))
    for k, (rx, ry, rw) in enumerate([(0.3, 0.42, 0.14), (0.62, 0.3, 0.1), (0.5, 0.62, 0.16), (0.76, 0.58, 0.1)]):
        d.arc([w * (rx - rw), h * (ry - 0.05), w * (rx + rw), h * (ry + 0.08)], 10, 170, fill=(*RIPPLE, 150), width=2 * SS)
    # the moon's wobbly reflection
    for k in range(4):
        y = h * (0.68 + k * 0.07)
        half = w * (0.055 - k * 0.01)
        d.ellipse([w * 0.72 - half, y, w * 0.72 + half, y + h * 0.025], fill=(*MOON, 90 - k * 15))
    return img


def paint_reeds(w, h):
    img, d = canvas(w // SS, h // SS)
    for rx, lean, tall in [(0.25, -0.06, 0.95), (0.5, 0.02, 1.0), (0.72, 0.1, 0.8), (0.88, 0.16, 0.62)]:
        x0, x1 = w * rx, w * (rx + lean)
        d.line([x0, h, x1, h * (1 - tall)], fill=REED, width=int(w * 0.05))
        d.rounded_rectangle([x1 - w * 0.055, h * (1 - tall) - h * 0.14, x1 + w * 0.055, h * (1 - tall) + h * 0.02], radius=w * 0.05, fill=REED_HEAD)
    d.ellipse([-w * 0.3, h * 0.9, w * 1.3, h * 1.4], fill=HILL_DARK)
    return img


def duck_figure(d, w, h, body, dark, face_left=True, open_beak=False, wing_lift=0.0):
    s = min(w, h)
    cx, cy = w * 0.5, h * 0.58
    flip = -1 if face_left else 1
    # tail flick
    d.polygon([(cx - flip * s * 0.34, cy), (cx - flip * s * 0.52, cy - s * 0.16), (cx - flip * s * 0.3, cy - s * 0.1)], fill=dark)
    # body
    d.ellipse([cx - s * 0.36, cy - s * 0.2, cx + s * 0.36, cy + s * 0.22], fill=body)
    # wing
    wy = cy - s * 0.04 - s * 0.05 * wing_lift
    wing_x = sorted([cx - flip * s * 0.3, cx + flip * s * 0.06])
    d.ellipse([wing_x[0], wy - s * 0.1, wing_x[1], wy + s * 0.1], fill=dark)
    # head
    hx, hy = cx + flip * s * 0.26, cy - s * 0.3
    d.ellipse([hx - s * 0.17, hy - s * 0.17, hx + s * 0.17, hy + s * 0.17], fill=body)
    # beak
    bx = hx + flip * s * 0.15
    if open_beak:
        d.polygon([(bx, hy - s * 0.02), (bx + flip * s * 0.17, hy - s * 0.1), (bx + flip * s * 0.05, hy + 0)], fill=BEAK)
        d.polygon([(bx, hy + s * 0.03), (bx + flip * s * 0.15, hy + s * 0.11), (bx + flip * s * 0.04, hy + s * 0.01)], fill=BEAK)
    else:
        d.polygon([(bx, hy - s * 0.05), (bx + flip * s * 0.16, hy + s * 0.01), (bx, hy + s * 0.07)], fill=BEAK)
    # eye, with a shine
    ex, ey = hx + flip * s * 0.05, hy - s * 0.05
    d.ellipse([ex - s * 0.035, ey - s * 0.035, ex + s * 0.035, ey + s * 0.035], fill=INK)
    d.ellipse([ex - s * 0.012 + s * 0.012, ey - s * 0.03, ex + s * 0.012 + s * 0.012, ey - s * 0.006], fill=CREAM)
    # ripple under the body
    d.arc([cx - s * 0.42, cy + s * 0.12, cx + s * 0.42, cy + s * 0.3], 10, 170, fill=(*RIPPLE, 170), width=2 * SS)


def paint_duckling(size):
    img, d = canvas(size, size)
    duck_figure(d, size * SS, size * SS, DUCK, DUCK_DARK, face_left=True)
    return img


def paint_mama(w, h, calling):
    img, d = canvas(w // SS, h // SS)
    duck_figure(d, w, h, MAMA, MAMA_DARK, face_left=False, open_beak=calling, wing_lift=0.6 if calling else 0.0)
    if calling:
        s = min(w, h)
        for k, (nx, ny) in enumerate([(0.86, 0.14), (0.95, 0.04), (1.02, 0.18)]):
            x, y = w * nx - s * 0.0, h * ny
            d.ellipse([x - s * 0.028, y + s * 0.02, x + s * 0.028, y + s * 0.075], fill=INK)
            d.line([x + s * 0.028, y - s * 0.05, x + s * 0.028, y + s * 0.045], fill=INK, width=2 * SS)
    return img


def paint_family(w, h):
    img, d = canvas(w // SS, h // SS)
    for k in range(5):
        s = w * 0.17
        cx = w * (0.1 + k * 0.2)
        cy = h * (0.55 + (0.12 if k % 2 else 0))
        box = Image.new('RGBA', (int(s), int(s)), (0, 0, 0, 0))
        duck_figure(ImageDraw.Draw(box, 'RGBA'), int(s), int(s), DUCK, DUCK_DARK, face_left=False)
        img.paste(box, (int(cx - s / 2), int(cy - s / 2)), box)
    return img


def paint_clear():
    return Image.new('RGBA', (8, 8), (0, 0, 0, 0))


def paint_cover(w, h):
    sky = paint_sky(w * SS, h * SS).convert('RGBA')
    d = ImageDraw.Draw(sky, 'RGBA')
    d.ellipse([w * SS * 0.05, h * SS * 0.55, w * SS * 0.95, h * SS * 1.05], fill=POND)
    box = Image.new('RGBA', (int(w * SS * 0.3), int(w * SS * 0.3)), (0, 0, 0, 0))
    duck_figure(ImageDraw.Draw(box, 'RGBA'), box.width, box.height, MAMA, MAMA_DARK, face_left=False)
    sky.paste(box, (int(w * SS * 0.12), int(h * SS * 0.42)), box)
    for k in range(3):
        small = Image.new('RGBA', (int(w * SS * 0.14), int(w * SS * 0.14)), (0, 0, 0, 0))
        duck_figure(ImageDraw.Draw(small, 'RGBA'), small.width, small.height, DUCK, DUCK_DARK, face_left=False)
        sky.paste(small, (int(w * SS * (0.45 + k * 0.17)), int(h * SS * 0.6)), small)
    return sky


# --- the scene, per crop ---------------------------------------------------------------
# Frames are in art-space pixels; the engine scales the whole scene to the screen.

def layout_tablet():
    return {
        'width': 1448, 'height': 1086,
        'sky': {'x': 0, 'y': 0, 'w': 1448, 'h': 1086},
        'stars1': {'x': 60, 'y': 24, 'w': 1300, 'h': 330},
        'stars2': {'x': 140, 'y': 90, 'w': 1240, 'h': 320},
        'hill': {'x': 0, 'y': 210, 'w': 760, 'h': 560},
        'meadow': {'x': 0, 'y': 690, 'w': 1448, 'h': 396},
        'pond': {'x': 430, 'y': 660, 'w': 960, 'h': 380},
        'reeds': {'x': 1216, 'y': 530, 'w': 232, 'h': 530},
        'mama': {'x': 150, 'y': 640, 'w': 250, 'h': 270},
        'family': {'x': 470, 'y': 700, 'w': 600, 'h': 260},
        'zone': {'x': 90, 'y': 285, 'w': 430, 'h': 135},
        'starts': {
            'duck-1': {'x': 540, 'y': 760, 'w': 104, 'h': 104},
            'duck-2': {'x': 700, 'y': 830, 'w': 96, 'h': 96},
            'duck-3': {'x': 850, 'y': 740, 'w': 108, 'h': 108},
            'duck-4': {'x': 1000, 'y': 830, 'w': 96, 'h': 96},
            'duck-5': {'x': 1110, 'y': 742, 'w': 102, 'h': 102},
        },
    }


def layout_phone():
    return {
        'width': 1086, 'height': 1448,
        'sky': {'x': 0, 'y': 0, 'w': 1086, 'h': 1448},
        'stars1': {'x': 40, 'y': 30, 'w': 1000, 'h': 300},
        'stars2': {'x': 100, 'y': 110, 'w': 940, 'h': 280},
        'hill': {'x': 0, 'y': 300, 'w': 700, 'h': 500},
        'meadow': {'x': 0, 'y': 880, 'w': 1086, 'h': 568},
        'pond': {'x': 120, 'y': 900, 'w': 920, 'h': 400},
        'reeds': {'x': 880, 'y': 790, 'w': 206, 'h': 520},
        'mama': {'x': 60, 'y': 820, 'w': 230, 'h': 250},
        'family': {'x': 230, 'y': 950, 'w': 560, 'h': 240},
        'zone': {'x': 110, 'y': 385, 'w': 340, 'h': 125},
        'starts': {
            'duck-1': {'x': 250, 'y': 980, 'w': 98, 'h': 98},
            'duck-2': {'x': 400, 'y': 1060, 'w': 92, 'h': 92},
            'duck-3': {'x': 545, 'y': 975, 'w': 102, 'h': 102},
            'duck-4': {'x': 690, 'y': 1060, 'w': 92, 'h': 92},
            'duck-5': {'x': 800, 'y': 970, 'w': 96, 'h': 96},
        },
    }


def art_for(crop, lay):
    base = f'art/{crop}'
    save(paint_sky(lay['sky']['w'], lay['sky']['h']).convert('RGBA'), base, 'sky.webp')
    save(paint_stars(lay['stars1']['w'] * SS, lay['stars1']['h'] * SS, 11), base, 'stars-1.webp')
    save(paint_stars(lay['stars2']['w'] * SS, lay['stars2']['h'] * SS, 23), base, 'stars-2.webp')
    save(paint_hill(lay['hill']['w'] * SS, lay['hill']['h'] * SS), base, 'hill.webp')
    save(paint_meadow(lay['meadow']['w'] * SS, lay['meadow']['h'] * SS), base, 'meadow.webp')
    save(paint_pond(lay['pond']['w'] * SS, lay['pond']['h'] * SS), base, 'pond.webp')
    save(paint_reeds(lay['reeds']['w'] * SS, lay['reeds']['h'] * SS), base, 'reeds.webp')
    save(paint_mama(lay['mama']['w'] * SS, lay['mama']['h'] * SS, calling=False), base, 'mama.webp')
    save(paint_mama(lay['mama']['w'] * SS, lay['mama']['h'] * SS, calling=True), base, 'mama-calling.webp')
    save(paint_duckling(220), base, 'duckling.webp')
    save(paint_family(lay['family']['w'] * SS, lay['family']['h'] * SS), base, 'family.webp')
    save(paint_clear(), base, 'clear.webp')

    def layer(id, file, frame, z, clock=None):
        made = {'id': id, 'file': f'{base}/{file}', 'frame': frame, 'z': z}
        if clock:
            made['clock'] = clock
        return made

    return {
        'width': lay['width'],
        'height': lay['height'],
        'sky': '#121842',
        'layers': [
            layer('sky', 'sky.webp', lay['sky'], 0),
            layer('stars-1', 'stars-1.webp', lay['stars1'], 1, 'twinkle'),
            layer('stars-2', 'stars-2.webp', lay['stars2'], 1, 'twinkle'),
            layer('hill', 'hill.webp', lay['hill'], 2),
            layer('meadow', 'meadow.webp', lay['meadow'], 2),
            layer('pond', 'pond.webp', lay['pond'], 3),
            layer('duckling', 'duckling.webp', {'x': 0, 'y': 0, 'w': 110, 'h': 110}, 4),
            layer('mama', 'mama.webp', lay['mama'], 5),
            layer('mama-calling', 'mama-calling.webp', lay['mama'], 5),
            layer('family', 'family.webp', lay['family'], 5),
            layer('clear', 'clear.webp', {'x': 0, 'y': 0, 'w': 8, 'h': 8}, 4),
            layer('reeds', 'reeds.webp', lay['reeds'], 6),
        ],
        'starts': lay['starts'],
        'zones': {'over-the-hill': lay['zone']},
    }


# --- the song as a mission -------------------------------------------------------------

def stages(prompts):
    return [{'goal': {'duckling': n + 1}, 'promptKey': prompt} for n, prompt in enumerate(prompts)]


def manifest(art):
    ducks = [
        {
            'id': f'duck-{n}',
            'kind': 'duckling',
            'labelKey': 'A little duck',
            'layerByState': {'swimming': 'duckling', 'home': 'clear'},
            'initial': 'swimming',
            'placeable': {'zones': ['over-the-hill']},
        }
        for n in (1, 2, 3, 4, 5)
    ]
    finale = (
        [{'set': 'mama', 'state': 'calling'}]
        + [{'set': f'duck-{n}', 'state': 'home'} for n in (1, 2, 3, 4, 5)]
        + [{'set': 'family', 'state': 'back'}, {'play': 'tada'}, {'react': 'cheer'}, {'complete': True}]
    )

    return {
        'id': 'five-little-ducks',
        'version': 1,
        'checksum': 'dev',
        'engine': 'place',
        'world': 'pond',
        'minAppVersion': '1.0.0',
        'cover': 'cover.webp',
        'art': art,
        'host': {
            'objectId': 'mama',
            'reactions': {
                'quack': {'move': 'bob', 'ms': 480, 'sound': 'pop'},
                'splash': {'move': 'nod', 'ms': 420, 'sound': 'bloop'},
                'wonder': {'move': 'turn', 'ms': 520, 'sound': 'hum'},
                'cheer': {'move': 'cheer', 'ms': 900, 'sound': 'chime'},
            },
        },
        'objects': [
            {'id': 'mama', 'labelKey': 'Mama Duck', 'layerByState': {'idle': 'mama', 'calling': 'mama-calling'}, 'initial': 'idle'},
            {'id': 'family', 'layerByState': {'away': 'clear', 'back': 'family'}, 'initial': 'away'},
            *ducks,
        ],
        'zones': [{'id': 'over-the-hill', 'labelKey': 'Over the hill', 'accepts': ['duckling'], 'capacity': 5}],
        'rules': [
            {'when': {'tap': 'mama'}, 'then': [{'react': 'quack'}]},
            {'when': {'hold': 'mama', 'ms': 500}, 'then': [{'react': 'cheer'}]},
            {'when': {'dropInto': {'zone': 'over-the-hill'}}, 'then': [{'play': 'bloop'}]},
            {'when': {'refused': True}, 'then': [{'react': 'wonder'}]},
        ],
        'missions': [
            {
                'id': 'the-song',
                'titleKey': 'Five Little Ducks',
                'aimKey': 'Sing the song, count the ducks, and quack them all back home.',
                'promptKey': 'Five little ducks went swimming one day…',
                'grownUpKey': 'Sing a verse together each time a duck swims over the hill, then pause and count how many are left on the pond.',
                'byAge': {
                    '1-2': {
                        'gesture': 'tap',
                        'stages': stages([
                            'Tap a little duck — off it swims, over the hill!',
                            'One duck is over the hill! Tap another little duck.',
                            'Two ducks over the hill — tap one more!',
                        ]),
                    },
                    '2-4': {
                        'gesture': 'tap',
                        'stages': stages([
                            'Five little ducks went swimming one day… tap a duck and over the hill it goes!',
                            'Four little ducks are left on the pond. Count them — then send another over!',
                            'Three little ducks still swimming. Over the hill goes one more…',
                            'Two little ducks left. Count them together — one more over the hill!',
                            'Just one little duck on the pond… the last verse!',
                        ]),
                    },
                    '4+': {
                        'gesture': 'tap-place',
                        'stages': stages([
                            'Five ducks are swimming. Tap a duck, then tap the hill — five take away one is…',
                            'Four left! Pick another duck for the hill: four take away one is…',
                            'Three left on the pond. Three take away one is…',
                            'Two little ducks. Two take away one is…',
                            'One take away one leaves none! Send the last little duck over.',
                        ]),
                    },
                },
                'rules': [
                    {'when': {'stageMet': True}, 'then': [{'react': 'quack'}]},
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
    print(f'five-little-ducks pack: {files} files -> {os.path.relpath(OUT, os.path.join(HERE, ".."))}')


if __name__ == '__main__':
    sys.exit(build())
