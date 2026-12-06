# game-sandbox

> The content and server half of the story-game sandbox: concepts, templates, the dev server
> and the expander live **here**, beside the app rather than inside it. The app carries only a
> thin dev-gated socket (`grow-with-freya/components/sandbox/`) that mounts the real reader and
> engines — that part cannot leave the app, because the engines are the app. This module reads
> the rest of the repository **read-only** (validator, mechanics catalogue, book art) through
> `lib/colearn.js`. How to work on it: [`AGENTS.md`](AGENTS.md).

Prototype a story-page game in minutes: drop a mock picture in a folder, describe the game in a
short `concept.json`, and play it on the simulator or a device **through the real reader and the
real engines** — the exact code that ships. No rebuild between tries; edit the JSON and tap
Reload.

This is how new game ideas are directed before a book exists, and how each new engine family is
exercised while it is being built. The concept format is the app's own `LearningChallenge`
contract (`grow-with-freya/types/story.ts`) with defaults filled in — nothing here invents a
second schema.

## The loop

1. **Copy a template** from `templates/` into `concepts/<your-name>/concept.json` (paths below
   are relative to `game-sandbox/`)
   (`tap-scene-count`, `tap-scene-find`, `choose` — the families with engines today).
2. **Drop art** beside it (`concepts/<your-name>/art/…`) and point `image` fields at it.
   Existing book art can be reused without copying: `repo-art/<book>/<page>/…` serves
   read-only from `grow-with-freya/assets/stories/`.
3. **Serve it**:

   ```bash
   node serve.js <your-name>
   ```

4. **Or skip the app entirely — the storybook workbench.** On the simulator, boot the dev
   client straight into the reader + games rail, with no splash, sign-in, home or screen-time
   chrome. From the repository root:

   ```bash
   cd grow-with-freya && SANDBOX_URL=http://localhost:8765 npm run storybook
   ```

   The games rail starts open on the left; flip pages with the reader's arrows and the rail
   follows. Seed links are only needed on a physical device.
5. **Open the printed seed link** (the `xcrun simctl openurl booted …` line for the simulator;
   scan/enter the link on a device on the same network). Only a development or E2E build
   answers it — a shipped app ignores seed links entirely. Two things learned on device:
   - The seed door also needs the running bundle's gateway to be local: start Metro as
     `EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_GATEWAY_URL=http://localhost:8080 npx expo start --dev-client`
     when the checkout's `.env` points anywhere else (`services/e2e-state.ts` `isE2eAllowed`).
   - Open the link **after** the app has finished launching; a link that arrives while the app
     is still starting is missed (the listener subscribes after hydration) — just open it again.
6. **Play, edit, Reload.** The chip row at the top of the screen:
   - **Reload** — refetches the concept and art and replays from the page in view.
   - **Games** — every catalogue game, one subject at a time (maths, language, music, science,
     social, creative), each tab counting the games that can play on the page in view. A game
     plays when the app has its engine and the page already has what it needs: picture cards for
     a `choose` game, tap spots for a `tap_scene` game. Greyed games say why not (no engine yet,
     needs cards, needs spots, too few). Picking one **tries** it: the page's own cards or spots
     are recast as that game (`lib/recast.js`: same items and outcomes, the target kept when it
     still fits, a capped game keeps the target first, the game's name standing in for its words)
     and the book reopens on that page with the game open. Nothing is written while you try.
     **Keep** writes the tried game into that page of `concept.json` (the file before is saved
     as `concept.json.bak`), ready for you to write its real words; **Back to the written game**
     stops trying it. Trials live in the server's memory, so restarting it forgets them.
   - **Measure** — tap the art to read a point, drag to read a rectangle, in master fractions
     (the space `hotspot` and `stateAfter` are written in). Every measurement also lands in
     `concepts/<your-name>/measurements.jsonl` on the laptop, ready to paste, marked with the
     page in view.
   - **1-2 / 2-4 / 4+** — cycles the child band, so each `byAge` rung can be played.
   - **⚠ n** — validator findings (Colearn's `scripts/lib/learning-challenges.js`, required at runtime so the catalogue never drifts) plus any page whose
     family has no engine yet; the sandbox warns and plays what it can, it never blocks.

## concept.json in one glance

```jsonc
{
  "title": "Demo: hang the lanterns",
  "pages": [
    { "image": "art/before.webp", "text": "The page before sets the scene." },
    { "image": "art/game.webp", "text": "Narration for the game page.",
      "challenge": {
        "mechanicId": "M01",              // from Colearn scripts/learning/mechanics.json — the
                                           // UK/EYFS-based games spec; family, adapter,
                                           // assessment and domain follow from it
        "skillId": "math.count-to-3",     // the catalogue skill this game grows (EYFS skills view)
        "instruction": "Tap each hook",   // plain strings become all-band, English copy
        "advanceOnComplete": true,
        "items": [
          { "id": "first-hook", "label": "first hook",
            "hotspot": { "position": { "x": 0.44, "y": 0.27 }, "size": { "width": 0.11, "height": 0.11 } },
            "outcome": { "stateAfter": { "image": "art/first-lantern.webp",
                         "position": { "x": 0.38, "y": 0.28 }, "size": { "width": 0.16, "height": 0.22 } } } }
        ]
      } },
    { "image": "art/after.webp", "text": "The page the finished game turns to." }
  ]
}
```

Anything the full contract allows can be written explicitly (`copy` per band and language,
`byAge` per band, `target`, `tips`, …) and wins over the defaults. `concepts/demo-lanterns/`
replays the real Lantern Bridge counting game from pure JSON and existing art — prove the loop
with it first:

```bash
node serve.js demo-lanterns
```

## The spec gallery

`concepts/spec-gallery/` is one playable page per catalogue game that has an engine (37 today:
choose, tap-scene and sequence), with neutral spec-card art instead of story paintings. Each
page's words come from the learning spec itself: the skill label as the page text, the
progression steps as the hints, the mechanic's feel as the grown-up prompt. It is generated —
never edit it by hand:

```bash
python3 tools/spec-gallery.py     # rerun after a catalogue change
node serve.js spec-gallery
```

The expand tests prove every example agrees with the catalogue (family, adapter, assessment,
domain, item counts, targets, bands) through the real validator.

## The classics gallery

`concepts/popular-games/` is the games families already know — I Spy, counting songs,
threading beads, stacking cups, rhyme time, first-next-last story cards, fridge letters,
picture bingo, Kim's "what's missing?", shadow puppets, sink-or-float, hide and seek,
pass the parcel, feelings faces, pat-a-cake rhythms — each played through a real catalogue
mechanic so it keeps that mechanic's skill, bands, guided repair and open/guided behaviour
(18 games over the three built families). Same contract as the spec gallery: generated,
never hand-edited, proven by the same expand tests.

```bash
python3 tools/popular-games.py    # reuses tools/spec-gallery.py
node serve.js popular-games
```

Classics that need engines we have not built yet, so they are absent on purpose: memory
pairs (no flip-state family in the catalogue), jigsaws and shape sorters (`snap_build`),
sorting into bins (`assign_sort`), mazes (`navigate`), clap-along and freeze-dance
(`music_audio`), pouring and sharing out (`quantities`), colouring and tracing
(`trace_draw`). Speed-and-timer games (snap, whack-a-mole) are excluded by the calm-UX
rules, not by missing engines.

## Companion packs — the deep-game layer

Page challenges are deliberately one beat each (Phase 12 pacing). The app's richer layer is
the experience pack (place engine: staged missions, a reacting host, sounds, per-state art),
and the sandbox can serve those too: each pack lives in `packs/<dir>/pack.json` plus its art
and sounds inside the concept folder, and the app's workbench grows a **Packs** chip that
lists them by mission title — pick one and it plays through the real `ExperienceShell`,
loading every file off this server (`GET /packs` for the manifests; each pack's files ride
the ordinary `/f/packs/<dir>/...` route). Prompt keys in a dev pack are literal English on
purpose — the app shows missing i18n keys verbatim — and a graduating pack gets real keys
and translations (plus its own `bridges.*` entry; dev packs borrow the counting one).

Two live so far, both under `concepts/popular-games/packs/`:
- **five-little-ducks** (`tools/five-ducks-pack.py`): the whole song as a five-stage
  mission — tap a duckling and it swims over the hill, the prompts count down the pond
  verse by verse, and when the last one goes Mama calls them all home.
- **i-spy** (`tools/i-spy-pack.py`): a round of I Spy in a dusk garden — Olly the Owl
  spies from his branch, the child hunts each find and pops it in the spy basket. The
  youngest band names the thing, the middle band calls the colour, the oldest gets riddles
  and ends by finding TWO blues; goals are cumulative so the count badge counts the basket.

`lib/pack-check.js` holds packs to the same standard as concepts (every layer, state,
start, zone, sound, reaction and stage goal must resolve, and every named file must
exist); its tests prove each shipped pack clean and 18 sabotaged packs caught.

## When a concept graduates

A concept that works is design, not shippable content: real books are produced by the ai-tools
pipeline, which renders art, writes the same `learningChallenge` blocks, translates them, and
exports through the Phase 12 checklist (`PHASE-12-LEARNING-LIBRARY.md` §6). Carry the concept's
mechanic, hotspot geometry and copy over as the brief.

## Tests

```bash
node --test lib/*.test.js
```
