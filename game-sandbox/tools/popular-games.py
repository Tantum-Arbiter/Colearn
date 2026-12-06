#!/usr/bin/env python3
"""Generate concepts/popular-games: the classic children's games families already know
(I Spy, counting songs, threading beads, stacking cups, rhyme time, story cards, fridge
letters, picture bingo, Kim's "what's missing?", shadow puppets, hide and seek, pass the
parcel...), each played through a real catalogue mechanic so it carries that mechanic's
skill, bands and guided/open behaviour. Only families with engines appear. Regenerate:

    python3 tools/popular-games.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib

sg = importlib.import_module('spec-gallery')

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'concepts', 'popular-games')
sg.OUT = OUT
sg.ART = os.path.join(OUT, 'art')

rgba, W, H, INK = sg.rgba, sg.W, sg.H, sg.INK


# --- extra glyphs for the classics ------------------------------------------------------

def p_duck(d, cx, cy, s, colour='yellow', **_):
    d.ellipse([cx - s, cy - s * 0.35, cx + s * 0.55, cy + s * 0.65], fill=rgba(colour))
    d.ellipse([cx + s * 0.15, cy - s * 0.95, cx + s * 0.85, cy - s * 0.25], fill=rgba(colour))
    d.polygon([(cx + s * 0.8, cy - s * 0.7), (cx + s * 1.2, cy - s * 0.55), (cx + s * 0.8, cy - s * 0.45)], fill=rgba('brown'))
    d.ellipse([cx + s * 0.42, cy - s * 0.75, cx + s * 0.54, cy - s * 0.63], fill=INK)

def p_cup(d, cx, cy, s, colour='red', **_):
    d.polygon([(cx - s * 0.85, cy - s * 0.6), (cx + s * 0.85, cy - s * 0.6), (cx + s * 0.6, cy + s * 0.8), (cx - s * 0.6, cy + s * 0.8)], fill=rgba(colour))
    d.rectangle([cx - s * 0.95, cy - s * 0.78, cx + s * 0.95, cy - s * 0.52], fill=rgba(colour))

def p_frog(d, cx, cy, s, colour='green', **_):
    d.ellipse([cx - s * 0.9, cy - s * 0.45, cx + s * 0.9, cy + s * 0.8], fill=rgba(colour))
    for dx in (-0.45, 0.45):
        d.ellipse([cx + dx * s - s * 0.28, cy - s * 0.85, cx + dx * s + s * 0.28, cy - s * 0.3], fill=rgba(colour))
        d.ellipse([cx + dx * s - s * 0.1, cy - s * 0.68, cx + dx * s + s * 0.1, cy - s * 0.48], fill=INK)
    d.arc([cx - s * 0.4, cy - s * 0.05, cx + s * 0.4, cy + s * 0.45], 20, 160, fill=INK, width=max(3, int(s * 0.08)))

def p_log(d, cx, cy, s, colour='brown', **_):
    d.rounded_rectangle([cx - s, cy - s * 0.35, cx + s, cy + s * 0.35], radius=s * 0.3, fill=rgba(colour))
    d.ellipse([cx + s * 0.55, cy - s * 0.35, cx + s * 1.15, cy + s * 0.35], fill=rgba('cream'))
    d.ellipse([cx + s * 0.72, cy - s * 0.16, cx + s * 0.98, cy + s * 0.16], fill=rgba(colour))

def p_boot(d, cx, cy, s, colour='red', **_):
    d.rounded_rectangle([cx - s * 0.5, cy - s, cx + s * 0.1, cy + s * 0.55], radius=s * 0.18, fill=rgba(colour))
    d.rounded_rectangle([cx - s * 0.5, cy + s * 0.1, cx + s * 0.75, cy + s * 0.75], radius=s * 0.22, fill=rgba(colour))
    d.rectangle([cx - s * 0.5, cy - s, cx + s * 0.1, cy - s * 0.78], fill=rgba('cream'))

def p_parcel(d, cx, cy, s, colour='blue', ribbon='yellow', **_):
    d.rounded_rectangle([cx - s * 0.85, cy - s * 0.7, cx + s * 0.85, cy + s * 0.8], radius=s * 0.12, fill=rgba(colour))
    d.rectangle([cx - s * 0.12, cy - s * 0.7, cx + s * 0.12, cy + s * 0.8], fill=rgba(ribbon))
    d.rectangle([cx - s * 0.85, cy - s * 0.05, cx + s * 0.85, cy + s * 0.18], fill=rgba(ribbon))
    for side in (-1, 1):
        d.ellipse([cx + (side * 0.35 - 0.3) * s, cy - s * 1.05, cx + (side * 0.35 + 0.3) * s, cy - s * 0.6], outline=rgba(ribbon), width=max(4, int(s * 0.12)))

sg.GLYPHS.update({'duck': p_duck, 'cup': p_cup, 'frog': p_frog, 'log': p_log, 'boot': p_boot, 'parcel': p_parcel})


# --- scenery ---------------------------------------------------------------------------

def scenery_ispy_doors(d):
    for x, numeral in [(0.305, '2'), (0.44, '5'), (0.575, '3')]:
        hs = {'position': {'x': x, 'y': 0.34}, 'size': {'width': 0.09, 'height': 0.2}}
        sg.plaque(d, hs)
        sg.at_spot(d, hs, ('text', {'word': numeral, 'colour': 'yellow'}), scale=0.4)

def scenery_necklace(d):
    d.line([0.08 * W, 0.46 * H, 0.74 * W, 0.46 * H], fill=(120, 132, 180, 160), width=6)
    for k, colour in enumerate(['yellow', 'green', 'yellow', 'green']):
        p = sg.GLYPHS['bead']
        p(d, (0.10 + k * 0.105) * W + 0.045 * W, 0.46 * H, 0.045 * W, colour=colour)

def scenery_pond(d):
    d.ellipse([0.2 * W, 0.4 * H, 0.8 * W, 0.62 * H], fill=(52, 74, 120, 255))

def scenery_shelf(d):
    sg.scenery_string(d)


# --- the classics, one catalogue mechanic each ------------------------------------------

C = sg.C

GAMES = [
 # ---- counting & number (maths)
 {'id': 'M01', 'page': 'ducks', 'badge': 'Five Little Ducks', 'title': '— counting song',
  'kind': 'spots', 'target': '', 'hotspots': 5, 'spot_width': 0.08, 'spot_y': 0.44, 'spot_scale': 0.3,
  'scenery': scenery_pond,
  'text': 'Five Little Ducks · played as M01 Count and tap\nTouch each duck once as you sing the number.',
  'instruction': 'Five little ducks went swimming one day — touch each duck as you count.',
  'success': 'One, two, three, four, five — all five little ducks, counted!',
  'items': [C(f'duck-{k}', f'duck {k}', 'duck') for k in (1, 2, 3, 4, 5)],
  'byAge': {'1-2': ['duck-1', 'duck-2', 'duck-3']}},
 {'id': 'M07', 'page': 'ispy', 'badge': 'I Spy', 'title': '— a number hunt',
  'kind': 'spots', 'target': 'numeral-five',
  'hotspots': [{'position': {'x': 0.44, 'y': 0.34}, 'size': {'width': 0.09, 'height': 0.2}}],
  'scenery': scenery_ispy_doors,
  'text': 'I Spy · played as M07 Number spot\nI spy, with my little eye... the number five.',
  'instruction': 'I spy, with my little eye... the number 5. Can you find it?',
  'success': 'There it is — 5! Your eye spied it.',
  'items': [C('numeral-five', 'the numeral five', ('text', {'word': '5', 'colour': 'yellow'}))]},
 {'id': 'M04', 'page': 'necklace', 'badge': 'Threading beads', 'title': '— make a necklace',
  'kind': 'seq', 'target': 'yellow-bead',
  'hotspots': [{'position': {'x': 0.52, 'y': 0.4}, 'size': {'width': 0.09, 'height': 0.12}},
               {'position': {'x': 0.63, 'y': 0.4}, 'size': {'width': 0.09, 'height': 0.12}}],
  'scenery': scenery_necklace,
  'text': 'Threading beads · played as M04 Pattern next\nYellow, green, yellow, green... thread what comes next.',
  'instruction': 'Yellow, green, yellow, green... say it aloud — which beads come next on the necklace?',
  'success': 'Yellow then green — the necklace pattern goes on and on. Wear it proudly!',
  'items': [C('yellow-bead', 'a yellow bead', ('bead', {'colour': 'yellow'})),
            C('green-bead', 'a green bead', ('bead', {'colour': 'green'}))]},
 {'id': 'M06', 'page': 'cups', 'badge': 'Stacking cups', 'title': '— littlest to biggest',
  'kind': 'seq', 'target': 'small-cup', 'scenery': scenery_shelf,
  'text': 'Stacking cups · played as M06 Size order\nLine the nesting cups up, littlest first.',
  'instruction': 'The stacking cups tipped over! Line them up: littlest first, biggest last.',
  'success': 'Little, middle, big — now they nest inside each other, clack clack clack.',
  'items': [C('small-cup', 'the little cup', ('cup', {'scale': 0.55, 'colour': 'red'})),
            C('middle-cup', 'the middle cup', ('cup', {'scale': 0.8, 'colour': 'yellow'})),
            C('big-cup', 'the big cup', ('cup', {'scale': 1.1, 'colour': 'blue'}))]},
 {'id': 'M03', 'page': 'picnic', 'badge': "Teddy's picnic", 'title': '— who has more?',
  'kind': 'cards', 'target': 'four-berries',
  'text': "Teddy's picnic · played as M03 More, fewer or same\nLook at both plates — which has more?",
  'instruction': 'Two plates at the picnic — which plate has more berries?',
  'success': 'Four is more than one. Teddy shares them out so everyone gets some.',
  'items': [C('four-berries', 'four berries', ('dots', {'n': 4, 'colour': 'red'})),
            C('one-berry', 'one berry', ('dots', {'n': 1, 'colour': 'red'}), 'That plate has just one. Peek at both plates again.')]},
 # ---- language
 {'id': 'L02', 'page': 'rhyme', 'badge': 'Rhyme time', 'title': '— frog on a...',
  'kind': 'cards', 'target': 'the-log',
  'text': 'Rhyme time · played as L02 Rhyme pick\nFrog... log! Find the picture that rhymes.',
  'instruction': 'Frog sits on something that rhymes with “frog”. Which is it?',
  'success': 'Frog on a log — they rhyme! Say the pair in a bouncy voice.',
  'items': [C('the-log', 'the log', 'log'),
            C('the-sun', 'the sun', 'sun', 'Frog... sun? Listen to the endings: og, un.'),
            C('the-fish', 'the fish', 'fish')]},
 {'id': 'L04', 'page': 'storycards', 'badge': 'Story cards', 'title': '— first, next, last',
  'kind': 'seq', 'target': 'morning-sun',
  'text': 'Story cards · played as L04 Story order\nLay the day out: morning, bath time, bedtime.',
  'instruction': 'Shuffle-whoops! Put the day back in order: what came first, next and last?',
  'success': 'Morning, splashy bath, then sleepy moon — a whole day, told in cards.',
  'items': [C('morning-sun', 'the sun comes up', 'sun'),
            C('bath-time', 'a splashy bath', 'drop'),
            C('bedtime-moon', 'off to sleep', 'crescent')]},
 {'id': 'L05', 'page': 'letters', 'badge': 'Fridge letters', 'title': '— build a word',
  'kind': 'seq', 'target': 'tile-c',
  'text': 'Fridge letters · played as L05 Word build\nSay each sound, then line the letters up: c-a-t.',
  'instruction': 'The letter tiles slid off the fridge! Say the sounds and build the word: /c/ /a/ /t/.',
  'success': 'c-a-t spells cat — and a little cat curls up on the mat to listen.',
  'items': [C('tile-c', 'c', ('text', {'word': 'c'})),
            C('tile-a', 'a', ('text', {'word': 'a'})),
            C('tile-t', 't', ('text', {'word': 't'}))]},
 {'id': 'L06', 'page': 'bingo', 'badge': 'Picture bingo', 'title': '— find the call',
  'kind': 'cards', 'target': 'the-duck',
  'text': 'Picture bingo · played as L06 Word to picture\nThe caller says a word — tap it on your card.',
  'instruction': 'The bingo caller sings out: “the DUCK!” Tap it on your card.',
  'success': 'Duck — that is the one! Pop a counter on it. Bingo soon?',
  'items': [C('the-duck', 'the duck', 'duck'),
            C('the-fish', 'the fish', 'fish'),
            C('the-bird', 'the bird', 'bird')]},
 {'id': 'L07', 'page': 'riddle', 'badge': 'What am I?', 'title': '— a riddle game',
  'kind': 'cards', 'target': 'the-frog',
  'text': 'What am I? · played as L07 Listen to the clue\nListen to every part of the riddle before you choose.',
  'instruction': 'What am I? I am little and green, I hop, and I say “ribbit”.',
  'success': 'Little, green, hoppy, ribbit — a frog fits every single clue!',
  'items': [C('the-frog', 'the frog', 'frog'),
            C('the-bird', 'the bird', 'bird', 'A bird is little and it hops — but does a bird say ribbit?'),
            C('the-fish', 'the fish', 'fish')]},
 # ---- looking & thinking (world)
 {'id': 'C04', 'page': 'missing', 'badge': "What's missing?", 'title': "— Kim's tray game",
  'kind': 'spots', 'target': '', 'hotspots': 2,
  'text': "What's missing? · played as C04 Spot what changed\nLook hard at the tray — two things are different.",
  'instruction': 'Eyes closed... eyes open! Two things on the tray changed — tap what is different.',
  'success': 'The flower opened and a mug arrived. Nothing sneaks past you.',
  'items': [C('flower-open', 'the flower, now open', 'flower'),
            C('new-mug', 'the mug, just arrived', 'mug')]},
 {'id': 'S04', 'page': 'shadows', 'badge': 'Shadow puppets', 'title': '— whose shadow?',
  'kind': 'cards', 'target': 'duck-shadow',
  'text': 'Shadow puppets · played as S04 Shadow match\nThe lantern throws a shadow — whose shape is it?',
  'instruction': 'The lantern show begins! A shadow with a round beaky head... whose is it?',
  'success': 'The duck! Round head, little beak — the shadow matches exactly.',
  'items': [C('duck-shadow', 'the duck shadow', ('duck', {'colour': 'navy'})),
            C('ball-shadow', 'the round shadow', ('circle', {'colour': 'navy'}), 'All round, no beak — a ball makes that one.'),
            C('fish-shadow', 'the fish shadow', ('fish', {'colour': 'navy'}))]},
 {'id': 'S05', 'page': 'dressup', 'badge': 'Dress-up', 'title': '— ready for puddles',
  'kind': 'cards', 'target': 'the-boots',
  'text': 'Dress-up · played as S05 Dress for the weather\nPick what fits the weather outside.',
  'instruction': 'Puddles everywhere! What should Teddy wear to go splashing?',
  'success': 'Wellie boots! Teddy splashes in every puddle and stays warm and dry.',
  'items': [C('the-boots', 'the wellie boots', 'boot'),
            C('the-sun-hat', 'the sun hat', 'hat', 'A sun hat is for sunshine — look at those puddles!'),
            C('the-scarf', 'the thin scarf', ('square', {'colour': 'pink', 'w': 1.3, 'h': 0.45}))]},
 {'id': 'S01', 'page': 'bathfloat', 'badge': 'Sink or float', 'title': '— bath-time science',
  'kind': 'cards', 'target': None,
  'text': 'Sink or float · played as S01 Predict and discover\nGuess first — then watch what the water says.',
  'instruction': 'Bath time! The little toy duck is about to go in. What do you predict?',
  'items': [C('it-floats', 'it will float', 'duck', 'Bob! The duck sits proudly on top of the water. Was that your guess?'),
            C('it-sinks', 'it will sink', ('bead', {'colour': 'grey'}), 'Down...? No — up it pops! Toy ducks are full of air. Lovely guess to test.')]},
 # ---- playing together (social)
 {'id': 'S07', 'page': 'hideseek', 'badge': 'Hide and seek', 'title': '— coming, ready or not',
  'kind': 'spots', 'target': '', 'hotspots': 3,
  'text': 'Hide and seek · played as S07 Follow the clues\nPip is hiding — look for what gives Pip away.',
  'instruction': 'Ten... nine... coming, ready or not! Tap a clue that shows where Pip hides.',
  'items': [C('wiggly-leaf', 'the wiggling bush', 'leaf', 'That bush is giggling and wiggling... someone is behind it!'),
            C('poking-tail', 'a tail poking out', 'feather', 'A fluffy tail, poking out from the pot. Found you, Pip!'),
            C('little-tracks', 'little footprints', 'tracks', 'Tiny footprints, running towards the washing line...')]},
 {'id': 'E05', 'page': 'parcel', 'badge': 'Pass the parcel', 'title': '— your turn!',
  'kind': 'spots', 'target': 'your-parcel', 'hotspots': 4, 'spot_scale': 0.42,
  'text': 'Pass the parcel · played as E05 Take turns together\nThe music stops — unwrap only on your turn.',
  'instruction': 'The music stops — it is YOUR turn! Tap your parcel, the one with the golden ribbon.',
  'success': 'One layer off! Inside... another layer. Pass it on — “my turn next!” says Juni.',
  'items': [C('junis-parcel', "Juni's parcel", ('parcel', {'colour': 'blue', 'ribbon': 'grey'}), "That one is Juni's to unwrap. Yours has the golden ribbon."),
            C('your-parcel', 'your parcel, golden ribbon', ('parcel', {'colour': 'red', 'ribbon': 'yellow'})),
            C('pips-parcel', "Pip's parcel", ('parcel', {'colour': 'green', 'ribbon': 'grey'})),
            C('nibs-parcel', "Nib's parcel", ('parcel', {'colour': 'pink', 'ribbon': 'grey'}))]},
 {'id': 'E01', 'page': 'feelings', 'badge': 'Feelings faces', 'title': '— how might they feel?',
  'kind': 'cards', 'target': None,
  'text': 'Feelings faces · played as E01 How might they feel?\nEvery face card is a fine answer — talk about why.',
  'instruction': 'The parcel game is over and Pip did not get a turn. How might Pip feel?',
  'items': [C('sad', 'a bit sad', ('face', {'mood': 'sad'}), 'Missing a turn can feel sad. A hug helps — and a turn next time.'),
            C('cross', 'a bit cross', ('face', {'mood': 'cross'}), 'A cross, stampy feeling. Naming it already makes it smaller.'),
            C('okay', 'okay about it', ('face', {'mood': 'happy'}), 'Maybe Pip is okay — watching friends can be fun too!')]},
 # ---- music & making
 {'id': 'U09', 'page': 'patacake', 'badge': 'Pat-a-cake band', 'title': '— make a rhythm',
  'kind': 'seq', 'target': None, 'scenery': sg.scenery_staff,
  'text': 'Pat-a-cake band · played as U09 Make your own rhythm\nLay out claps and taps any way you like, then clap it back.',
  'instruction': 'Pat-a-cake, pat-a-cake! Lay out your own clapping pattern — any way you like.',
  'success': 'The whole band claps your pattern back. Again — a tiny bit faster?',
  'items': [C('clap', 'clap — one big clap', 'hand'),
            C('tap-tap', 'ti-ti — two little taps', ('note', {'kind': 'double'})),
            C('shh', 'shh — hands still', ('note', {'kind': 'rest'})),
            C('ting', 'ting — the little bell', 'bell')]},
]


def build():
    catalogue = sg.load_catalogue()
    os.makedirs(sg.ART, exist_ok=True)
    intro = sg.backdrop('intro', 'The classics', 'games children already love',
                        'I Spy, counting songs, bingo, hide and seek... each played through a catalogue mechanic')
    pages = [{'image': intro, 'text': 'Classic children\'s games, each mapped to a learning-spec mechanic.\nTap Games on any page to swap or refine the game.'}]
    for spec in GAMES:
        pages.append(sg.make_page(spec, catalogue))
    concept = {'id': 'popular-games', 'title': 'The Classics Gallery', 'category': 'learning', 'pages': pages}
    import json
    with open(os.path.join(OUT, 'concept.json'), 'w') as f:
        json.dump(concept, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f'{len(GAMES)} classic games, {len(pages)} pages -> {os.path.relpath(OUT, os.path.join(HERE, ".."))}')


if __name__ == '__main__':
    sys.exit(build())
