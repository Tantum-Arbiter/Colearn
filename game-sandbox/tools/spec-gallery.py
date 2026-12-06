#!/usr/bin/env python3
"""Generate concepts/spec-gallery: one playable page per catalogue mechanic that has an
engine, with neutral spec-card art instead of story paintings. The copy is drawn from the
catalogue itself (skill labels as page text, progression steps as hints, feel as the
grown-up prompt), so the gallery stays aligned with the learning spec. Regenerate after a
catalogue change:

    python3 tools/spec-gallery.py
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
COLEARN = os.path.join(HERE, '..', '..')
OUT = os.path.join(HERE, '..', 'concepts', 'spec-gallery')
ART = os.path.join(OUT, 'art')
W, H = 1536, 1152
FONT = '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'

NIGHT_TOP, NIGHT_BOTTOM = (16, 22, 60), (40, 34, 76)
CREAM = (255, 246, 227)
INK = (46, 42, 79)
COLOURS = {
    'red': (224, 122, 122), 'blue': (122, 156, 224), 'yellow': (255, 214, 112),
    'green': (134, 186, 134), 'pink': (235, 168, 186), 'cream': (248, 227, 196),
    'brown': (176, 126, 74), 'navy': (32, 42, 78), 'grey': (214, 222, 240), 'white': (245, 245, 250),
}


def font(size):
    return ImageFont.truetype(FONT, size)


def rgba(colour, alpha=255):
    return (*COLOURS.get(colour, colour), alpha) if isinstance(colour, str) or len(colour) == 3 else colour


# --- glyph painters: paint(draw, cx, cy, s, **kw) ------------------------------------

def p_circle(d, cx, cy, s, colour='yellow', **_):
    d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=rgba(colour))

def p_square(d, cx, cy, s, colour='blue', w=1.0, h=1.0, **_):
    d.rounded_rectangle([cx - s * w, cy - s * h, cx + s * w, cy + s * h], radius=s * 0.25, fill=rgba(colour))

def p_triangle(d, cx, cy, s, colour='green', **_):
    d.polygon([(cx, cy - s), (cx - s, cy + s * 0.8), (cx + s, cy + s * 0.8)], fill=rgba(colour))

def p_star(d, cx, cy, s, colour='yellow', **_):
    pts = []
    for k in range(10):
        r = s if k % 2 == 0 else s * 0.45
        a = -math.pi / 2 + k * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, fill=rgba(colour))

def p_heart(d, cx, cy, s, colour='pink', **_):
    d.ellipse([cx - s, cy - s * 0.7, cx, cy + s * 0.3], fill=rgba(colour))
    d.ellipse([cx, cy - s * 0.7, cx + s, cy + s * 0.3], fill=rgba(colour))
    d.polygon([(cx - s * 0.92, cy), (cx + s * 0.92, cy), (cx, cy + s)], fill=rgba(colour))

def p_crescent(d, cx, cy, s, colour='yellow', back=(248, 227, 196), **_):
    d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=rgba(colour))
    d.ellipse([cx - s * 0.25, cy - s * 1.25, cx + s * 1.45, cy + s * 0.45], fill=rgba(back))

def p_sun(d, cx, cy, s, colour='yellow', **_):
    for k in range(8):
        a = k * math.pi / 4
        d.line([cx + math.cos(a) * s * 0.75, cy + math.sin(a) * s * 0.75, cx + math.cos(a) * s * 1.25, cy + math.sin(a) * s * 1.25], fill=rgba(colour), width=max(3, int(s * 0.16)))
    d.ellipse([cx - s * 0.65, cy - s * 0.65, cx + s * 0.65, cy + s * 0.65], fill=rgba(colour))

def p_cloud(d, cx, cy, s, colour='grey', **_):
    for dx, dy, r in [(-0.6, 0.1, 0.5), (0.6, 0.1, 0.5), (0, -0.2, 0.65), (0, 0.25, 0.5)]:
        d.ellipse([cx + (dx - r) * s, cy + (dy - r) * s * 0.8, cx + (dx + r) * s, cy + (dy + r) * s * 0.8], fill=rgba(colour))

def p_drop(d, cx, cy, s, colour='blue', **_):
    d.polygon([(cx, cy - s), (cx - s * 0.62, cy + s * 0.15), (cx + s * 0.62, cy + s * 0.15)], fill=rgba(colour))
    d.ellipse([cx - s * 0.62, cy - s * 0.25, cx + s * 0.62, cy + s], fill=rgba(colour))

def p_leaf(d, cx, cy, s, colour='green', tilt=0.3, **_):
    d.ellipse([cx - s, cy - s * 0.55, cx + s, cy + s * 0.55], fill=rgba(colour))
    d.line([cx - s * 0.8, cy, cx + s * 0.8, cy], fill=rgba('cream', 160), width=max(2, int(s * 0.08)))

def p_flower(d, cx, cy, s, colour='pink', centre='yellow', **_):
    for k in range(6):
        a = k * math.pi / 3
        px, py = cx + math.cos(a) * s * 0.55, cy + math.sin(a) * s * 0.55
        d.ellipse([px - s * 0.4, py - s * 0.4, px + s * 0.4, py + s * 0.4], fill=rgba(colour))
    d.ellipse([cx - s * 0.3, cy - s * 0.3, cx + s * 0.3, cy + s * 0.3], fill=rgba(centre))

def p_dots(d, cx, cy, s, n=3, colour='brown', **_):
    cols = 3 if n > 4 else 2
    r = s * 0.22
    for k in range(n):
        row, col = divmod(k, cols)
        px = cx + (col - (min(n, cols) - 1) / 2) * s * 0.6
        py = cy + (row - ((n - 1) // cols) / 2) * s * 0.6
        d.ellipse([px - r, py - r, px + r, py + r], fill=rgba(colour))

def p_face(d, cx, cy, s, mood='happy', colour='cream', **_):
    d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=rgba(colour), outline=rgba('brown'), width=max(3, int(s * 0.07)))
    for dx in (-0.38, 0.38):
        d.ellipse([cx + dx * s - s * 0.09, cy - s * 0.25 - s * 0.09, cx + dx * s + s * 0.09, cy - s * 0.25 + s * 0.09], fill=INK)
    wd = max(3, int(s * 0.09))
    if mood == 'happy':
        d.arc([cx - s * 0.45, cy - s * 0.05, cx + s * 0.45, cy + s * 0.55], 20, 160, fill=INK, width=wd)
    elif mood == 'sad':
        d.arc([cx - s * 0.45, cy + s * 0.25, cx + s * 0.45, cy + s * 0.8], 200, 340, fill=INK, width=wd)
    elif mood == 'surprised':
        d.ellipse([cx - s * 0.16, cy + s * 0.2, cx + s * 0.16, cy + s * 0.52], fill=INK)
    else:
        d.line([cx - s * 0.35, cy + s * 0.32, cx + s * 0.35, cy + s * 0.32], fill=INK, width=wd)

def p_look(d, cx, cy, s, side=-1, colour='cream', **_):
    d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=rgba(colour), outline=rgba('brown'), width=max(3, int(s * 0.07)))
    for dx in (-0.3, 0.42):
        px = cx + (dx + side * 0.12) * s
        d.ellipse([px - s * 0.09, cy - s * 0.2 - s * 0.09, px + s * 0.09, cy - s * 0.2 + s * 0.09], fill=INK)
    d.arc([cx - s * 0.35, cy + s * 0.05, cx + s * 0.35, cy + s * 0.5], 20, 160, fill=INK, width=max(3, int(s * 0.09)))

def p_note(d, cx, cy, s, kind='single', colour='navy', **_):
    wd = max(4, int(s * 0.14))
    if kind == 'rest':
        d.line([cx - s * 0.4, cy - s * 0.6, cx + s * 0.1, cy], fill=rgba(colour), width=wd)
        d.line([cx + s * 0.1, cy, cx - s * 0.2, cy + s * 0.6], fill=rgba(colour), width=wd)
        return
    heads = [(0, 0)] if kind == 'single' else [(-0.45, 0), (0.45, 0)]
    for hx, _hy in heads:
        d.ellipse([cx + hx * s - s * 0.32, cy + s * 0.35, cx + hx * s + s * 0.32, cy + s * 0.85], fill=rgba(colour))
        d.line([cx + hx * s + s * 0.3, cy - s * 0.75, cx + hx * s + s * 0.3, cy + s * 0.6], fill=rgba(colour), width=wd)
    if kind == 'double':
        d.line([cx - s * 0.15, cy - s * 0.75, cx + s * 0.78, cy - s * 0.75], fill=rgba(colour), width=wd)

def p_bell(d, cx, cy, s, colour='yellow', **_):
    d.pieslice([cx - s * 0.8, cy - s, cx + s * 0.8, cy + s * 0.9], 180, 360, fill=rgba(colour))
    d.rectangle([cx - s * 0.8, cy - s * 0.08, cx + s * 0.8, cy + s * 0.18], fill=rgba(colour))
    d.ellipse([cx - s * 0.14, cy + s * 0.2, cx + s * 0.14, cy + s * 0.48], fill=rgba('brown'))

def p_drum(d, cx, cy, s, colour='red', **_):
    d.rectangle([cx - s, cy - s * 0.4, cx + s, cy + s * 0.6], fill=rgba(colour))
    d.ellipse([cx - s, cy + s * 0.3, cx + s, cy + s * 0.9], fill=rgba(colour))
    d.ellipse([cx - s, cy - s * 0.7, cx + s, cy - s * 0.1], fill=rgba('cream'))

def p_shaker(d, cx, cy, s, colour='green', **_):
    d.rounded_rectangle([cx - s * 0.45, cy - s, cx + s * 0.45, cy + s * 0.1], radius=s * 0.3, fill=rgba(colour))
    d.rounded_rectangle([cx - s * 0.14, cy + s * 0.1, cx + s * 0.14, cy + s], radius=s * 0.12, fill=rgba('brown'))

def p_fish(d, cx, cy, s, colour='blue', **_):
    d.ellipse([cx - s, cy - s * 0.55, cx + s * 0.6, cy + s * 0.55], fill=rgba(colour))
    d.polygon([(cx + s * 0.4, cy), (cx + s, cy - s * 0.5), (cx + s, cy + s * 0.5)], fill=rgba(colour))
    d.ellipse([cx - s * 0.7, cy - s * 0.16, cx - s * 0.5, cy + s * 0.04], fill=CREAM)

def p_hat(d, cx, cy, s, colour='brown', **_):
    d.ellipse([cx - s, cy + s * 0.2, cx + s, cy + s * 0.65], fill=rgba(colour))
    d.pieslice([cx - s * 0.6, cy - s * 0.75, cx + s * 0.6, cy + s * 0.75], 180, 360, fill=rgba(colour))

def p_umbrella(d, cx, cy, s, colour='red', **_):
    d.pieslice([cx - s, cy - s * 0.8, cx + s, cy + s * 1.2], 180, 360, fill=rgba(colour))
    d.line([cx, cy + s * 0.2, cx, cy + s * 0.9], fill=rgba('brown'), width=max(4, int(s * 0.12)))
    d.arc([cx, cy + s * 0.6, cx + s * 0.35, cy + s * 1.0], 0, 180, fill=rgba('brown'), width=max(4, int(s * 0.12)))

def p_hand(d, cx, cy, s, colour='pink', **_):
    d.rounded_rectangle([cx - s * 0.55, cy - s * 0.1, cx + s * 0.55, cy + s], radius=s * 0.3, fill=rgba(colour))
    for k in range(4):
        fx = cx - s * 0.45 + k * s * 0.3
        d.rounded_rectangle([fx - s * 0.11, cy - s, fx + s * 0.11, cy + s * 0.1], radius=s * 0.11, fill=rgba(colour))

def p_bird(d, cx, cy, s, colour='blue', **_):
    d.ellipse([cx - s * 0.8, cy - s * 0.4, cx + s * 0.6, cy + s * 0.6], fill=rgba(colour))
    d.ellipse([cx + s * 0.2, cy - s * 0.8, cx + s * 0.9, cy - s * 0.1], fill=rgba(colour))
    d.polygon([(cx + s * 0.85, cy - s * 0.5), (cx + s * 1.15, cy - s * 0.4), (cx + s * 0.85, cy - s * 0.3)], fill=rgba('yellow'))
    d.ellipse([cx + s * 0.5, cy - s * 0.6, cx + s * 0.6, cy - s * 0.5], fill=INK)

def p_boat(d, cx, cy, s, colour='brown', sail='grey', **_):
    d.polygon([(cx - s, cy + s * 0.2), (cx + s, cy + s * 0.2), (cx + s * 0.6, cy + s * 0.7), (cx - s * 0.6, cy + s * 0.7)], fill=rgba(colour))
    d.polygon([(cx, cy + s * 0.1), (cx, cy - s), (cx + s * 0.7, cy + s * 0.1)], fill=rgba(sail))

def p_pot(d, cx, cy, s, colour='brown', **_):
    d.polygon([(cx - s, cy - s * 0.5), (cx + s, cy - s * 0.5), (cx + s * 0.7, cy + s * 0.7), (cx - s * 0.7, cy + s * 0.7)], fill=rgba(colour))
    d.rectangle([cx - s, cy - s * 0.75, cx + s, cy - s * 0.45], fill=rgba(colour))

def p_bead(d, cx, cy, s, colour='red', **_):
    d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=rgba(colour))
    d.ellipse([cx - s * 0.45, cy - s * 0.55, cx - s * 0.05, cy - s * 0.15], fill=rgba('white', 140))

def p_lantern(d, cx, cy, s, lit=True, **_):
    glow = rgba('yellow', 70)
    if lit:
        d.ellipse([cx - s * 1.5, cy - s * 1.5, cx + s * 1.5, cy + s * 1.5], fill=glow)
    d.rounded_rectangle([cx - s * 0.55, cy - s * 0.8, cx + s * 0.55, cy + s * 0.8], radius=s * 0.3, fill=rgba('yellow' if lit else 'navy'))
    d.rectangle([cx - s * 0.3, cy - s * 1.0, cx + s * 0.3, cy - s * 0.78], fill=rgba('brown'))

def p_spade(d, cx, cy, s, colour='grey', **_):
    d.line([cx, cy - s, cx, cy + s * 0.2], fill=rgba('brown'), width=max(5, int(s * 0.18)))
    d.pieslice([cx - s * 0.5, cy - s * 0.1, cx + s * 0.5, cy + s * 1.1], 0, 180, fill=rgba(colour))

def p_seed(d, cx, cy, s, **_):
    d.ellipse([cx - s * 0.8, cy + s * 0.25, cx + s * 0.8, cy + s * 0.9], fill=rgba('brown'))
    d.ellipse([cx - s * 0.35, cy - s * 0.5, cx + s * 0.35, cy + s * 0.35], fill=rgba('cream'))

def p_mug(d, cx, cy, s, colour='pink', **_):
    d.rounded_rectangle([cx - s * 0.7, cy - s * 0.6, cx + s * 0.5, cy + s * 0.7], radius=s * 0.2, fill=rgba(colour))
    d.arc([cx + s * 0.3, cy - s * 0.3, cx + s * 0.95, cy + s * 0.4], 270, 90, fill=rgba(colour), width=max(5, int(s * 0.16)))
    for dx in (-0.3, 0.1):
        d.arc([cx + dx * s - s * 0.1, cy - s * 1.1, cx + dx * s + s * 0.2, cy - s * 0.6], 140, 320, fill=rgba('grey'), width=max(3, int(s * 0.08)))

def p_tracks(d, cx, cy, s, colour='brown', **_):
    for k in range(4):
        px, py = cx - s * 0.7 + k * s * 0.5, cy + (s * 0.4 if k % 2 else -s * 0.4)
        d.ellipse([px - s * 0.22, py - s * 0.3, px + s * 0.22, py + s * 0.3], fill=rgba(colour))

def p_feather(d, cx, cy, s, colour='grey', **_):
    d.ellipse([cx - s * 0.35, cy - s, cx + s * 0.35, cy + s * 0.7], fill=rgba(colour))
    d.line([cx, cy - s * 0.9, cx, cy + s], fill=rgba('navy', 140), width=max(3, int(s * 0.08)))

def p_text(d, cx, cy, s, word='a', colour='navy', **_):
    f = font(int(s * 1.5))
    box = d.textbbox((0, 0), word, font=f)
    d.text((cx - (box[2] - box[0]) / 2, cy - (box[3] - box[1]) / 2 - box[1]), word, font=f, fill=rgba(colour))

def p_cardicon(d, cx, cy, s, **_):
    d.rounded_rectangle([cx - s * 0.75, cy - s, cx + s * 0.75, cy + s], radius=s * 0.2, fill=rgba('white'), outline=rgba('brown'), width=max(3, int(s * 0.08)))
    p_star(d, cx, cy - s * 0.25, s * 0.4)
    d.line([cx - s * 0.45, cy + s * 0.45, cx + s * 0.45, cy + s * 0.45], fill=rgba('grey'), width=max(3, int(s * 0.1)))

def p_bunny(d, cx, cy, s, colour='navy', **_):
    d.ellipse([cx - s * 0.75, cy - s * 0.3, cx + s * 0.75, cy + s], fill=rgba(colour))
    for dx in (-0.35, 0.35):
        d.ellipse([cx + dx * s - s * 0.22, cy - s * 1.1, cx + dx * s + s * 0.22, cy - s * 0.1], fill=rgba(colour))

GLYPHS = {name[2:]: fn for name, fn in list(globals().items()) if name.startswith('p_') and callable(fn)}


def paint(d, spec, cx, cy, s):
    for layer in spec if isinstance(spec, list) else [spec]:
        kind, kw = (layer[0], layer[1]) if isinstance(layer, tuple) else (layer, {})
        GLYPHS[kind](d, cx + kw.get('dx', 0) * s, cy + kw.get('dy', 0) * s, s * kw.get('scale', 1), **kw)


def card_file(name, spec):
    img = Image.new('RGBA', (420, 420), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, 'RGBA')
    d.rounded_rectangle([8, 8, 412, 412], radius=56, fill=rgba('cream'), outline=rgba('brown'), width=8)
    paint(d, spec, 210, 210, 120)
    img.save(os.path.join(ART, f'{name}.webp'))
    return f'art/{name}.webp'


def backdrop(name, mech_id, title, domain_label, painter=None):
    img = Image.new('RGB', (W, H))
    px = img.load()
    for y in range(H):
        t = y / (H - 1)
        px_row = tuple(int(NIGHT_TOP[c] + (NIGHT_BOTTOM[c] - NIGHT_TOP[c]) * t) for c in range(3))
        for x in range(W):
            px[x, y] = px_row
    d = ImageDraw.Draw(img, 'RGBA')
    import random
    rng = random.Random(hash(name) & 0xFFFF)
    for _ in range(60):
        x, y = rng.randint(0, W - 1), rng.randint(0, H - 1)
        d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(255, 246, 227, rng.randint(50, 130)))
    d.text((W * 0.1, H * 0.07), f'{mech_id}  {title}', font=font(64), fill=(255, 246, 227, 235))
    d.text((W * 0.1, H * 0.145), domain_label, font=font(36), fill=(185, 196, 255, 200))
    if painter:
        painter(d)
    img.save(os.path.join(ART, f'{name}.webp'), quality=86)
    return f'art/{name}.webp'


def plaque(d, hs):
    x0, y0 = hs['position']['x'] * W, hs['position']['y'] * H
    x1, y1 = x0 + hs['size']['width'] * W, y0 + hs['size']['height'] * H
    d.rounded_rectangle([x0, y0, x1, y1], radius=24, fill=(32, 42, 78, 255), outline=(120, 132, 180, 255), width=4)


def at_spot(d, hs, spec, scale=0.55):
    cx = (hs['position']['x'] + hs['size']['width'] / 2) * W
    cy = (hs['position']['y'] + hs['size']['height'] / 2) * H
    paint(d, spec, cx, cy, hs['size']['height'] * H * scale)


def row_hotspots(n, y=0.4, height=0.16):
    width = 0.11
    span = 0.72 - 0.28 - width
    return [{'position': {'x': round(0.28 + (span / 2 if n == 1 else span * k / (n - 1)), 4), 'y': y}, 'size': {'width': width, 'height': height}} for k in range(n)]


def load_catalogue():
    path = os.path.join(COLEARN, 'scripts', 'learning', 'mechanics.json')
    with open(path) as f:
        return json.load(f)


def steps_of(progression):
    return [part.strip().capitalize() + '.' for part in progression.split('->')]


# --- the 37 examples ------------------------------------------------------------------
# kind: cards (choose) | spots (tap_scene) | seq (sequence). target None means open ('').

C = lambda id, label, glyph, line=None: {'id': id, 'label': label, 'glyph': glyph, 'line': line}

MECHS = [
 # ---------------- choose
 {'id': 'C08', 'kind': 'cards', 'target': None,
  'instruction': 'Where should the friends explore first?',
  'items': [C('the-cave', 'the moonlit cave', ('crescent', {'colour': 'yellow'}), 'Inside, the walls glitter like stars.'),
            C('the-meadow', 'the flower meadow', 'flower', 'The meadow hums with sleepy bees.'),
            C('the-shore', 'the little shore', 'boat', 'A boat waits by the water, rocking slowly.')]},
 {'id': 'E01', 'kind': 'cards', 'target': None,
  'instruction': 'How might Juni feel about the big noise?',
  'items': [C('happy', 'happy', ('face', {'mood': 'happy'}), 'Maybe! Some friends love a parade.'),
            C('sad', 'a bit sad', ('face', {'mood': 'sad'}), 'It could feel like too much. That is okay.'),
            C('surprised', 'surprised', ('face', {'mood': 'surprised'}), 'A jump and wide eyes — what a surprise!')]},
 {'id': 'E02', 'kind': 'cards', 'target': None,
  'instruction': 'What could help Pip feel cosy again?',
  'items': [C('blanket', 'the soft blanket', ('square', {'colour': 'pink'}), 'Pip snuggles in. Much better.'),
            C('warm-drink', 'a warm drink', 'mug', 'Pip holds the warm mug with both paws.'),
            C('sit-close', 'a friend close by', 'heart', 'Juni sits close, and that is enough.')]},
 {'id': 'E03', 'kind': 'cards', 'target': None,
  'instruction': 'How could Nib ask for help?',
  'items': [C('with-words', 'with words', ('text', {'word': 'help?'}), '“Can you help me?” says Nib, out loud.'),
            C('with-a-card', 'with a picture card', 'cardicon', 'Nib holds up the card. Juni understands.'),
            C('with-a-wave', 'with a friendly wave', 'hand', 'Nib waves, and a friend comes over.')]},
 {'id': 'E04', 'kind': 'cards', 'target': None,
  'instruction': 'The same moment — whose view shall we see?',
  'items': [C('nia-view', "Nia's view", ('look', {'side': -1}), 'Nia saw the kite fly away and felt worried.'),
            C('finn-view', "Finn's view", ('look', {'side': 1}), 'Finn saw the kite dance and laughed.')]},
 {'id': 'E06', 'kind': 'cards', 'target': None,
  'instruction': 'Big feelings! What calming thing could Juni try?',
  'items': [C('slow-breath', 'a slow breath', 'cloud', 'In... and out. The storm inside gets smaller.'),
            C('soft-blanket', 'the soft blanket', ('square', {'colour': 'pink'}), 'Wrapped up warm, Juni feels safer.'),
            C('quiet-corner', 'a quiet corner', 'crescent', 'A still, dim corner. Just right for now.')]},
 {'id': 'L01', 'kind': 'cards', 'target': 'the-moon',
  'instruction': '“And the little boat sails to the ...” — which picture finishes the line?',
  'success': 'The little boat sails to the moon! Say it whole together.',
  'items': [C('the-moon', 'the moon', 'crescent'),
            C('the-fish', 'the fish', 'fish', 'A fish swims under the boat — but the refrain sails up high.'),
            C('the-hat', 'the hat', 'hat')]},
 {'id': 'L02', 'kind': 'cards', 'target': 'the-hat',
  'instruction': 'Cat... which picture rhymes with “cat”?',
  'success': 'Cat and hat — they rhyme! Say the pair together.',
  'items': [C('the-hat', 'the hat', 'hat'),
            C('the-fish', 'the fish', 'fish', 'Cat... fish? Listen to the endings: cat, fish.'),
            C('the-sun', 'the sun', 'sun')]},
 {'id': 'L03', 'kind': 'cards', 'target': 'the-moon',
  'instruction': 'Mmm... find the one that starts with the /m/ sound.',
  'success': 'Mmm-moon! M is for moon.',
  'items': [C('the-moon', 'the moon', 'crescent'),
            C('the-star', 'the star', 'star', 'Sss-star starts with /s/. Listen again: mmm...'),
            C('the-drop', 'the raindrop', 'drop')]},
 {'id': 'L06', 'kind': 'cards', 'target': 'the-star',
  'instruction': '“Star” — tap the picture the word names.',
  'success': 'That is the star. The friends wish on it straight away.',
  'items': [C('the-star', 'the star', 'star'),
            C('the-moon', 'the moon', 'crescent'),
            C('the-cloud', 'the cloud', 'cloud')]},
 {'id': 'L07', 'kind': 'cards', 'target': 'the-moon',
  'instruction': 'The clue: it is round, and it shines at night.',
  'success': 'Round, and shining at night — the moon fits every part of the clue.',
  'items': [C('the-moon', 'the moon', 'crescent'),
            C('the-sun', 'the sun', 'sun', 'The sun is round and bright — but it shines by day.'),
            C('the-leaf', 'the leaf', 'leaf')]},
 {'id': 'L08', 'kind': 'cards', 'target': None,
  'instruction': 'The rain cloud is growing... what could happen next?',
  'items': [C('shelter', 'the friends shelter', 'umbrella', 'They huddle under the big umbrella, cosy and dry.'),
            C('splash', 'they splash in puddles', 'drop', 'Splash! Wet boots and big laughs.'),
            C('sun-returns', 'the sun comes back', 'sun', 'The cloud drifts by, and the sun returns.')]},
 {'id': 'L10', 'kind': 'cards', 'target': 'the-sun',
  'instruction': '/s/ ... /u/ ... /n/ — which picture do the sounds make?',
  'success': 's-u-n... sun! You blended it.',
  'items': [C('the-sun', 'the sun', 'sun'),
            C('the-star', 'the star', 'star', 'Star starts with /s/ too — but listen to all three: /s/ /u/ /n/.'),
            C('the-moon', 'the moon', 'crescent')]},
 {'id': 'L11', 'kind': 'cards', 'target': None,
  'instruction': 'A new friend is at the door. What could Juni say?',
  'items': [C('say-play', '“May I play too?”', ('text', {'word': 'play?'}), '“Of course!” The game grows by one.'),
            C('say-hello', '“Hello, I\'m Juni!”', ('text', {'word': 'hello'}), '“Hello, Juni!” A name is a lovely start.'),
            C('say-help', '“Can I help carry that?”', ('text', {'word': 'help!'}), '“Yes please!” Helping hands make fast friends.')]},
 {'id': 'L12', 'kind': 'cards', 'target': None,
  'instruction': 'The lantern is ... — pick a describing word that fits.',
  'items': [C('bright', 'bright', 'star', 'Bright — it lights the whole path.'),
            C('round', 'round', ('circle', {'colour': 'yellow'}), 'Round — like a little glowing ball.'),
            C('warm', 'warm', 'sun', 'Warm — Pip holds cold paws up to it.')]},
 {'id': 'M03', 'kind': 'cards', 'target': 'five-berries',
  'instruction': 'Which bowl has more berries?',
  'success': 'Five is more than two. The hungry hedgehogs get the bigger bowl.',
  'items': [C('five-berries', 'five berries', ('dots', {'n': 5, 'colour': 'red'})),
            C('two-berries', 'two berries', ('dots', {'n': 2, 'colour': 'red'}), 'That bowl has fewer — just two. Look again at both.')]},
 {'id': 'S01', 'kind': 'cards', 'target': None,
  'instruction': 'The conker drops toward the pond... what do you predict?',
  'items': [C('it-floats', 'it will float', 'boat', 'Plip! It bobs on top. Your guess and the pond can compare notes.'),
            C('it-sinks', 'it will sink', ('bead', {'colour': 'grey'}), 'Bloop — down it goes. Was that what you guessed?')]},
 {'id': 'S04', 'kind': 'cards', 'target': 'bunny-shadow',
  'instruction': 'The moon is behind Bram the bunny. Which shadow is his?',
  'success': 'Tall ears, round back — that shadow is Bram\'s.',
  'items': [C('bunny-shadow', 'the shadow with tall ears', ('bunny', {'colour': 'navy'})),
            C('ball-shadow', 'the round shadow', ('circle', {'colour': 'navy'}), 'All round, no ears — a ball makes that one.'),
            C('fish-shadow', 'the fish shadow', ('fish', {'colour': 'navy'}))]},
 {'id': 'S05', 'kind': 'cards', 'target': 'the-umbrella',
  'instruction': 'Rain is on the way — what should Pip bring?',
  'success': 'The umbrella keeps every drop off. Out we go!',
  'items': [C('the-umbrella', 'the umbrella', 'umbrella'),
            C('the-sun-hat', 'the sun hat', 'hat', 'A sun hat is for sunshine — listen to that rain!'),
            C('the-scarf', 'the thin scarf', ('square', {'colour': 'pink', 'w': 1.3, 'h': 0.45}))]},
 {'id': 'U03', 'kind': 'cards', 'target': 'quiet',
  'instruction': 'The baby owl is asleep. Should the band play loud or quiet?',
  'success': 'Quiet as moth wings. The baby sleeps on, and the band plays soft.',
  'items': [C('quiet', 'quiet', ('note', {'scale': 0.65}), None),
            C('loud', 'LOUD', ('note', {'scale': 1.25, 'colour': 'red'}), 'Boom! The baby stirs... maybe the quiet way, for now.')]},
 {'id': 'U04', 'kind': 'cards', 'target': 'little-bird',
  'instruction': 'Ting-aling, high and tiny! Who made the high sound?',
  'success': 'The little bird sings the high notes. Can you sing one back?',
  'items': [C('little-bird', 'the little bird', 'bird'),
            C('big-drum', 'the big drum', 'drum', 'The drum goes BOOM — that is the low sound.')]},
 {'id': 'U06', 'kind': 'cards', 'target': 'the-bell',
  'instruction': 'Ting! What made that ringing sound?',
  'success': 'The bell! Juni plays it again: ting, ting.',
  'items': [C('the-bell', 'the bell', 'bell'),
            C('the-drum', 'the drum', 'drum', 'The drum says boom, not ting. Listen once more.'),
            C('the-shaker', 'the shaker', 'shaker')]},
 {'id': 'U10', 'kind': 'cards', 'target': None,
  'instruction': 'This tune is slow and soft. How does it feel to you?',
  'items': [C('sleepy', 'sleepy', 'crescent', 'Sleepy — like the whole wood yawning. Lovely choice.'),
            C('dancing', 'like slow dancing', ('note', {'kind': 'double'}), 'A gentle sway — the leaves agree with you.'),
            C('stormy', 'a bit stormy', 'cloud', 'You heard something rumbling in it. Music can hide weather.')]},
 # ---------------- tap_scene
 {'id': 'C04', 'kind': 'spots', 'target': '',
  'instruction': 'Two things changed while everyone slept — tap what is different.',
  'success': 'The lantern is lit and the bird came back. Well spotted.',
  'hotspots': 2,
  'items': [C('lit-lantern', 'the lantern, now lit', 'lantern'),
            C('bird-back', 'the bird, now home', 'bird')]},
 {'id': 'E05', 'kind': 'spots', 'target': 'your-stone',
  'instruction': 'You and Puck are laying the path together. It is your turn — tap your stone.',
  'success': 'Your stone clicks into place. “My turn next!” says Puck.',
  'hotspots': 4,
  'items': [C('pucks-first', "Puck's first stone", ('bead', {'colour': 'grey'}), 'Puck laid that one. Yours is the warm golden one.'),
            C('your-stone', 'your golden stone', ('bead', {'colour': 'yellow'})),
            C('pucks-second', "Puck's round stone", ('bead', {'colour': 'grey'})),
            C('pucks-third', "Puck's last stone", ('bead', {'colour': 'grey'}))]},
 {'id': 'M01', 'kind': 'spots', 'target': '',
  'instruction': 'How many acorns has Nib gathered? Touch each one once.',
  'success': 'Five acorns — you touched each one once and found the total.',
  'hotspots': 5, 'spot_width': 0.08,
  'items': [C(f'acorn-{k}', f'acorn {k}', 'seed') for k in (1, 2, 3, 4, 5)],
  'byAge': {'1-2': ['acorn-1', 'acorn-2', 'acorn-3']}},
 {'id': 'M07', 'kind': 'spots', 'target': 'numeral-three',
  'instruction': 'The party is behind door number 3 — find the numeral 3.',
  'success': 'There it is — 3! The door swings open.',
  'hotspots': [{'position': {'x': 0.575, 'y': 0.34}, 'size': {'width': 0.09, 'height': 0.2}}],
  'items': [C('numeral-three', 'the numeral three', ('text', {'word': '3', 'colour': 'yellow'}))]},
 {'id': 'M08', 'kind': 'spots', 'target': 'group-of-three',
  'instruction': 'Quick look, no counting one by one — tap the group of three.',
  'success': 'Three at a glance! Your eyes did the counting all at once.',
  'hotspots': 3,
  'items': [C('group-of-two', 'two pebbles', ('dots', {'n': 2, 'colour': 'grey'}), 'That bunch is two. Peek again for three.'),
            C('group-of-three', 'three pebbles', ('dots', {'n': 3, 'colour': 'grey'})),
            C('group-of-four', 'four pebbles', ('dots', {'n': 4, 'colour': 'grey'}))]},
 {'id': 'S07', 'kind': 'spots', 'target': '',
  'instruction': 'Someone visited the camp in the night. Look closely — tap a clue.',
  'hotspots': 3,
  'items': [C('the-tracks', 'the muddy tracks', 'tracks', 'Little muddy footprints... someone small walked through.'),
            C('the-crumbs', 'the trail of crumbs', ('dots', {'n': 6, 'colour': 'cream'}), 'A crumb trail! Someone carried off the biscuits.'),
            C('the-feather', 'the dropped feather', 'feather', 'A soft grey feather — our visitor may have wings.')]},
 {'id': 'S10', 'kind': 'spots', 'target': 'the-wind',
  'instruction': 'The little boat is still. Tap what will make it move.',
  'success': 'The wind fills the sail and off the boat glides.',
  'hotspots': 3,
  'items': [C('the-stone', 'the heavy stone', ('bead', {'colour': 'grey'}), 'The stone just sits — heavy things do. What pushes?'),
            C('the-wind', 'the wind', [('cloud', {}), ('text', {'word': '~~', 'dx': 1.4, 'scale': 0.6, 'colour': 'grey'})]),
            C('the-moon-2', 'the quiet moon', ('crescent', {'back': (27, 27, 67)}))]},
 # ---------------- sequence
 {'id': 'C05', 'kind': 'seq', 'target': None,
  'instruction': 'Make your own bunting pattern — any order you like.',
  'success': 'Up it goes across the square! The friends dance under your pattern.',
  'items': [C('red-flag', 'the red piece', ('bead', {'colour': 'red'})),
            C('blue-flag', 'the blue piece', ('bead', {'colour': 'blue'})),
            C('star-flag', 'the star piece', 'star'),
            C('leaf-flag', 'the leaf piece', 'leaf')]},
 {'id': 'C06', 'kind': 'seq', 'target': 'dig-a-hole',
  'instruction': 'Plan the planting: what happens first, next, then last?',
  'success': 'Dig, seed, water, sunshine — the plan works, step by step.',
  'items': [C('dig-a-hole', 'dig a little hole', 'spade'),
            C('drop-the-seed', 'tuck the seed in', 'seed'),
            C('water-it', 'water it gently', 'drop'),
            C('wait-for-sun', 'let the sun shine', 'sun')]},
 {'id': 'L04', 'kind': 'seq', 'target': 'seed-sleeps',
  'instruction': 'What happened first in the sprout\'s story? Put it back in order.',
  'success': 'Seed, rain, flower — just how it happened. Tell it in your own words!',
  'items': [C('seed-sleeps', 'the seed is planted', 'seed'),
            C('rain-falls', 'the rain waters it', ('cloud', {}), None),
            C('flower-opens', 'the flower opens', 'flower')]},
 {'id': 'L05', 'kind': 'seq', 'target': 'tile-s',
  'instruction': 'Say the sounds, then build the word: /s/ /u/ /n/.',
  'success': 's-u-n spells sun — and there it is, read it back!',
  'items': [C('tile-s', 's', ('text', {'word': 's'})),
            C('tile-u', 'u', ('text', {'word': 'u'})),
            C('tile-n', 'n', ('text', {'word': 'n'}))]},
 {'id': 'M04', 'kind': 'seq', 'target': 'red-bead',
  'instruction': 'Red, blue, red, blue... say it aloud — what comes next on the string?',
  'success': 'Red then blue — the pattern sings on to the end of the string.',
  'hotspots': [{'position': {'x': 0.52, 'y': 0.4}, 'size': {'width': 0.09, 'height': 0.12}},
               {'position': {'x': 0.63, 'y': 0.4}, 'size': {'width': 0.09, 'height': 0.12}}],
  'items': [C('red-bead', 'a red bead', ('bead', {'colour': 'red'})),
            C('blue-bead', 'a blue bead', ('bead', {'colour': 'blue'}))]},
 {'id': 'M06', 'kind': 'seq', 'target': 'small-pot',
  'instruction': 'Line the pots up by size: smallest first, biggest last.',
  'success': 'Small, middle, big — now every sprout fits its pot.',
  'items': [C('small-pot', 'the small pot', ('pot', {'scale': 0.55})),
            C('middle-pot', 'the middle pot', ('pot', {'scale': 0.8})),
            C('big-pot', 'the big pot', ('pot', {'scale': 1.1}))]},
 {'id': 'U09', 'kind': 'seq', 'target': None,
  'instruction': 'Lay out beat cards to make your own rhythm — any way you like.',
  'success': 'The friends clap your rhythm back. Again, a little faster?',
  'items': [C('beat-ta', 'ta — one long beat', 'note'),
            C('beat-titi', 'ti-ti — two quick beats', ('note', {'kind': 'double'})),
            C('beat-rest', 'shh — a rest', ('note', {'kind': 'rest'})),
            C('beat-ting', 'ting — the little bell', 'bell')]},
]


# --- scene decor per page (painted art only, never interactive) -----------------------

def scenery_m04(d):
    for k, colour in enumerate(['red', 'blue', 'red', 'blue']):
        p_bead(d, (0.10 + k * 0.105) * W + 0.045 * W, 0.46 * H, 0.045 * W, colour=colour)
    d.line([0.08 * W, 0.46 * H, 0.74 * W, 0.46 * H], fill=(120, 132, 180, 160), width=6)

def scenery_doors(d):
    for k, (x, numeral) in enumerate([(0.305, '1'), (0.44, '2'), (0.575, '3')]):
        hs = {'position': {'x': x, 'y': 0.34}, 'size': {'width': 0.09, 'height': 0.2}}
        plaque(d, hs)
        at_spot(d, hs, ('text', {'word': numeral, 'colour': 'yellow'}), scale=0.4)

def scenery_string(d):
    d.line([0.24 * W, 0.47 * H, 0.76 * W, 0.47 * H], fill=(120, 132, 180, 160), width=6)

def scenery_staff(d):
    for y in (0.43, 0.50):
        d.line([0.24 * W, y * H, 0.76 * W, y * H], fill=(120, 132, 180, 140), width=4)

SCENERY = {'M04': scenery_m04, 'M07': scenery_doors, 'C05': scenery_string, 'M06': scenery_string, 'U09': scenery_staff}


# --- assembly -------------------------------------------------------------------------

def first_sentence(text):
    return text.split('. ')[0].rstrip('.') + '.'

def make_page(spec, catalogue):
    mech_id = spec['id']
    mech = catalogue['mechanics'][mech_id]
    skills = {k: catalogue['skills'][k] for k in mech.get('skills', [])}
    lead = next(iter(skills.values()), None)
    steps = steps_of(lead['progression']) if lead else []
    ids = [item['id'] for item in spec['items']]
    guided = mech['assessment_mode'] == 'guided_observable'
    every = mech['adapter'] in ('multi_tap_count', 'difference_find')
    kind = spec['kind']

    hotspots = spec.get('hotspots')
    if kind in ('spots', 'seq'):
        if isinstance(hotspots, int) or hotspots is None:
            n = hotspots if isinstance(hotspots, int) else len(ids)
            hotspots = row_hotspots(n, y=spec.get('spot_y', 0.4))
            if spec.get('spot_width'):
                for hs in hotspots:
                    hs['size']['width'] = spec['spot_width']
    page_name = spec.get('page', mech_id.lower())
    scenery = spec.get('scenery', SCENERY.get(mech_id))

    def painter(d):
        if scenery:
            scenery(d)
        if kind == 'spots':
            for item, hs in zip(spec['items'], hotspots):
                at_spot(d, hs, item['glyph'], scale=spec.get('spot_scale', 0.55))
        if kind == 'seq':
            for hs in hotspots:
                plaque(d, hs)

    domain = catalogue['domains'][mech['domain']]['label']
    image = backdrop(page_name, spec.get('badge', mech_id), spec.get('title', mech['name']), spec.get('subtitle', domain), painter)

    items = []
    for index, item in enumerate(spec['items']):
        built = {'id': item['id'], 'label': item['label']}
        if kind in ('cards', 'seq'):
            built['image'] = card_file(f'{page_name}-{item["id"]}', item['glyph'])
        if kind in ('spots', 'seq'):
            built['hotspot'] = hotspots[index]
        if item.get('line'):
            built['outcome'] = {'successLine': item['line']}
        items.append(built)

    target = spec['target'] if (guided and not every) else ''
    if kind == 'seq':
        by_age = {'1-2': {'gesture': 'tap', 'items': [ids[0]]},
                  '2-4': {'gesture': 'tap-place', 'items': ids},
                  '4+': {'gesture': 'tap-place', 'items': ids}}
    else:
        fewest = spec.get('byAge', {}).get('1-2')
        if fewest is None:
            if target:
                fewest = [target] + [i for i in ids if i != target][:1]
            else:
                fewest = ids[: max(2, mech['items']['min'])] if len(ids) > 2 else ids
            if every:
                fewest = ids[: max(mech['items']['min'], len(fewest))]
        by_age = {band: {'gesture': 'tap', 'items': list(ids)} for band in ('2-4', '4+')}
        by_age['1-2'] = {'gesture': 'tap', 'items': list(fewest)}

    challenge = {
        'mechanicId': mech_id,
        'instruction': spec['instruction'],
        'setupLine': spec.get('setup', first_sentence(mech['feel'])),
        'parentPrompt': 'Together: ' + (steps[-1].lower().rstrip('.') if steps else first_sentence(mech['feel']).lower().rstrip('.')) + '.',
        'hints': (steps[:2] if steps else [spec['instruction']]),
        'successLine': spec.get('success', 'Just what the story needed.'),
        'items': items,
        'target': target,
        'byAge': by_age,
    }
    if mech.get('skills'):
        challenge['skillId'] = mech['skills'][0]

    spec_line = lead['label'] if lead else first_sentence(mech['feel'])
    text = spec.get('text', f"{mech_id} · {mech['name']}\n{spec_line[0].upper() + spec_line[1:]}")
    return {'image': image, 'text': text, 'challenge': challenge}


def build():
    catalogue = load_catalogue()
    os.makedirs(ART, exist_ok=True)
    intro = backdrop('intro', 'Spec gallery', 'every playable game', 'tap Games to swap the mechanic on any page; pages run choose, then tap-scene, then sequence')
    pages = [{'image': intro, 'text': 'One page per catalogue game that has an engine.\nThe words on each page come from the learning spec itself.'}]
    for spec in MECHS:
        pages.append(make_page(spec, catalogue))
    concept = {'id': 'spec-gallery', 'title': 'The Spec Gallery', 'category': 'learning', 'pages': pages}
    with open(os.path.join(OUT, 'concept.json'), 'w') as f:
        json.dump(concept, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f'{len(MECHS)} games, {len(pages)} pages -> {os.path.relpath(OUT, os.path.join(HERE, ".."))}')


if __name__ == '__main__':
    sys.exit(build())
