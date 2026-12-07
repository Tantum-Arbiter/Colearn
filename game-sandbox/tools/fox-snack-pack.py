#!/usr/bin/env python3
"""Assemble the 'A Snack for Bramble' experience pack for Little Fox Meets a Friend.

Unlike the painted packs (five-little-ducks, i-spy), this pack's art is generated
storybook illustration: masters come from the gpt-image-generator-browser run that
referenced the approved page-14 art and character sheets. This tool does not paint —
it trims the transparent cutouts to their alpha boxes, sizes the plates to the two
device canvases, writes every object/zone frame, and emits pack.json.

Run from game-sandbox/:  python3 tools/fox-snack-pack.py
Masters live in concepts/little-fox/masters/ (regenerate with the scratchpad
fox-snack-gen driver through the signed-in Chrome; chatgpt.com output is not
byte-stable, so re-running changes every master).
"""
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CONCEPT = ROOT / "concepts" / "little-fox"
MASTERS = CONCEPT / "masters"
PACK = CONCEPT / "packs" / "snack-for-bramble"
SOUND_SRC = ROOT / "concepts" / "popular-games" / "packs" / "i-spy" / "sounds"

TABLET = (1448, 1086)
PHONE = (1086, 1448)


def trim(master: str, pad: int = 8, threshold: int = 0) -> Image.Image:
    """Crop to the alpha bounding box. A threshold > 0 ignores faint pixels —
    the generated masters carry wide soft-shadow halos that otherwise keep the
    visible subject at ~60% of its frame."""
    image = Image.open(MASTERS / f"{master}.webp").convert("RGBA")
    if threshold:
        box = image.getchannel("A").point(lambda a: 255 if a > threshold else 0).getbbox()
    else:
        box = image.getbbox()
    if box is None:
        raise SystemExit(f"{master} has an empty alpha channel")
    left = max(box[0] - pad, 0)
    top = max(box[1] - pad, 0)
    right = min(box[2] + pad, image.width)
    bottom = min(box[3] + pad, image.height)
    return image.crop((left, top, right, bottom))


def save_cutout(art_dir: Path, name: str, master: str, height: int) -> tuple[int, int]:
    """Trim a master cutout, scale to the design height, save; return (w, h)."""
    treat = name in ("daisy", "berry", "clover")
    image = trim(master, threshold=40 if treat else 0)
    if name == "daisy":
        # The daisy master is mostly stem; keep the flower head so the whole
        # box reads as petals, or a big frame still looks berry-sized.
        image = image.crop((0, 0, image.width, round(image.height * 0.58)))
        box = image.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
        if box:
            image = image.crop(box)
    width = round(image.width * height / image.height)
    image = image.resize((width, height), Image.LANCZOS)
    image.save(art_dir / f"{name}.webp", quality=92)
    return width, height


def save_plate(art_dir: Path, master: str, size: tuple[int, int]) -> None:
    """Centre-crop a plate master to the target aspect, scale, save as scene.webp."""
    image = Image.open(MASTERS / f"{master}.webp").convert("RGB")
    target_w, target_h = size
    target_ratio = target_w / target_h
    ratio = image.width / image.height
    if ratio > target_ratio:  # too wide: crop sides
        crop_w = round(image.height * target_ratio)
        x = (image.width - crop_w) // 2
        image = image.crop((x, 0, x + crop_w, image.height))
    else:  # too tall: crop top-light (keep the ground; sky loses more)
        crop_h = round(image.width / target_ratio)
        y = round((image.height - crop_h) * 0.42)
        image = image.crop((0, y, image.width, y + crop_h))
    image = image.resize(size, Image.LANCZOS)
    image.save(art_dir / "scene.webp", quality=90)


# ---------------------------------------------------------------------------
# Layout. Frames are in canvas pixels per device; tuned against the generated
# plates (slate centre-low, root hollow upper right, brook behind).
# Each entry: (x, y) centre-ish anchor for the object's frame top-left.

CUTOUTS = {
    # name            master            tablet-h  phone-h
    "finn-idle": ("finn-idle", 360, 330),
    "finn-cheer": ("finn-cheer", 370, 340),
    "bramble-ball": ("bramble-ball", 150, 140),
    "bramble-peek": ("bramble-peek", 170, 158),
    "bramble-happy": ("bramble-happy", 240, 220),
    # Treats run larger than their painted look-alikes in the plate: the scene
    # art carries its own daisies and clovers, and a find must read as THE one
    # to tap (and give small fingers a target), not blend into scenery.
    "berry": ("treat-berry", 110, 118),
    "daisy": ("treat-daisy", 205, 215),
    "clover": ("treat-clover", 122, 130),
}

LAYOUT = {
    "tablet": {
        "size": TABLET,
        "finn": (10, 1020),
        "bramble": (1130, 720),
        # Keep every start right of x≈250: the workbench's games rail overlays
        # the scene's left column on tablets and would swallow those taps.
        "zone": (460, 650, 480, 160),
        "starts": {
            "berry-1": (1180, 740),
            "berry-2": (660, 540),
            "berry-3": (1250, 905),
            "daisy-1": (300, 445),
            "daisy-2": (680, 870),
            "clover-1": (545, 895),
            "clover-2": (1040, 935),
        },
    },
    "phone": {
        "size": PHONE,
        "finn": (30, 1235),
        "bramble": (820, 925),
        "zone": (300, 760, 420, 150),
        "starts": {
            "berry-1": (945, 1045),
            "berry-2": (60, 1175),
            "berry-3": (950, 1250),
            "daisy-1": (520, 1000),
            "daisy-2": (200, 1140),
            "clover-1": (580, 1270),
            "clover-2": (720, 1300),
        },
    },
}


def stages(sequence):
    """Cumulative stage goals: each stage keeps every earlier kind's count."""
    goal: dict[str, int] = {}
    made = []
    for kind, need, prompt in sequence:
        goal = {**goal, kind: need}
        made.append({"goal": dict(goal), "promptKey": prompt})
    return made


BANDS = {
    "1-2": {
        "gesture": "tap",
        "stages": stages(
            [
                ("berry", 1, "Pop a blackberry on the slate for Bramble!"),
                ("berry", 2, "She's peeking! One more berry!"),
            ]
        ),
    },
    "2-4": {
        "gesture": "tap",
        "stages": stages(
            [
                ("berry", 1, "Bramble is hiding in her prickles. Put a juicy blackberry on the slate!"),
                ("daisy", 1, "She peeked! Now a white daisy, laid down gently."),
                ("berry", 2, "Another blackberry — make it two!"),
                ("clover", 1, "And a lucky green clover to nibble."),
            ]
        ),
    },
    "4+": {
        "gesture": "tap",
        "stages": stages(
            [
                ("berry", 1, "Bramble is curled up shy. Find something juicy, purple and sweet for the slate…"),
                ("daisy", 2, "She's peeking! Now flowers white as snow — can you find TWO daisies?"),
                ("clover", 2, "Lovely! Next, lucky leaves of green — TWO clovers."),
                ("berry", 3, "A feast! Make it THREE blackberries — count them as you go!"),
            ]
        ),
    },
}


def frames(device: str):
    layout = LAYOUT[device]
    column = 1 if device == "tablet" else 2
    art: dict = {"width": layout["size"][0], "height": layout["size"][1]}
    layers = [{"id": "scene", "file": f"art/{device}/scene.webp",
               "frame": {"x": 0, "y": 0, "w": layout["size"][0], "h": layout["size"][1]}, "z": 0}]

    def dims(name: str) -> tuple[int, int]:
        width, height = SIZES[device][name]
        return width, height

    for name, state_of in (("finn-idle", "finn"), ("finn-cheer", "finn"),
                           ("bramble-ball", "bramble"), ("bramble-peek", "bramble"),
                           ("bramble-happy", "bramble")):
        anchor = layout[state_of]
        width, height = dims(name)
        layers.append({"id": name, "file": f"art/{device}/{name}.webp",
                       "frame": {"x": anchor[0], "y": anchor[1] - height, "w": width, "h": height},
                       "z": 5})

    for treat in ("berry", "daisy", "clover"):
        width, height = dims(treat)
        layers.append({"id": treat, "file": f"art/{device}/{treat}.webp",
                       "frame": {"x": 0, "y": 0, "w": width, "h": height}, "z": 6})

    starts = {}
    for object_id, (x, y) in layout["starts"].items():
        kind = object_id.rsplit("-", 1)[0]
        width, height = dims(kind)
        starts[object_id] = {"x": x, "y": y, "w": width, "h": height}

    zx, zy, zw, zh = layout["zone"]
    art["layers"] = layers
    art["starts"] = starts
    art["zones"] = {"slate": {"x": zx, "y": zy, "w": zw, "h": zh}}
    return art


SIZES: dict[str, dict[str, tuple[int, int]]] = {"tablet": {}, "phone": {}}


def build() -> None:
    for device in ("tablet", "phone"):
        art_dir = PACK / "art" / device
        art_dir.mkdir(parents=True, exist_ok=True)
        save_plate(art_dir, "plate-landscape" if device == "tablet" else "plate-portrait",
                   LAYOUT[device]["size"])
        for name, (master, tablet_h, phone_h) in CUTOUTS.items():
            height = tablet_h if device == "tablet" else phone_h
            SIZES[device][name] = save_cutout(art_dir, name, master, height)

    sounds_dir = PACK / "sounds"
    sounds_dir.mkdir(exist_ok=True)
    for sound in SOUND_SRC.glob("*.m4a"):
        shutil.copy(sound, sounds_dir / sound.name)

    cover = Image.open(
        Path("/Users/cole/Workspace/ai-tools/gpt-image-generator-browser/output/"
             "little-fox-meets-a-friend/pages/page-14/final.webp")
    ).convert("RGB")
    cover.thumbnail((720, 720), Image.LANCZOS)
    cover.save(PACK / "art" / "cover.webp", quality=88)

    objects = [
        {"id": "finn", "labelKey": "Finn the fox",
         "layerByState": {"idle": "finn-idle", "cheer": "finn-cheer"}, "initial": "idle"},
        {"id": "bramble", "labelKey": "Bramble the hedgehog",
         "layerByState": {"ball": "bramble-ball", "peek": "bramble-peek", "happy": "bramble-happy"},
         "initial": "ball"},
    ]
    for object_id in LAYOUT["tablet"]["starts"]:
        kind = object_id.rsplit("-", 1)[0]
        label = {"berry": "A juicy blackberry", "daisy": "A white daisy", "clover": "A green clover"}[kind]
        objects.append({"id": object_id, "kind": kind, "labelKey": label,
                        "layerByState": {"waiting": kind}, "initial": "waiting",
                        "placeable": {"zones": ["slate"]}})

    pack = {
        # The id carries a revision: the shell keys its resume-save by pack id,
        # so without a bump an in-progress save resumes over a CHANGED pack —
        # old geometry, old stage — and layout edits never reach the player.
        "id": "snack-for-bramble-r2",
        "version": 2,
        "checksum": "dev",
        "engine": "place",
        "world": "the-babbling-brook",
        "minAppVersion": "1.0.0",
        "cover": "art/cover.webp",
        "art": {"tablet": frames("tablet"), "phone": frames("phone")},
        "host": {
            "objectId": "finn",
            "reactions": {
                "hum": {"move": "bob", "ms": 480, "sound": "hum"},
                "laid": {"move": "nod", "ms": 460, "sound": "chime"},
                "wonder": {"move": "turn", "ms": 520, "sound": "bloop"},
                "cheer": {"move": "cheer", "ms": 900, "sound": "chime"},
            },
        },
        "objects": objects,
        "zones": [{"id": "slate", "labelKey": "The slate rock",
                   "accepts": ["berry", "daisy", "clover"], "capacity": 7}],
        "rules": [
            {"when": {"tap": "finn"}, "then": [{"react": "hum"}]},
            {"when": {"hold": "finn", "ms": 500}, "then": [{"react": "cheer"}]},
            {"when": {"tap": "bramble"}, "then": [{"play": "bloop"}]},
            {"when": {"dropInto": {"zone": "slate"}}, "then": [{"play": "pop"}]},
            {"when": {"refused": True}, "then": [{"react": "wonder"}]},
            {"when": {"countEquals": {"zone": "slate", "value": 1}},
             "then": [{"set": "bramble", "state": "peek"}]},
            {"when": {"countEquals": {"zone": "slate", "value": 3}},
             "then": [{"set": "bramble", "state": "happy"}]},
        ],
        "missions": [
            {
                "id": "a-gentle-snack",
                "titleKey": "A Snack for Bramble",
                "aimKey": "Lay woodland treats on the slate, and shy Bramble will uncurl to join the picnic.",
                "promptKey": "Bramble is hiding in her prickles. What would coax her out?",
                "grownUpKey": "Name each treat together as your child places it. The game is the book's own lesson: gentle patience, not grabbing — Bramble comes out when the slate looks friendly.",
                "byAge": BANDS,
                "rules": [
                    {"when": {"stageMet": True}, "then": [{"react": "laid"}]},
                    {"when": {"missionMet": True},
                     "then": [{"set": "bramble", "state": "happy"},
                              {"set": "finn", "state": "cheer"},
                              {"play": "tada"},
                              {"react": "cheer"},
                              {"complete": True}]},
                ],
                "bridgeActivityId": "counting",
                "minutes": 4,
            }
        ],
        "sounds": {name: {"file": f"sounds/{name}.m4a"}
                   for name in ("pop", "bloop", "hum", "chime", "tada")},
        "keys": {},
    }

    (PACK / "pack.json").write_text(json.dumps(pack, indent=2) + "\n")
    print(f"wrote {PACK / 'pack.json'}")
    print(f"art: {sum(1 for _ in (PACK / 'art').rglob('*.webp'))} webp files")


if __name__ == "__main__":
    build()
