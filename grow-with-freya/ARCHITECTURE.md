---
title: "Frontend Architecture — Grow with Freya"
type: architecture
status: living
owner: CoLearn
tags: [architecture, frontend, mobile, react-native, expo]
updated: 2026-10-02
---


# Frontend Architecture -Grow with Freya

> **For LLMs / AI agents**: This README is the authoritative reference for the frontend app architecture.
> Read this file before modifying services, data flow, or navigation. If you change architecture, **update this file**.

## Overview

**Grow with Freya** is a React Native app built with Expo (SDK 57) for iOS and Android.
It is an interactive children's storybook app with localized content, music challenges,
voice recording, and parental controls. The app is written in TypeScript using Expo Router
for navigation and Zustand for state management.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Expo (Managed Workflow) | SDK 57 |
| Language | TypeScript | 6.0 |
| Runtime | React Native | 0.86 |
| Navigation | Expo Router | 57 |
| State | Zustand + AsyncStorage | 5.0 |
| Animations | React Native Reanimated | 4.5 |
| Auth | Google Sign-In + Apple Auth | -|
| Analytics | Sentry | 7.11 |
| i18n | i18next + react-i18next | 24 / 15 |
| Audio | expo-audio | 57 |
| Images | expo-image | 57 |
| Build | EAS Build | -|

## App Architecture

```
app/
├── _layout.tsx              ← Root layout: providers, orientation, navigation state machine
├── index.tsx                ← Entry point (redirects to _layout)

components/
├── onboarding/             ← First-launch tutorial flow
├── auth/                   ← Login screens (Google, Apple, guest mode)
├── home/                   ← Returning-user home: welcome, continue, journey stats, achievements (see below)
├── main-menu/              ← Legacy 3D coverflow carousel (behind `useHomeScene`)
├── stories/                ← Story reader, page rendering, interactions
│   ├── story-book-reader.tsx    ← Core reader: page navigation, mode selection, overlays
│   ├── music-challenge-ui.tsx   ← Note buttons, sequence progress, blow detection
│   ├── instrument-picker-overlay.tsx  ← Instrument selection carousel
│   ├── story-garden/            ← Story Garden catalogue + book-opening ritual (flagged)
│   └── reader/                  ← Auto-hiding reader chrome, page-edge navigation
├── music/                  ← Music mode screens (practice, freeplay)
├── account/                ← Settings, language, screen time, profile
├── owl-guide/              ← The owl's guided tours (spotlight + speech bubbles)
└── ui/                     ← Shared UI components
    └── earth-horizon.tsx        ← The world at a page's edge: the painted planet standing at the foot of the home page and the splash, and hanging upside down from the top of every page below (`constants/earth.ts` owns the geometry)

services/
├── api-client.ts           ← HTTP client: auth headers, token refresh, timeouts
├── auth-service.ts         ← Google/Apple OAuth → gateway → JWT tokens
├── batch-sync-service.ts   ← Content sync orchestrator (the big one)
├── cache-manager.ts        ← Local file cache for stories + images
├── story-loader.ts         ← Merges bundled + CMS stories
├── story-sync-service.ts   ← Legacy sync (being replaced by batch-sync)
├── version-manager.ts      ← Local vs server version comparison
├── music-asset-registry.ts ← Local instrument/note/song asset registry
├── sequence-matcher.ts     ← Note sequence matching logic
├── i18n.ts                 ← 14-language internationalization
├── sentry-service.ts       ← Crash reporting (opt-in)
└── ...

store/
└── app-store.ts            ← Zustand store: onboarding, auth, UI, screen time

types/
└── story.ts                ← Story, StoryPage, MusicChallenge, LocalizedText types

hooks/
├── use-music-challenge.ts  ← State machine for music interactions
├── use-breath-detector.ts  ← Mic-based blow detection
├── use-mic-permission.ts   ← Shared singleton mic permission
├── use-voice-recording.ts  ← Story narration recording
├── use-accessibility.ts    ← Text scaling, tablet detection
└── ...
```

## Content Sync Architecture

This is the most critical system in the app. It ensures clients get new stories without
re-downloading unchanged content.

### Sync Flow (BatchSyncService.performBatchSync)

```
1. VERSION CHECK (1 API call)
   VersionManager.checkVersions() → GET /api/stories/version
   → If server unreachable → use cached content (offline mode)

2. DELTA SYNC (1 API call, on every launch)
   POST /api/stories/delta
   → Send: {clientVersion, storyChecksums, achievementChecksums}
   → Receive: changed stories (only when behind), deleted ids, the catalogue with fresh
     signed thumbnails, and changed badge definitions + removed badge ids
   → Bundled stories that changed are saved to the cache; CMS-only stories stay in the
     catalogue (CatalogService) until the family downloads one
   → Badge definitions go to AchievementDefinitionsService (art fetched once)

3. ON-DEMAND DOWNLOAD (StoryDownloadService.downloadStory)
   GET /api/stories/{id}/download → the full story
   → POST /api/assets/batch-urls for uncached images → download 5 at a time
   → Deleting a story sends DELETE /api/stories/{id}/download so it no longer counts
     against the plan's limit
```

Story checksums are one canonical-JSON SHA-256 shared by the upload script, `cms-manager` and
the gateway (`scripts/lib/story-checksum.js`, `StoryChecksums.java`), held to
`contract-fixtures/story-checksums.json`.

## Authentication Flow

```
App launch → check stored JWT in SecureStore
  ├─ Valid token → authenticated, proceed to main menu
  ├─ Expired token → POST /auth/refresh with refreshToken
  │   ├─ Success → new tokens, proceed
  │   └─ Failure → show login screen
  └─ No token → show onboarding → login screen (or guest mode)

Login options:
  ├─ Google Sign-In → Google SDK → idToken → POST /auth/google → JWT pair
  ├─ Apple Sign-In → Apple SDK → idToken → POST /auth/apple → JWT pair
  └─ Guest Mode → skip auth, limited features, no cloud sync
```

Tokens are stored in `expo-secure-store` (encrypted keychain on iOS, encrypted prefs on Android).
The `ApiClient` automatically attaches `Authorization: Bearer <token>` to all `/api/*` requests
and handles token refresh transparently.

### The login page's animals

The hero on the login card is a bear, a bunny and a fox reading under a dome of stars, and
they are alive (operator request 2026-09-22): each sways about its feet on its own beat and
breathes (`components/auth/login-hero.tsx`). The painting was one flat image, so
`scripts/prepare-login-animals.py` cuts it into layers, once, from `hero-animals.webp`: a random
walk seeded by colour tells the six regions apart (dome, each animal, book, mist; the bunny's
ears are seeded on their lavender shell as well as the pink inside, since with seeds only on the
pink the walk gave the whole shell to the sky and the ears peeled apart on every lean); each
animal is cut two pixels outside its outline so its layer carries its whole painted contour and
nothing of the background, except that the bunny also carries its glow (a ring fading out over
32 px, the stars in it left in the sky), since its ears lean far over that glow and the glow's
edge left behind read as a doubled ear (a ring of carried background on every animal moved the
dome's rim with the bear; a hole cut wider and filled from the glow drew a pale line round
every animal; a hole cut exactly to the outline left half the contour behind as a dark hairline
on every lean); the dome is filled where the animals were from the colours beyond that contour,
with a pyramid fill blurred well inside, so at rest the stack is the painting and a lean shows
only a soft shade of sky; and everything below the book's top edge, the glowing spine included,
belongs to the book, which is drawn in front of the animals. Sways are about a degree (less for
the bunny, whose ears are long levers). `hero-animals.json` records every frame as fractions and
`constants/login-hero-art.ts`, generated by the same script, is the module the app requires the
layers from.

Nothing is drawn over the painting and the faces never change. A traced SVG mouth that widened,
opening-mouth gestures, blinking lids cut from the animal's own fur, and a slot for a second
"beaming" painting to cross-fade into were all built and taken out on 2026-09-22 (operator's
call). The sway reads one clock (`HERO_LOOP_MS`, 120 s; every rhythm in `HERO_RHYTHM` divides it,
so the loop wraps without a jump) through a pure worklet, `swayPose` in
`constants/login-hero.ts`. The three never rock in step. Under Reduce Motion the clock stays at
zero and the animals hold the painted pose.

## The family's data, synced (Phase 8 C)

`services/child-sync-service.ts` keeps one **child document** per child on the gateway
(`/api/children/{childId}`): alias, avatar, age bucket, language, text size, favourites, per-story
progress, finished books, challenge counts, earned badges, screen-time and reminder settings.

- **When.** On launch after sign-in, and 2 s after any synced field changes
  (`startAutoSync`, debounced). Guests never sync.
- **Checked first** (`sanitiseChildDocument`, 2026-10-29). A document from the gateway was written
  by some device on the account and is applied here and written back, so nothing in it is trusted
  until it meets the gateway's own bounds: a child id of `[A-Za-z0-9_-]{1,100}`, a non-negative
  integer version, nickname 1–20 characters, avatar id `[a-z0-9-]{1,40}`, a supported language,
  text size 0.5–2.0, lists capped at 500/1000 well-formed ids, progress entries within range,
  the three known challenge counts, boolean settings, and at most fifty well-formed reminders.
  A field that fails is dropped; a document with no usable id or version is refused and the sync
  reports `failed` rather than write anything. The child id is URL-encoded in the request path.
- **Merge** (`services/child-document.ts`), using the last document both sides agreed on (the
  *base*): lists that only grow (finished books, badges) are united; counts take the larger;
  everything else is last-writer-wins against the base. With no base (a new phone), the account
  wins and favourites are united. A value absent on the phone never erases the account's.
- **Conflicts.** The `PUT` carries the version last read; `409 GTW-414` returns the current
  document, which is merged and written again (up to 3 attempts).
- **No times leave the phone.** Progress is outcomes; `achievementUnlockedAt` and screen-time
  history stay local.
- **Consent.** The parent's consent is recorded once per policy version (`POST /api/consents`).

## Badges (Phase 8 D)

Badges are data (`components/progress/achievements.ts`). Sixteen definitions are bundled with
the app; CMS definitions arrive through delta sync and replace a bundled one of the same id when
their `version` is at least as high. `evaluateAchievements` judges them from **facts** in the
store — `finishedStoryIds` (finished, not merely opened), `challengeCounts` per kind, and
`earnedAchievementIds` — and never takes an earned badge away. The reader reports challenges and
finishes through `useAchievementEvents`, which also grants any `awards` the book names. The
authoring side is in `scripts/cms-achievements/` (see `ACHIEVEMENTS-PLAN.md` §6.2).

## Subscriptions and the gateway (Phase 8 E)

RevenueCat stays the source of the tier on the phone. After sign-in the app logs RevenueCat in
with the gateway account id (`subscription-service.ts` `identifyAccount`), so the gateway can look
the family up by that id. The gateway keeps its own snapshot of the subscription and checks paid
downloads against it, asking RevenueCat only at lifecycle boundaries (PHASE-8 §7).

The app keeps that snapshot current: after a purchase, restore or a tier change RevenueCat reports,
it calls `refreshServerEntitlement()` (`services/entitlement-refresh.ts`) without waiting for it.
When the gateway refuses a download (`GTW-416`, `GTW-417`) that the phone believes is paid for,
`StoryDownloadService` refreshes and retries once before reporting the refusal like the app's own
access check. The app never sends its tier as proof; the gateway asks RevenueCat.

## Voice recordings stay on the phone

Choosing **Record** asks the parents-only question first (`MODE_OPTIONS` `grownUpsOnly`), so
recordings are made by grown-ups. They live in the app's documents folder and are never sent to
the gateway. On Android, Auto Backup is switched off (`android.allowBackup: false` in
`app.config.js`, held by `__tests__/config/android-backup.test.ts`), so they never leave the
phone there either; on iOS the device's own iCloud backup still includes them. Syncing them was
built and then dropped by the operator on 2026-09-24 (PHASE-8 §8).

## Orientation Strategy

- **Phones**: Locked to `PORTRAIT_UP` everywhere except the story reader
- **Tablets (≥768px short edge)**: All orientations allowed
- **Story reader**: Unlocks all orientations so stories can be read in landscape
- On exit from story reader, orientation re-locks to portrait (phones only)

`hooks/use-story-orientation.ts` owns this. `app/_layout.tsx` calls its
`applyDefaultOrientation()` helper for the app-launch and view-change defaults.

**The turn prompt holds the turn.** While "Turn the screen together" is up, a phone is freed to
turn (`allowTurnForPrompt()`, `OrientationLock.DEFAULT`), and that freedom is the prompt's until it
is answered: `applyDefaultOrientation()` leaves a phone alone while the hold is on, and
`endTurnForPrompt()` gives it up -- called as the book starts to open (the turn, or "Open the book
for me") and, on Back, before the portrait lock is asked for again. Without the hold, anything
that re-ran the app's start-up defaults put the portrait lock back under a prompt still waiting:
the screen stopped following the phone and only the fallback button worked. A live code refresh
does exactly that, which is how it showed up -- on a simulator, where there is no accelerometer
to notice the turn instead. Tablets are never held and never locked. "Open the book for me" is a
fallback beside the turn, never instead of it.

The hook's `lockLandscape()` / `lockPortrait()` resolve on the **emitted
`orientationChange` event** (with a 1500 ms fallback), not on a fixed `setTimeout`.
This matters: the Story Garden's book-opening bridge keeps one book rendered across
the rotation and counter-rotates it to stay upright, which is only believable if the
settle is frame-accurate rather than approximated.

### Journey page headers, and where the grown-ups door is

The grown-ups control lives only on the Profile page, as a gear with the word "Grown-ups" beside
it; the main menu has none (operator decision 2026-09-19). The journey pages' left control is a
house with the word "Home" (`common.home`, all fourteen locales). Both are `CircleActionButton`s
given a `label`, which makes them a pill the height of the round button.

Headers are laid out by `components/child-ui/balanced-header-row.tsx`: both side slots take the
width of the wider control, so the title stays in the middle of the screen whether the right
side holds a round speaker or a labelled pill. The title always keeps a third of the row -- the
sides are capped at what is left, a long label ("Dla dorosłych") shrinks to fit its side, and
`PageTitle` itself shrinks to 70% before it would clip.

The main menu's speaker is the same `CircleActionButton` (`home-sound-button`), hung from the
same line (`journeyHeaderTop` in `components/child-ui/tokens.ts`) at the same side margin
(`contentMargin`), so it does not jump when a journey page slides in. A long press still opens
the volume controls there.

### Full-screen overlays opened from a page cover the bar

The plans (`SubscriptionOverlay`) and the trial's end (`TrialEndUpgradeOverlay`) are rendered
inside whichever page opens them, so their zIndex only counts within that page -- and the journey
bar is drawn above every page. They call `useCoversJourneyBar(visible)`
(`components/child-ui/journey-bar-cover.tsx`); while any overlay covers, `JourneyBarOutlet` draws
nothing, so the bar is hidden behind them and cannot be tapped. That module must import nothing
but React: when the hook lived in `journey-bar-slot.tsx` the overlays closed an import loop, the
hook arrived undefined on device and the whole screen stopped taking taps. A test guards it.

### The library's theme chooser

Under "Choose a theme" and its Filter button, Stories, Learning and Music share one glass capsule
(`StoryFilterBar` in `components/stories/catalogue/story-filter-bar.tsx`, numbers in `THEME_BAR`):
each a segment with its art beside its label, the chosen one lit inside the capsule with the
purple fill, bright rim and glow the tiles had, the others' labels a little softer. One line high
(56 pt on a phone, 64 on a tablet). It replaced three boxed tiles, art over label, at the
operator's picture (2026-10-04). The segments keep the tiles' test ids (`story-theme-tile-*`) and
the tour's `tilesRef` points at the capsule.

**It stops under the tagline while the shelves scroll on (2026-10-05).** The chooser is no longer
part of the scrolling column. It is drawn above the planet and the header (`catalogue-chooser`,
`zIndex` 11, so the tagline's halo cannot dim it), and the column keeps an empty
`catalogue-chooser-room` of its measured height where it used to sit, so the shelves rest where
they did. It rides up with the page from there and stops where `chooserStop` in
`constants/catalogue-chooser.ts` says. The capsule stops `clearance` (8 pt) below the lowest
letter of the tagline's second line, and the Filter button stops at least that far below the title
row. The letter depth comes from `taglineWordsDepth` in `page-tagline.tsx`, which measures the
line's ends down its arch with the greeting's advance table. On the phone in the picture it
stops at 128 pt, the capsule's top at 170.

Over the last 32 pt before it stops, "Choose a theme", its star and the tagline's gold star fade
out (`chooserHeadingFade`), and they fade back in on the way down. The Filter button stays, and
its pills open beneath the capsule wherever it is. A band of sky (`skyBand` in
`night-palette.ts`, colours sampled at the height they sit) fades in behind the stopped chooser
over the 12 pt gap that rested above the first shelf, so the shelves pass behind it and not
through it.

All of this runs on the native driver: the column's `Animated.event` feeds `pageOffset`, and it
also hands each event to the tour's scroller. In story mode there is no tagline, so the chooser
stops under the title row. Search and Profile carry no chooser. `chooserStop` never sends the
chooser down the page, and it holds still while any measure is not a number. A NaN or falling
input range is an Invariant Violation that takes the whole screen down; on the simulator that
showed as the library jumping back to the home.

**The finer themes open as a drawer (2026-11-11).** The pills behind Filter no longer pop in.
They sit in a `story-filter-drawer` under the capsule that opens to `filterDrawerDepth` (one pill
and the chooser's gap) and shuts again over `CHILD_UI_MOTION.filterDrawer` (300 ms, ease in and
out, 0 under Reduce Motion). Each pill has its own slot that grows from no width to the pill's
own width and fades in with it, so the row unfurls from the left; closing shrinks them back.
A chosen pill keeps its slot open with the drawer shut, so closing with a theme chosen draws the
others in around it, and unchoosing it there shuts the drawer.

How it stays smooth, and what not to undo:

- **Every pill is mounted from the start**, hidden at no width, out of reach
  (`pointerEvents="none"`) and unread (`accessibilityElementsHidden`, `no-hide-descendants`).
  Mounting sixteen pills on the tap cost the first frames of the animation on device.
- **A slot measures its pill at full width however narrow it is drawn.** The slot clips; the row
  inside it is `overflow: 'scroll'`, which is the one case where Yoga does not hold a child to its
  parent's width. Without it the label is measured at no width and the pill never grows.
- **The page follows the same moving number.** The page owns one Reanimated shared value
  (`filterDrawer`) and hands it to the bar as `drawer`. The bar animates it, the drawer is drawn
  at it, a second `catalogue-chooser-drawer-room` above the chooser's room in the column takes
  its height from it, and the sky band (`catalogue-chooser-sky-band`) adds it to its own height.
  Nothing is measured while it moves: the page now takes the chooser's height from the bar's
  resting rows (`onRestLayout` on `story-filter-rest`), not from the whole chooser, or every
  frame of the drawer would re-render the page.
- **The page hears about the drawer once it has settled** (`onDrawerChange`, from the
  animation's end), and only then repaints the sky band's colours for the new foot. A page
  render on the tap itself stalled the animation.
- The row scrolls back to its start as the drawer closes, so a chosen pill from the far end is
  not left off the edge.

**Choosing a theme or a filter changes the page in one smooth movement (2026-11-11).** Three
things used to cut:

- **The lit pill glides.** The purple fill, rim and glow are no longer part of the chosen tile.
  One `story-theme-lamp` sits behind the tiles in a `story-theme-track` and slides across by one
  tile width over `CHILD_UI_MOTION.themeGlide` (300 ms, ease in and out, at once under Reduce
  Motion). It is placed by a percentage `left` for the theme the page opened on, so it is right
  from the first frame before anything is measured, and moved from there by `translateX`. It
  carries no `elevation`: on Android that would draw it over the tiles' art and words, so
  Android has the fill and rim but not the soft glow.
- **The shelves fade out, change, and fade in** through `ContentSwap`
  (`components/child-ui/content-swap.tsx`, keyed on the theme and the chosen filters). The fade
  in now starts from an effect after the new shelves have been committed. It used to start in
  the same timer that asked for them, so on a device the animation ran while the shelves were
  still being built and they snapped into view part-way through it.
- **"No stories found" is inside that fade.** It used to be a separate branch beside the
  shelves, so Stories to Music with no music installed was a hard cut in both directions.
- **A change of shelves under a scrolled page glides; it never snaps** (`useSwapHold`,
  `components/stories/catalogue/use-swap-hold.ts`, operator 2026-11-12). On a tall iPad the
  empty Music page cannot scroll at all, so iOS clamped the page to the top in one frame. The
  column is now held at its old height while the shelves change. When the new set is empty,
  the page glides home on the tap, alongside the theme lamp. Otherwise, once the new set has
  laid out, the page glides to the furthest the new set can reach, and only if it is past that
  point. The hold is let go when the page arrives. Under Reduce Motion the page moves without a
  glide.

`ContentSwap` also brings the same collection back if the key returns to what is showing before
the fade out has finished. A filter tapped on and straight off again used to leave the shelves
faded out for good. The practise screen, the badge page and the instrument picker use the same
component and get both fixes.

### The turn-the-screen prompt's heading

The back button and "Ready for our story time?" share one row the button's height
(`rotate-prompt-overlay.tsx`, `ROTATE_PROMPT_BACK`): the title centred in it, vertically and across
the screen, kept clear of the button on both sides, on one line that shrinks before it would wrap.
They had been two layers set 8 and 20 points below the safe area, so the title sat below the
button's middle (operator, 2026-10-04).

### Each book on one shelf; the big cards show covers (operator, 2026-11-12)

`buildShelves` in `components/stories/catalogue/catalogue-story.ts` stands each book on one
shelf, however many themes it carries. The fullest shelf is filled first (the theme that gathers
the most books not yet shelved), then the next; equally full shelves take an order drawn from the
launch seed. The books on the big cards (the featured / Continue reading panel and Today's pick)
stay out of the rows unless that would leave the rows empty. A book still answers to every one of
its themes through Filter and See all, which match any tag. Before, a book stood in a row for
each of its themes, so a small catalogue showed the same few titles over and over.

The featured panel and Today's pick show the book's cover (`featuredInsightImage`: the cover
page's full-size picture, else the shelf thumbnail); Continue reading shows the page the child is
on instead (`place.pageIndex`; a page with no picture falls back to the cover). The picture is sharp and never zoomed, centred in the
panel's right 70% (`INSIGHT_INSET`). A blurred copy of the cover (`INSIGHT_BLUR`) fills the whole
panel beneath it, so the shadow alone sets how dark the panel is; a bare strip left of the cover
read as a dark vertical band. The sharp cover's left edge (`INSIGHT_FEATHER`) fades into the blur
in `INSIGHT_FEATHER_STEPS` slices of rising opacity, each a clipped copy lined up with the cover,
since there is no mask library to fade one image. The shadow over it is cast
diagonally from the top-left corner (`featured-story-shadow`): solid for the first tenth of the
way to the bottom-right corner, clearing evenly to halfway, the picture plain beyond. They used to show page 3 zoomed
about 2.1x to crop a paper margin that only the old templated books have; on the edge-to-edge
ai-tools pages the zoom left Little Fox's boots and cut the fox away.

### The page before onboarding (operator, 2026-11-12) -- a placeholder

`OnboardingFlow` opens on `OnboardingIntro` (`components/onboarding/onboarding-intro.tsx`) before
its first step: a plain white page with the operator's note of what will stand there ("Sell what
it is here, the moment a user opens - a short video showcasing functionality/value for kid and
parent") and a Start onboarding button, which moves on to step 1. It is not one of the numbered
steps, so the count still reads "1 of 6", and nothing is saved by it. Its two strings are a note
to the team and a stand-in label, held in `ONBOARDING_INTRO`, not in the locale files; when the
short film replaces the page its real copy must go through all 14 locales. The two Maestro
journeys that start at onboarding (`auth/first-run.yaml`, `core/onboarding-goals.yaml`) tap
`onboarding-intro-start` first.

### The big panels' words (operator, 2026-11-12)

On the featured / Continue reading panel and Today's pick, the title and the description are shown
in full, with no line cap and no "..."; the panel grows with them (it has a `minHeight`, never a
height). The description is white at weight 600 on a line height of 1.35, and both carry a soft
night text shadow (`WORDS_SHADOW` in `featured-story-card.tsx`), because the diagonal shadow has
cleared by the time the words reach the picture and thin grey type was hard to read over a bright
page. They used to stop at two and three lines. The description wraps at three quarters of the text
column (`DESCRIPTION_SPAN`), about where a title ends, so it stays short of the picture's subject;
that is a rough guide, not measured from each title. Read Now rests at the bottom left of the
panel whatever is written above it: a spring (`featured-story-spring`, `flexGrow: 1`) stands
between the words and the button, so panels with different descriptions line their buttons up.
Those spans are a tablet's. On a phone the panel stands a fifth shorter (`PHONE_LAYOUT.height`, its
minimum height 80% of the phone aspect ratio's), and since the panel grows with its words, the
words stretch further right to make that true: the text column takes 80% of the panel
(`PHONE_LAYOUT.text`) and the description and progress pill fill all of it (operator, 2026-11-13).
On an iPhone 16 Pro, The Lantern Bridge's Continue reading panel went from about 346 pt to 262 pt:
its title fits one line and its description three.
Since the panel grows with its words, the words are kept short instead: no book's description runs
longer than Snuggle Little Wombat's, whose panel is the size the operator wants (2026-11-13). That
is 18 words in English, and in another language no longer than Wombat's in that language
(characters for Japanese and Chinese). `__tests__/data/story-descriptions.test.ts` holds every
shipped book to it, and the story factory in ai-tools sends back a manuscript whose description
is longer (`DESCRIPTION_MAX_WORDS`).

Shelf covers show their titles whole too (`CoverTitle`, `COVER_TITLE`): three lines where there
were two, the type shrinking to 60% (`adjustsFontSizeToFit`, no fixed line height) before any of
it would be cut with dots, and a soft night text shadow since a third line can reach below the
wash. The same title rides the seated and opening book.

**The book that slides into view** (the seated book, `SeatedBook`, and the opening book in
`story-transition-context`) is dressed by `book-frame.tsx`. Operator, 2026-11-16: the title "needs
to not overlap with the spine", and the page lines "do not align or take the shape of a book".
- The title starts clear of the spine: `CoverTitle` takes the spine's width as `inset` and begins
  `COVER_TITLE.clearOfSpine` past it, never nearer the edge than the shelf's margin. Shelf covers
  have no spine and pass nothing.
- The fore-edge is drawn by `BookPages` from `bookPagesGeometry(width, radius)`: the back board in
  the spine's colour on the cover's own edge, a block of cream pages set in from the top, bottom
  and fore-edge by the same rim, two leaf lines ruled inside it, and a shade where the cover's lip
  meets the paper. Each is a view with only a right border and right corners concentric with the
  cover's, so every line bends round the corner with the book and thins away along it. Rim and
  block scale with the book between `BOOK_FRAME` bounds. The three straight bars it replaces ran
  top to bottom across the corner.
- The opening book is laid out at the tapped card's size and carried up by a transform, while its
  corner is held at the same radius on screen (`compensatedBorderRadius`). `BookPages` therefore
  takes `scale`: it lays itself out at the size the book rests at, shrunk back by the same factor,
  with `radius` the corner as seen. Drawing it at card size with the card's radius put curves of
  several times the corner's radius on the resting book. The opening book's spine corner is
  divided by the same seat scale for the same reason.

### The book progress bar (operator, 2026-11-12)

How far into a book the child is shows as one small capsule on the Continue reading panel
(`BookProgress` in `components/child-ui/book-progress.tsx`, `size="small"`), spanning at least 72%
of the panel's text column (`PROGRESS_SPAN`, a `minWidth`) and growing up to the whole column to fit.
The bar never shrinks below about twice the capsule's height (`BOOK_PROGRESS.small.minBar`, 52 pt):
on a phone the fixed 72% left it about 10 pt beside "Page 1 of 8", so it read as a stray white
diamond next to the medallion (operator, 2026-11-13). The story card carries no bar: it was tried there and
taken off (operator, 2026-11-12), since the ringed page in its strip already says where they are. Built to the operator's reference: a gold book medallion as tall as the
capsule starts it, its halo breathing; a purple bar runs from it; and the page they are on sits
inside the capsule at its end, in words ("Page 4 of 15", `home.pagePosition`, which is also the
accessibility label). The fill grows in from nothing once it has been laid out
(`BOOK_PROGRESS.growMs`), a shimmer sweeps along it on a loop, a white star pulses at its tip, and up
to three sparkles twinkle along it (more the further they have read: from 1%, 20% and 50%). With
Reduce Motion on, the fill is simply there and nothing loops. Pages are counted as the reader
counts them, the cover not among them (`readingCount` in `components/stories/reading-progress.ts`),
so the panel and the home's Continue pill agree; the panel used to say "Page 2 of 16" where the
pill said "1 of 15". The panel is handed the saved reading place itself
(`place: ReadingPlace`). It replaced the panel's `CardProgressBar` with its line of text underneath; the
story card's onboarding bar and percentage went with it. A first version put a medallion and a thin
bar side by side with "1/15" after it; the operator wanted the reference's capsule and more life.

### The library on a tablet held sideways

The featured book and Today's pick sit side by side across the top (`catalogueLayout` in
`constants/catalogue-columns.ts`), and every shelf below runs the full width from the left margin,
as upright. Previously the shelves were squeezed into a column beside the featured book.

### The grown-ups gate draws its own keypad on a tablet

The maths challenge in `components/ui/parents-only-modal.tsx` asks iOS for a number pad. On a
phone that keyboard docks at the foot of the screen and the card rides up above it; on an iPad
it floats over the middle of the screen, on top of the card and the very board it is meant to
write on (operator, 2026-09-22). So on a tablet (`useAccessibility().isTablet`, not phone
landscape) the maths gate keeps the system keyboard away (`showSoftInputOnFocus` off, the
field not editable) and draws a three-by-four keypad of its own under the chalkboard
(`KEYPAD_ROWS`, digits in the chalk hand, a backspace key named `common.delete` for the
screen reader), capped at `ANSWER_MAX_DIGITS`. The animal challenge still needs letters and
keeps the real keyboard everywhere.

`GoldButton` keeps its word in the middle of the pill: the glyph hangs off the word's edge in
an absolute box, taking no room in the row, and the face pads both sides alike (operator,
2026-09-22: with the glyph in the row the word sat half a glyph off centre). The glyph is
dropped by `GOLD_BUTTON.iconDrop` (2 pt): an icon box is centred on its drawing while a text
box carries descender room below the baseline, so without the drop it rode above the word.

Grown-ups carries the journey bar like every other journey page (operator, 2026-09-22: it hid
there). Profile stays lit, since Grown-ups lies below the Profile page; the other items are
pages the main menu can send to (`destinationForSection`, the inverse of
`catalogueSectionFor`, through `AccountScreen`'s `onNavigate`); Screensafe scrolls to this
page's own screen-time card. The bar leaves with the terms and privacy sub-pages.

### Sliding into Grown-ups without a stutter

Three things made the slide from Profile into Grown-ups judder (operator, 2026-09-22), each
measured frame by frame on the iPad:

- **The gate's keyboard.** The animal challenge types into the system keyboard, and the page
  slide started while it was still sliding away, so the two shared every frame and the page
  moved on every second one. `afterKeyboardGone` in `hooks/use-parents-only-challenge.ts` closes
  the gate at once but opens the door only when the keyboard's announced hide animation ends
  (`keyboardWillHide` plus its duration; on the iPad `keyboardDidHide` never arrived, and waiting
  for it left the page standing still for a quarter of a second), with `KEYBOARD_GONE_WAIT_MS`
  as a backstop.
- **Grown-ups built from cold.** It is now kept mounted off screen with the library
  (`PREWARMED_PAGES` in `constants/page-transition.ts`).
- **Any page built in the same commit as its slide.** Its native views were created during the
  slide's first frames. `EnhancedPageTransition` now waits `COLD_PAGE_FRAMES` (2) before sliding
  onto a page that was not already mounted; a mounted page slides at once.
- **The library and Grown-ups go up in pieces** (2026-12-30). Built in one go, the library held the main
  thread through four frames of 40-65 ms at the tap, and Grown-ups, warmed 1.2 s later, cost another while
  the child was looking at the library. A page in `PIECEMEAL_PAGES` now wraps itself in `BuiltInPieces` and
  puts each part in a `Piece at={n}` (`components/ui/built-in-pieces.tsx`): off screen they go up one for
  each frame the screen draws, without drawing the page again. `EnhancedPageTransition` waits for the page
  to say it is whole, then `COLD_PAGE_FRAMES`, then slides; an iPhone 11 has the library up in 290 ms with
  no frame lost. After `PAGE_BUILD_MAX_MS` (500) it puts the rest up at once and slides anyway. While it
  waits, the page does not count as showing (`PageShowing`), nothing else is warmed, and turning the screen
  leaves the page being left where it is. The page is whole on its first draw when the app opens on it or nothing
  slides, and pieces added once it has been whole show at once. Pages are warmed one after another, 1.2 s
  apart, the library first. A new part of either page needs a `Piece`; keep the heavy ones (arched words,
  theme pills, featured books, each shelf) apart. The library's progress, search and profile sections are not
  split, so opening one of those within about a second of reaching home still builds it in one go.

Every slide still shows at most one long frame in the slow tail of the ease-out on the
simulator, with the JS thread idle; it was not reproducible to a cause and is not visible as
a stutter.

### Versions: 1.<minor>.<patch>

`package.json` holds the one version. `app.config.js` reads it, so every EAS build and the
`appVersion` runtime policy for over-the-air updates follow it: an update only ever reaches
binaries of its own version. A release with new features runs `npm run version:minor`; a release
of fixes runs `npm run version:patch`; there is no script for the major, and
`__tests__/constants/app-version.test.ts` fails on anything that is not `1.<minor>.<patch>`, or on
a config that no longer takes its version from `package.json`. Store build numbers are EAS's
(`appVersionSource: remote`, `autoIncrement` on production), never edited by hand.

A store build checks itself: EAS runs `scripts/check-store-build.js` once the packages are in
(`eas-build-post-install`), and a `production` build stops there if the gateway address, a sign-in id
or the RevenueCat key for that phone is missing or wrong. Keys are set in the EAS dashboard; a blank
value in `eas.json` could hide them, so `__tests__/config/store-build.test.ts` refuses one. Any change that
touches native code or native assets (the launch image, a new native module) needs at least a
patch bump, or an update would reach binaries built without it. Grown-ups shows the version with
the store build beside it, as the App Store lists it (`DeviceInfoService.getVersionLabel`, for
example "Version 1.2.0 (42)"). There is no `app.json`: it was never read while `app.config.js`
exported an object (the resolved config is identical without it), so it only carried a stale
version and build number, and was removed with the hook that copied the version into it.

### No line between two sliding pages

Two pages meeting mid-slide once showed a thin pale line where they met. It came from two causes,
found frame by frame on the iPad and the iPhone:

- **Fractional positions.** Each page sat wherever the ease-out put it, often part way into a
  device pixel, so the edge rows were only partly painted and whatever lay behind showed through.
  `EnhancedPageTransition` now rounds every page's `translateY` to the device pixel
  (`snapToPixel` in `constants/page-slide.ts`, at `PixelRatio.get()`).
- **What lay behind.** The slider stood on a teal gradient that no page uses. It now stands on
  `NIGHT_VOID` (`page-transition-backdrop`), the colour at the foot of every page.

Even rounded, two pages still landed a device pixel apart on a few frames of a slide. Each page
therefore reaches one device pixel below its own box (`bottom: -1 / PixelRatio.get()`), so the
page above always covers the pixel where the next one begins. After the fix, recordings of the
main menu to the library, Profile and Grown-ups had no line in any frame (iPad: 6 slides, 270
moving frames; iPhone: 5 slides, 347 frames).

### Grown-ups lies below the Profile page

Where every page rests while another shows is one function, `pageOffset` in
`constants/page-slide.ts`, which `EnhancedPageTransition` applies to every page. Grown-ups
(`account`) rests below: it rises into view from beneath while the library (`stories`) lifts away
above, and its back arrow sinks it again, returning to whichever page opened it
(`accountReturnPage`, recorded in `app/_layout.tsx` on every route in). A page that has to move
from one side of the screen to the other -- the library, lifted above, when Grown-ups closes onto
home -- jumps straight across (`crossesView`) instead of sweeping through the view.

Its sky (`components/account/settings-sky-backdrop.tsx`, `SETTINGS_SKY`) begins in `NIGHT_DEEP`,
the colour at the foot of every journey page, and falls to `NIGHT_VOID`, with home's star field and
gold stars. It is the same night at any hour.

At the top, exactly where home hangs its sun (`heroSunFrame`, shared with home), sleeps whichever of
the sun and moon is off duty on home (`sleepingBody`): the moon by day, the sun by night
(`components/account/sleeping-sky-face.tsx`). It sleeps in earnest (operator request 2026-09-21):
it breathes with a swell that is taller than it is wide, a small lift and a halo that brightens
on the in-breath (`breathPose`), rocks a degree or two to each side (`swayDeg`), its lids
flutter for a moment every few seconds, the second eye a beat behind the first
(`flutterSqueeze`), the shut lids, shallow rounded arcs rather than the pointed Vs they began as, scrunch a little deeper and lift with the cheeks on each in-breath
(`lidBreath`), and it snores a rising, wobbling, tilting "zzZ" (`zzzAt`). A tap wakes one eye:
the right lid opens (`lidsOpenness`), the iris glances left, then right, then up at whoever
tapped, blinks once, settles and the lid closes again (`gazeAt`, keyed in `WAKE`); the left eye
sleeps on, and snoring pauses while it looks. The open eye is a round white with the iris
clipped inside it, and it closes as a real eye does: an upper lid comes down from the top
(a clipping window over the eyeball) and the shut line fades in only over the last third of
the way (`shutLineOpacity`); the first version squashed the whole eye to a line about its
centre with the line fading over the top of it, and let the iris slide out past the white. The art is `home-sun-sleeping-mouthless.webp` / `home-moon-sleeping-mouthless.webp`: the
home faces with their painted eyes filled in, and the painted smile painted out too by
`scripts/prepare-sleeping-faces.py`, which records where it was in `sleeping-faces.json`. The
eyes and the mouth are drawn over the art (`SLEEPING_EYES`, `SLEEPING_MOUTH`) so the eye can
open and the smile can go flat, hinged at its corners, while the face peeks (`mouthDepth`;
operator request 2026-09-21).
The page is titled Settings (operator request 2026-09-21; `account.title` now carries each
locale's word for settings) and has no Screen Time, Edit Profile, language or login buttons: the
Screensafe ring on home opens Screen Time (`screen-time-glance.tsx`), the Profile page's edit
sheet edits the profile (`profile-edit-sheet.tsx`), the flag on home picks the language, and
signing in lives on the Profile page under the name (`ProfileSessionCard`: for a guest, one wide gold Login button and nothing else, operator's choice for simplicity -- the shared `GoldButton` in `components/child-ui/gold-button.tsx`, a lemon-to-gold face with a white top sheen and a soft gold halo, which the home's Start my free trial pill wears too; once signed in, a quiet "Signed in" line). Both are grown-up actions, so both sit behind the parents-only question (operator, 2026-09-22): the Login button asks it before the login page comes up, since signing in leaves the app for Google or Apple, and Log out lives on Grown-ups (`account-logout`, shown only when signed in), which asks it at the door. Sign-in reached during first-time setup is not gated; a parent is doing the setup. Both are driven by
`useSessionActions`, which the layout answers by switching to the login view.
For whoever needs to sign in (`needsSignIn` in `store/session.ts`: a guest, or a family whose
session the app could not refresh, which the API client reports down `services/session-lapse.ts`
into `sessionLapsed`, cleared by `markSignedIn` on every sign-in path and never persisted; only a
refresh the server refuses, or a missing refresh token, counts as a lapse, never being offline or
a refresh that timed out), the profile slot in
the journey bar says where that is: every eighteen seconds
the child's face eases into a gold login glyph on a gold-tinted ring over 1.2 s with a small
30° tip, holds three seconds and eases back (`ProfileNavAvatar`, `constants/login-cue.ts`; under
Reduce Motion it cross-fades without the tip). It was a 450 ms quarter-turn with a quarter
shrink until the operator found it too fast and over-stimulating (2026-09-22). The glyph is never smaller than the bar's other glyphs.
The home tour's profile step carries a legend of both states (`ProfileSlotLegend`, the real
slot held still on each with `hold`), the way the ring step shows the ring with time left and
time up, and its copy explains what the gold symbol means (operator request 2026-09-21). Its screen time switches stay on the page, and its walkthrough has no
avatar step. The walkthrough (`settings_walkthrough`) lights what the page holds, top to bottom:
text size, the screen time switch, smart reminders and crash reports, each through a ref the
page hands it, with the page's `useGuideScroller` lifting a low row clear of the bubble. It
names no developer option and no sign-in, which is the Profile tour's (operator request
2026-09-22).

Languages are chosen in one place, `components/ui/language-picker.tsx`, opened from Grown-ups'
Language strip and from the flag in home's top-left corner (`home-language-button`, a
`CircleActionButton` given the flag of the language in use by `languageFlag` in `services/i18n.ts`).
It covers the journey bar while open (`useCoversJourneyBar`). The flag and the speaker share one row,
at the journey pages' header line.

The page title sits under it, as home's welcome sits under the sun; `PageHeader` keeps its title
for the pages inside Grown-ups and, with none, lays no title block over the page. Its button row
lets touches through between the buttons.

### Journey pages scroll away behind the planet

The library (Stories, Search, Profile) and Progress hang the planet from the top and let their
content scroll up *behind* it rather than being cut off at an invisible line. Both use
`components/child-ui/planet-cover.tsx`:

- `usePlanetCover()` gives `coverHeight`: the lower of the page's header (measured by
  `onHeaderLayout`, estimated from `PLANET_HEADER_ESTIMATE` until then) and the planet's lowest
  point (`earthLayout(..., 'top').cap`). Content is padded down by `coverHeight + SPACE_3`, so at
  rest nothing sits under the globe. On a tablet the planet hangs ~115 pt below the title block;
  starting content under the header alone hid the search bar and the profile avatar behind the
  rim (operator request 2026-09-18).
- Inside each section the order is the `ScrollView` (absolute, `top: 0`), then `PlanetCover`
  (a sky veil plus a second `PlanetHeaderArtwork`), then the header with
  `pointerEvents="box-none"`/`"none"` so a drag that starts on the globe still scrolls. On the
  library's Stories section the chooser's sky band sits between the column and the cover, and
  the chooser itself sits above the header (see "The library's theme chooser").
- Profile is the exception (operator, 2026-11-12): the planet has no cover over the list, and
  the face, name, Login and the Saved/Badges/Manage tabs (`ProfileTop` in
  `components/profile/profile-view.tsx`) are pinned outside the `ScrollView`, absolute at
  `shelfTop` inside the page margins. Only the open tab's list (`ProfileBody`) scrolls, in a
  window that starts at the pinned top's measured foot (`top: shelfTop + profileTopHeight`,
  content padded by `SPACE_4`), so the list slips out of sight under the tabs. Nothing is painted
  behind the pinned top: an earlier sky block hid the stars and read as a blue strip. The
  catalogue holds the open tab and puts it back to Saved whenever the child leaves Profile.
- The veil is the sky itself (`headerSkyVeil`, colours sampled from `SKY_GRADIENT_WORLD`): solid
  over the upper part of the cover and clear at its lower edge. The night clouds are translucent,
  so without it text stays readable right up under the back button.
- The planet is drawn twice on purpose. The copy behind `SectionCrossfade` keeps the globe solid
  while sections fade; the copy in `PlanetCover` covers the content. `PinnedInSection` cancels
  the section's lift so the two never part.
- At the foot, the library and Progress columns fade into the sky above the journey bar rather
  than stopping on a hard line where the scroll ends (`ShelfFoot` in
  `components/child-ui/shelf-foot.tsx`, `skyFoot` in `night-palette.ts`: 32 pt from clear to the
  sky's own colour at that height). Each column ends 32 pt lower so its last row can scroll clear
  of the fade (operator request 2026-11-12).

### Full-bleed backgrounds must not be sized in JS

A background image sized from `useWindowDimensions()` is a React render behind the view's
own bounds. The container resizes with the window immediately; the image inside it keeps
the size it was given for the *old* orientation, and whatever is behind it shows through.
Measured on an iPad Pro 11 off a 30 fps capture: **165-400 ms of every rotation** showed a
flat panel where the art should be. (Proved by temporarily colouring that fill magenta and
rotating again -- the band went magenta.)

So, for anything drawn full-bleed:

- **Let the platform fit it.** `contentFit` / `resizeMode` with no width or height of its
  own -- `expo-image`'s `contentPosition` carries any anchor the crop needs (`'bottom'`, or
  `{ top: '42%', left: '50%' }` for a focal bias). It is resolved natively against whatever
  bounds the view has, so there is nothing to be stale, and it also means such a component
  needs no `viewport` prop even inside a quarter-turned container.
- **Put the art's own colours behind it.** Even the platform takes a frame or two to
  re-sample a picture, but a gradient is redrawn with the layer it is on. `MEADOW_GRADIENT`
  and `SCENE_BACKGROUND_TONES` are four stops sampled straight down each piece of artwork;
  a flat colour -- especially a brighter, more saturated one than anything in the art --
  is what reads as a hole.

This applies to `components/music/music-backdrop.tsx`, `components/ui/scene-background.tsx`,
and the subscription and trial-end overlays. Decorative art
that sits on a gradient (the auth sky's clouds) does not leave a hole and is sized at module
scope; it is wrong after a rotation rather than missing. The splash is the exception: it
lays out from `useWindowDimensions`, so it is right whichever way a tablet is held.

## Splash (launch animation)

`components/splash-screen.tsx` takes over from the native launch image, grows the logo, then
calls `setAppReady(true)`. `app/_layout.tsx` keeps it as an overlay above whichever view the
journey resolves to (onboarding, login, loading or the main menu), mounted in one place so the
view switch does not restart it.

### The app shell: one main menu, with sign-in floated above it

`app/_layout.tsx` mounts the app tree (the journey bar, the page slider with the main menu and
every page, the story reader) as soon as the journey reaches login, and never mounts it again
(`appTreeMounted` in `constants/app-shell.ts`). The login screen and the startup loading
screen float above it in one overlay (`authOverlayUp`, `AUTH_OVERLAY_Z`), the way the splash
floats above everything, and leave when the view becomes `app`. So the main menu a child sees
revealed -- by the guest card sliding up, the login fading for a returning subscriber, or the
loading screen lifting after the first sync -- is the one they go on to use, already settled,
its data loaded and its images decoded. The menu's owl tour waits until nothing covers it
(`disableTutorial={!menuRevealed(view)}`).

Sign-in opened from a page (the Profile page's Login button, once the parents-only question is
answered, `useSessionActions().login`) slides
up over that page at the pace pages slide (`AuthOverlay`, `authEntrance`) and hands the child back
to it when they sign in or carry on as a guest (`pageAfterAuth`); reached at launch it fades in
and leads to the main menu. The Login button no longer switches guest mode off at the tap (it
swapped itself for the signed-in line before the login page had covered it); the login screen
marks the family signed in itself (`markSignedIn`, which also clears a lapsed session). The journey check in `_layout` re-runs whenever the sign-in flag
changes, and it only puts the child on the main menu when the app is opening
(`landsOnMainMenu`): once the app was up it carried a guest back from Profile to the main menu
(operator, 2026-09-22). On a tablet the Login button stops at `PROFILE_CTA_MAX_WIDTH` (300 pt)
rather than spanning the column.

Only one owl tour runs at a time, so a page's tours run only while that page is on show and
nothing covers it: the catalogue takes `isActive` (`currentPage === 'stories'` and
`menuRevealed`), and so does Grown-ups. The catalogue is warmed off screen and mounted under the
login page, and its shelf tour, started there, held the owl, so after a reset the main menu's
tour never came (operator report 2026-09-22).

The home greeting's arcs are keyed by their paths (`components/home/arched-greeting.tsx`):
react-native-svg keeps text on the arc it was first laid along, so when a two-line title gave
way to a one-line one the subtitle stayed an arc too low and all but the tops of its middle
letters fell below the greeting's box (operator report 2026-09-22, "something wrong with the
streak text"). Its width table is measured at Bold, not Medium: on iOS react-native-svg lays
weight 500 out as wide as Bold, and long subtitles judged to fit lost their first and last
letters off the arc. Three lines measured on the iPhone hold the table to the device.

Reset App on Grown-ups leaves the device as a fresh install leaves it (`resetApp` in
`services/app-reset.ts`, operator report 2026-09-22: it had kept the Grown-ups page and the
family's state on screen). It signs out, drops the downloaded stories, cancels every scheduled
reminder, clears all saved data, returns to the device's language and puts the store back to its
first-launch values (`resetToFreshInstall`), app not yet ready. The layout answers "not ready" by
going back to the splash with the page slider on the main menu and the splash mounted afresh
(it is one-shot on launch, so without that the screen stayed blank), and the splash then leads
into onboarding. Each step is tried on its own, so a failing one leaves the rest done. Signing
out clears the tokens on the device before it asks the server to revoke them, and does not wait
for the answer, so a slow revoke can never wipe a newer sign-in.

Before this (operator report 2026-09-22, "the screen appears then flickers before it seems to
load"), the login and app views were mutually exclusive branches of one render function, and
the login screen mounted a main menu of its own to reveal; the moment the view switched, that
menu was destroyed and a fresh one mounted in the same commit. On device that was one dark
frame 0.8 s after the reveal with the sun, both card thumbnails and the badge blank, then the
ambient motion, milestone stars and greeting settling all over again. The half-second timers
meant to overlap the two were reading flags inside the branch that had already gone. The root
view behind everything is now the night navy (`ROOT_BACKGROUND`) rather than white, so an
unpainted frame anywhere is dark, not a flash.

- **The logo draws itself once a day** (operator decision 2026-12-31). Nearly all of the 6.2 s
  opening was the drawing and its hold, so only the first opening of the device's own calendar day
  plays it (`full`); every later one that day is `quick`: the finished logo, glow and tagline fade in,
  stay for about a second and fade off home, 2.25 s from tap to home on an iPhone 11 (eight openings,
  2.23-2.29 s). `services/launch-opening.ts` keeps the day in AsyncStorage
  (`launch_full_opening_day`). It is written only once the logo has finished drawing, so an
  opening cut short does not count, and it is the day the opening began. Any doubt (no note, an
  unreadable one, storage slower than 300 ms, a clock put back) plays the full one. Reset App clears
  it with everything else, so a reset device opens in full; signing out does not.
  Both share `OPENINGS` in `constants/splash-logo.ts`. The sky is mounted from the first render and only
  the logo waits for the choice: holding the sky back too showed a near-black screen as the launch
  image lifted. A quick opening is drawn finished on its *first* render (shared values start at their
  end, the tagline has no animated opacity) and waits two frames before the native launch image
  cross-fades off it (`QUICK_REVEAL_MS` on iOS; Android always fades it, and asking again there is
  not needed). Only timed on an iPhone 11 so far, not on Android. Do not set it finished with an animation or a later
  assignment: that brings back the hand-back blink described below, since home mounts 350 ms in.
- **The logo is cut, not redrawn.** `scripts/prepare-splash-logo.py` splits the flat
  `ui-elements/earlyroots-logo.png` into `assets/images/splash-logo/` (the book's two halves,
  roots, stem, three leaves, wordmark) plus `layout.json`, each layer's frame and leaf pivot as fractions
  of the canvas. Every output pixel is a source pixel and the script fails if the layers do
  not recompose to the source exactly. Re-run it if the logo art changes.
- **The shut book is drawn by a pen before it is shown.** The script also traces the
  outline of the shut book: the right page with the left cover lying mirrored over it (the
  art's symmetry makes them the same shape) plus a spine stroke of the art's own line
  weight, recorded in `layout.json` as `spine` and drawn by the app only while the book is
  shut. The centreline of that shape is skeletonised and traced into two pen strokes,
  `layout.json` -> `outline`: `cover` starts at the left end of the top edge (the art leaves
  a gap there for the stem), runs along the top, down the far edge, under the pages and up
  the spine to just across that gap; `page`, the inner page line, forks off the cover
  stroke where the far edge turns under (`forkAt` along the cover) and runs back to the
  spine. Every point is on the art. `AnimatedLogo` draws them as two SVG paths in the
  art's line weight (`strokeDashoffset` driven from one shared `drawn` value, so the page
  line runs at the pen's own speed from the fork; the dash gap is two caps longer than the
  line and the undrawn line is hidden a cap beyond its start, or round caps leave a dot at
  the start and the tip before the pen moves), then inks the book art in over the line
  (`ink`) before the book opens. The line stays solid while the art fades in over it and is
  dropped only once the art covers it: cross-fading two coincident white layers dips to
  three-quarter brightness half way, which read as the book going translucent.
- **Native hand-off.** The script writes `assets/images/splash-icon.png` as a clear canvas:
  the animation opens on an empty sky and draws the book onto it, so the launch image shows
  nothing but the sky. The native launch screen (`expo-splash-screen` in `app.config.js`)
  sizes it at `NATIVE_SPLASH_IMAGE_WIDTH` on `NIGHT_DEEP`; on a
  tablet the logo starts at that size and eases up to its own. A test holds the config and
  the constant together. Changing either needs a native rebuild to be seen.
- **Choreography lives in `constants/splash-logo.ts`**, as pure, tested functions: the pen
  draws the shut book, the art is inked in, then the book opens like a real one seen from
  above: the spine stays put at the logo's centre (the shut book lies to its right) and the
  cover turns on it, its free edge arching up over the spine and down onto the left, the
  book sweeping out to full width. That is one affine map on the cover, `scaleX` of
  cos(turn) after a `skewY` of atan(`COVER_ARCH` x sin(turn)): the hinge never moves and
  every point lifts in proportion to its distance from the spine, highest edge-on. It is
  written as those two primitives, not a `matrix`: Reanimated's animated styles drop a
  `matrix` transform silently (only its CSS path handles one), and the skew goes before the
  scale so the shear stays finite when the scale passes through zero. Two earlier
  tries read wrong (operator, 2026-09-21): a flat `scaleX` flip with the book sliding to
  stay centred looked like the cover sliding out, and a front-on `perspective` `rotateY` kept
  the free edge on a flat path. No 3D transform is used.
  The spine stroke stays solid until the cover is edge-on over it and fades
  just after; fading it earlier shows a grey bar beside the moving cover. The roots start
  spreading down into the book the moment the cover passes edge-on over the spine (operator
  request 2026-09-21; `ROOTS.delayMs` is derived from the book's timing and `growEaseInverse`,
  so retiming the fold moves them with it). **They grow strand by strand** (operator request,
  same day): the script skeletonises the roots art into a tree of strands rooted at the
  trunk (`layout.json` -> `roots`, each strand with its `parent`), and the app draws each as
  a pen stroke off one shared clock. A strand starts only when its parent has reached the
  fork, siblings leave the fork at different times (the longest first, then
  `ROOT_BRANCH_STAGGER_MS` apart), the pen moves at one speed (`ROOT_PEN_MS_PER_CANVAS`) with
  a little ease-off towards each tip, and once the last tip is reached the roots art is inked
  in over the strokes the same way as the book. The stem rises out of the open book (a clipped
  reveal), each leaf opens
  about its neck at the moment `leafUnfurlDelayMs` says the stem tip reaches it (the inverse
  of `growEase`), then the wordmark and tagline arrive. The leaves sway afterwards. Helpers
  called from `useAnimatedStyle` carry the `'worklet'` directive.
- **It fades off the page the app opens on** (operator decision 2026-09-18). `setAppReady`
  fires `mountAllowanceMs` *before* the hold ends, the layout mounts the destination *under*
  the splash while the logo is still holding, and only then (`leaving`) does the whole splash, sky included, fade out over `handoffMs + exitMs`
  and report `onGone`. The fade starts two frames after the destination mounts: mounting the
  main menu stalls the screen for a few hundred ms in a dev build, and a fade counted from the
  mount spent most of itself inside the stall. `onGone` comes from the fade animation's own
  finish callback, never a JS timer: the mount freezes the UI thread (~0.8 s on an iPhone 16 Pro
  simulator in Expo Go) but not the JS clock, so a timer unmounted the splash a third of the way
  through its fade and the rest vanished in one frame (fixed 2026-10-04). `SplashSky` is still the home sky -- the same
  `HOME_THEMES` gradient, `StarField` and `EarthHorizon` (the painted planet, since
  2026-10-03) -- so the main menu cross-fades from a sky that matches it. Never fade the splash before the destination has mounted: behind it
  is `RootLayout`'s white backing.
- **Reduce motion**: the finished logo fades in; no growth, sway, drift, motes or shooting
  star. A quick opening keeps still too.
- **On the full opening the finished logo holds for two seconds** (operator decision 2026-09-18).
  `SPLASH_TIMELINE.exitAtMs` is derived, not typed in: `logoCompleteMs` (the latest entrance
  to finish) plus `holdMs`. Retiming any entrance moves the exit with it: the outline
  stage (operator request 2026-09-21) pushed every later entrance back by a second, and the
  exit with them. The hold is
  what is seen, not just what is timed: readying the app only when the hold ended left the
  logo up for the hold *plus* the destination's mount (auth check and main menu, ~0.6 s in a
  dev build, measured 0.76 s late on device). So the app is readied `mountAllowanceMs` early
  and the fade waits for whichever is later -- the end of the hold or the page being ready;
  a page that is ready early never cuts the hold short. The allowance stays inside the hold,
  so nothing mounts behind an unfinished logo. It is also no more than `holdMs` minus
  `SETTLED_HANDBACK_MS` (1.6 s): Reanimated 4.5 hands a finished animation's last value back to
  React on a 500 ms tick once it is a second old, and drops it at two seconds. React's own props
  for every splash layer are still the *starting* values, so a value dropped before it is handed
  back reverts on the next React commit. Mounting the main menu blocks JS for ~0.9 s; started
  a second after the last entrance (the old 1000 ms allowance) it swallowed the hand-back and the
  tagline blinked out just before the fade in 3 of 5 launches. In Expo Go the fade now starts
  1-1.5 s after the hold ends, ~0.3 s later than with the old allowance (the mount is slower
  than the 400 ms left to it); release builds mount faster. A test caps
  splash-gone at 5.9 s (outline, hold, hand-off beat and fade) so the hold is the only thing that
  made it longer.

## Sound only while the app is open

Operator decision 2026-12-31: nothing from the app is heard once it is off screen, on either
platform. Every `setAudioModeAsync` call sets `shouldPlayInBackground: false`, so `expo-audio` pauses
every player when the app leaves and resumes them on return; the mode is app-wide, so one call left at
`true` undoes the rest (`__tests__/config/background-audio.test.ts` holds them all). The app no longer
asks for background audio either (`enableBackgroundPlayback: false` in `app.config.js`), which needs a
new native build to take effect. `useBackgroundMusic` also tells the music service when the app leaves
and returns (`appLeft`, `appReturned`), so music due to start while it is away waits. That goes by
`background`, not `inactive`: Control Centre passing over the app does not stop the music. iOS remembers
what was playing when a speaker drops out and starts it again on the next return, muted or not, so the
service pauses the music again whenever it plays without having been asked to. A recorded voice due to
start while the app is away waits too (`untilOnScreen`).

## Home (returning-user dashboard)

`components/home/` is what a family sees first. It is a personal story world, not a
launcher: a welcome chosen for the visit, the story to carry on with, how far the
family has come, what they achieved and what comes next. Every value is read from a
data model, never hard-coded, so an API can supply it later.

```
useChildHomeData()  →  ChildHomeData + WelcomeCopy + celebrateAchievement
  →  HomeScene: HomeHeroSky (halo · star and sparkle art · clouds · one shooting star · the sun) over the welcome
     · AchievementCard (Your Learning Journey: next badge, the week's step tokens, a gold Explore button, the island)
     · the stat orbs (streak · Continue reading bookmark · badges) · the plan pill
     · StatPill over the page: a tapped orb opens out, like jelly, into a pill across the row
     Sized to fit an iPhone 16 Pro without scrolling; the ScrollView only kicks in on shorter phones.
```

**The stat pills (operator, 2026-10-04).** Each of the three stat orbs, tapped, opens out from
where it stands into a pill across the row, covering the other orbs, with what it stands for
(`StatPill` in `components/home/stat-pill.tsx`, numbers and tints in `constants/stat-pill.ts`). The
operator's three mocks set the content, with "our orbs" in place of the mocks' icons and each
pill's edge in its own orb's colour:

- **Streak** (gold edge, the flame orb's): "Daily streak", "2 day streak" and a **Best** tag, the
  longest run there has been -- `longestStreak` in the app store, kept by `recordReadingSession`,
  surfaced as `ChildHomeData.bestStreakDays` (never less than the run going now). With no run going
  the title is the invitation "Start a streak today" and the best still shows; before any streak
  at all there is no tag. The orb at the end shows the number alone. It goes nowhere: its arrow
  points back at the orb and a tap anywhere on it folds it (operator: "the arrow should mean
  closable").
- **Continue reading** (blue edge, the bookmark orb's): the story's title and "4 of 11". Opens
  only while a story is part-read (below). The orb at the end is the row's own Continue orb
  (`StatOrbCover`, below): the story's cover filling the glass, the rim in front, the bookmark
  standing over it and "Continue" under it, so nothing turns over as the pill opens or folds.
  The cover first spiralled in and out across the open and fold, the profile avatar's sign-in
  swap; once the row's orb showed the cover itself (operator: "the orb should be the background of
  the book to continue") there was nothing left to swap, and the spiral went. A story with no
  cover keeps the bookmark alone. The page shown is counted as the reader counts it, the cover not
  among the pages ("3 of 10" where the reader shows 3/10).
  **A tap on the cover, or anywhere on the pill, opens the book straight to the child's page**
  (operator, 2026-11-12: "slide the book into view, it opens and they go straight into it instead
  of the selection menu appearing"). `_layout`'s `handleContinueFromHome` calls the transition
  context's `openStoryStraight(story, from)`, handed a book-shaped rectangle centred on the cover
  (measured in the window; the shelves' `COVER_ASPECT_RATIO`, 1.6:1). No story card rises: the
  book glides from that rectangle to its seat in the middle of the screen over
  `STORY_STRAIGHT_IN.glideMs` while the home goes dark behind it (phase `gliding`), then opens
  through the same `beginStory` a card's Read does, or on a phone held upright waits on the
  turn-the-screen prompt first. Back on that prompt puts the book away and lights the home again,
  since there is no card to return to (`straightInRef`; `startTransition` clears it). The page it
  The opening calls the reader through `onBeginRef`, the latest begin callback, not the one in
  scope when Continue was tapped: `_layout` registers that callback per selected story, so the
  one captured at the tap still held no story and the book grew, then fell back to the home
  without a reader (found on the iPad, 2026-11-16). The page it
  opens on is the one the reader resumes at (`resumePageIndex` over `storyProgress`), and the
  opening reveals that page under the lifting cover (`renderPageImage` defaults to the start
  page). Before, the pill opened the story card with `focusPages`, scrolled to its page strip.
  `_layout` sends a book opened from home back to `main` when it is closed. The pill stays open
  under the book, and folds back into the row once the transition has ended (`HomeScene`'s
  `storyOpen`, the transition context's `isTransitioning` going from true to false; operator,
  2026-10-05: "the pill expansion should reset and go back to the ordinary ui view").
- **Achievements** (violet edge, the trophy orb's): "Next: <badge>" with that badge's art in a
  violet medallion (`BadgeArtwork`, in progress); with every badge earned, "Every badge is yours".
  The orb at the end keeps its number. A tap opens that very badge in its own window over the home
  -- Progress's `BadgeDetailSheet`, handed the badge by `HomeSceneContainer` -- and the page goes
  nowhere (operator, 2026-10-05: "the achievement should appear in its window, not take us down the
  page"; it used to open Progress with the sheet up). The sheet slides up from the foot of the
  screen as the backdrop dims, and back down before it goes ("it should slide into view and out of
  view"; `BADGE_SHEET_MOTION`, 320 ms in, 240 ms out) -- on the home and on Progress alike. While it
  slides away it keeps showing its badge, lets touches through, and keeps the journey bar covered
  until it is off the screen. The window closes back to the home; its
  suggestion ("Discover a new story", "Find a calm story"...) goes to the library with that theme
  or filter set, carried as `DestinationFocus.recommend` on the same request a badge's focus uses. A
  badge the home cannot find, or nothing left to earn, still opens Progress.

A tap on Continue reading opens the story's card over the pill; a tap on Achievements folds the
pill and opens the badge's window; a tap on the streak pill, on the streak or badges orb, or anywhere off
the pill folds it back. How it got here, all operator
decisions the same day: a glass Continue reading tab docked over the bar; thin; hung under the
journey card; an orb over the bar that opened like jelly into a bubble; the middle stat orb with a
bookmark opening that bubble; then "when clicking one of the orbs, i want it to bubble/expand out
to create a row from the position it is, covering the other orbs" -- the bubble went.

- **When the story can open.** `useContinueStory` (`components/home/use-continue-story.ts`)
  picks the newest story left between its first and last page with the library's own
  `continuingStoryId`, from the reading record it subscribes to -- unless a story has been
  *finished* since (`lastStoryCompletedAt` newer than that story's `updatedAt`): the family finished
  what they were doing, so there is nothing to come back to. It used to call the store's
  `getContinueReadingStoryId`, which reads the store outside the render: after a book was read
  from the library the home re-rendered with the new record but kept the book before it, until a
  reload (the library said Wombat, the home Juni). With nothing part-read the middle orb invites
  the family to the library instead (below).
- **Where it opens from.** `HomeScene` measures the orb row and the pill's layer in the window on
  the tap; `statPillFrame` places the pill the width of the cards, centred on the row and on the
  orbs' middle, and starts it on the tapped orb (orb *i* is *i* × (1 + gap) orbs along the row). If
  either cannot be measured, the row is taken as drawn at the middle of the screen.
- **The jelly.** The bar starts as a circle under the tapped orb. Its two ends spring out to the
  pill's (`jelly.edges`, underdamped), carrying the orb to the left end, while its height squashes
  to 72% of the orb and then swells on a softer spring to 88% of it, so the orb stands proud of
  the bar as its rounded end. Tests pin that the height is the softer spring, that neither rings on,
  that folding wobbles less, and that the ends' overshoot stays on the screen even opening from the
  far orb on the narrowest phone. The words fade in a beat after. Folding, the bar springs back
  into the orb in the row and the pill goes. With Reduce Motion it eases instead.
- **The row under it.** While a pill is out the row takes no touches and is hidden from a screen
  reader; the other orbs fade away as the bar sweeps over them and back once it has folded. The
  tapped orb stays in the row until the pill's own copy of its art is on screen (`onDisplay`, or
  failing that the end of the opening spring), then hides at once: a freshly mounted image takes
  a frame or two to draw, and hiding the row's orb on the tap left a blink of empty sky. Each
  opening mounts a fresh pill (keyed), so it draws in the same frame it is asked for.
- **Layers.** The pill and its backdrop sit at zIndex 20 in the page, above the sun and the corner
  controls (zIndex 10). Below them, a tap meant to fold the pill could land on the sun instead,
  leave it open, and send the next tap through the pill.
- **The glass and its edge.** The glass is a lit blue all through (every stop's luminance at least
  0.055 -- a near-black stop once read as a dark outline -- and the lightest dark enough for white
  words at 4.5:1; the gold heading and the tag text clear 4.5:1 on the bar's middle). Just inside
  the rim three faint bands in the edge's colour brighten it softly inwards; the rim is drawn over
  the glass; the layer that casts the coloured glow is tucked 4 points inside it. The words sit on
  a slightly darker inset panel, the title one line that shrinks to 70% before it would wrap.
- **The bookmark** (drawn in code over the middle orb, `StatOrbBookmark` in `stat-orbs.tsx`): a gold
  ribbon with a shine and an orange star, the trophy's colours, standing where the book was (the
  book is painted out of the art). It stands for "where you left off" (operator), and stays over
  the cover once a story is under way (operator: "keep the bookmark though when there is a story
  to continue with"). Over a cover it is clipped to the top right of the orb instead
  (`STAT_ORB.bookmark.corner`: a third of the orb wide, up from a quarter at the operator's "increase
  its size", its head on the rim, the body hanging over
  the cover and ending well above "Continue"), with no shadow on the ground under it (operator: "put
  the bookmark on the top right of the orb when there's an image").
- **The screen-time glance** folds the pill when it opens.
- **The owl tour's stories step** points at the middle orb (`guideTargets.stories`, handed to it).
- **The page strip on the story card** (`story-card-sheet.tsx`, operator's choice of "Story card,
  then pages"). Under the card's chips, the book's pages past its cover as small pictures, with no
  heading above them (its "Start from a page" heading came off, operator, 2026-11-13), the saved place (or the first page) ringed in gold and scrolled into view. The card
  in front and the one either side of it draw their strips (`PAGES_DRAWN_AROUND`), so a swipe lands
  on a card whose pages are already there: before, only the card in front drew one, and it changes
  only once the carousel stops, so the next card's pages popped in about a second after it landed
  (operator, 2026-11-13). Cards further along draw none, and only the card in front holds the tour's
  `pagesRef`. Tapping a page picks it, and the read button reads "Read from
  page N". The pick goes up to the transition context (`selectedStartPage`); when the book begins,
  `_layout` hands it to the reader as `startPageIndex` if it is for that book, and every other way
  of opening the reader clears it. `resumePageIndex` takes `startPage` before the saved place,
  within the book's pages. Picking a page changes no saved place until the reader moves on from it.
  The picked page stands out, because a thin gold edge on one thumbnail among four was hard to find
  (operator, 2026-10-05). It has a 3 pt gold ring with a gold glow, and its number sits in a gold pill
  with navy ink. The other pages dim to 60% (`STORY_CARD.pages.picked`). Each picture sits in its own
  rounded clip inside the ring, so the thicker ring cannot leave the picture's corners square. The
  strip pads 12 pt above and below, which is the glow's reach, because iOS draws a shadow out to
  about 1.5 times its radius and the scroll view's edge clipped it flat.
  On a tablet the pages are much bigger, 136 x 102 rather than 64 x 48 (`STORY_CARD.pages.tablet`,
  operator, 2026-11-12), so about three and a half show across the card instead of seven. The
  strip's room grew by 24 pt (140 pt); the rest of the taller picture stands in the room the
  progress bar left above the buttons when it came off the card (`barRoom`).
  The card's body makes room for the strip on top of everything else (`STORY_CARD.pages`, 116 pt,
  measured on an iPhone 16 Pro -- 98 left the body 17 pt over), so the card simply stands taller and
  nothing scrolls on a phone -- before that, Play Along and Record fell below the card in the
  library. On a screen too short even for a coverless card it stops under the status bar and its
  body scrolls; a card opened at its pages then scrolls to them (`useScrollToEndOnce`, which
  measures the body and its content and scrolls only when the content is taller, once).
  The three ways to read are pinned below the body, outside its scroll view, so they never scroll
  out of view whatever the body holds (operator, 2026-11-13: "i always want the 3 buttons fixed and
  in view"). The card's height is unchanged: a 15% taller card on a phone was tried and undone the
  same day, since the extra room only opened a gap above the buttons. The description shows whole, with
  no line cap: no book's description runs longer than Snuggle Little Wombat's (see the featured
  panel), so the See more the card briefly had came off again the same day.
  A pick turns the cover to that page at once (`story-page-slideshow.tsx`; operator, 2026-10-18:
  "when clicking a page, it should do it immediately and animate"). The cover keeps a leaf of 32
  strips standing ready under a still of the page: it is built `readyMs` (700 ms) after the card
  opens, once the card has risen, and rebuilt as each turn lands, so a pick only sets it moving. On
  an iPhone 16 Pro the cover moves in the same frame as the ring. A pick uses the automatic turn's
  curl and 2.1 s, on `Easing.out(Easing.sin)`, which moves from the first frame; the automatic turns
  keep `inOut(cubic)`. The cover then rests on the picked page and turns no more until the card is
  opened again. A pick during an automatic turn takes that turn over without starting it again, and
  picking the page it is leaving lets the leaf fall back. While a picked turn runs, the strip takes
  no taps and reads as unavailable (`onPickTurning`; operator: "dont allow switching pages until the
  animation finishes"); automatic turns never lock it. Going back to an earlier page turns from the
  left (operator): the stage is drawn mirrored with each picture flipped back, and the direction
  (`pagePlaces`, `turnsBack` in `constants/story-page-preview.ts`) is fixed when a turn starts. The
  pages a child might pick are decoded out of sight (`warmFrames`), so a pick never waits on a
  full-size picture.
- **Opening the next badge.** `ChildHomeNextAchievement` carries the badge's `id`. `HomeScene`'s
  `onOpenBadge(id)` → `HomeSceneContainer` → `onNavigate('progress', { badgeId })`
  (`DestinationFocus` in `constants/catalogue-destinations.ts`) → `MainMenu` → `_layout`'s
  `handleMainMenuNavigate`, which puts the id on the catalogue's `CatalogueSectionRequest` →
  `StoryCatalogueScreen` hands `ProgressScreen` a `focusBadge` (`{ id, key }`) only once the page
  has come to rest after its slide (`useSettledAfterTransition`), so the sheet never rises while the
  page is still moving → `ProgressScreen` opens that badge's sheet once per request key (closing it
  keeps it closed; a later request opens it again; an id it does not know opens nothing).

**The page comes down into the room at its foot (operator, 2026-10-04: "lower this stuff ... to
make better use of space").** With the Continue card gone, a phone had a band of empty sky between
the plan button and the orb. `HomeScene` measures its scroller (its height, and the content's
height less whatever drop is already applied) and brings the sun -- with its halo and stars, by
handing `HomeHeroSky` a deeper `topInset` -- and the whole page under it down by the room left
(`heroSlackDrop`, at most `HERO_SKY.maxSlackDrop`), so nothing parts company. The cap was 64 pt;
the same day the operator asked to "increase the height of the sun and bring up the content", and
it is now 32. A page that
fills the screen does not move; a tablet keeps its centring; and the drop is not re-measured while
the owl tour has reserved extra room to scroll a step into view. It settles on the first layout,
under the splash. The room it uses is what is left after the bar's foot clearance.

Since 2026-10-02 (operator requests): the achievement card is labelled **Your Learning Journey**
(`home.milestone.eyebrow`, and the tour names it the same), its link reads **Explore**, and
pressing it sets off for the island (next section) instead of opening the badges, which stay on
the Progress item in the bar. The row under the card holds three things: the streak, Continue reading and the badges
unlocked (`achievementTally` in `use-child-home-data.ts`; nothing for badges when there are none).

**The stat orbs (operator's picture, 2026-10-04).** The row is three glass orbs --
`StatOrbs` in `components/home/stat-orbs.tsx`, numbers in `constants/stat-orbs.ts` -- in place of
the three chips with small icons (`StreakChip`, `WeeklyReadingChip`, `AchievementTallyChip`; their
files and tests are kept, no longer drawn). The operator's words: use these exact orbs, a slight
animation for attention, the text clear as day, and only the number for the badges.

- **The art is the operator's**, cut from the one picture by `scripts/prepare-stat-orbs.py`
  (`compliance/ASSET-REGISTER.md` §5d): each orb centred in a square 1.3 times its width
  (`STAT_ORB.artScale`), the sky taken out, the picture's own number and words painted out, and
  from the middle orb its open book too (the week's minutes were dropped for Continue reading). The
  app draws the art larger than the orb's box, centred on it, so the clouds and stars spill out
  and the glows of neighbours meet as they do in the picture.
- **The words are live, and all one size** (operator: "want the text all consistent in size").
  The streak is a number with its unit under it -- "2 / day streak" (`home.streak.unit`, plural
  forms) -- and the badges the number over "Achieved" (`home.statOrb.achieved`), at the same size
  and height; with nothing achieved yet, the trophy shows only "0". The middle orb has one word
  under its bookmark: "Continue" while a story is part-read -- over that story's cover, which fills
  the glass (`StatOrbCover`: `STAT_ORB.cover`, 92% of the orb, its foot shaded so the word reads,
  the orb's rim, glow and clouds drawn back in front from `orb-continue-front.webp`, cut by
  `scripts/prepare-stat-orbs.py --front-only`, and the bookmark clipped over it all at the top
  right) -- else the invitation "Read to bookmark"
  (`home.statOrb.readToBookmark`; it replaced "Explore" at the operator's request), set like the
  streak's invitation on two lines at `STAT_ORB.invite`, with the bookmark drawn a little smaller
  and higher above it (`STAT_ORB.bookmark.inviting`); a tap opens the library to pick a book (the
  app keeps no part-way place for activities, so a story is the only thing to continue). The three words stand on one line (`STAT_ORB.caption.top`, matched to where a word
  under a number lands) and are all one size, `STAT_ORB.label`. The operator then asked to "lower
  the text and increase the size of it all in the orbs": the numbers start halfway down the glass
  (`STAT_ORB.words.top` 0.5, was 0.45) at 0.25 of the orb (was 0.21), the words on a line at 0.69
  (was 0.63). Then "increase the size of the day streak text etc": the words and the invitations
  are 0.17 of the orb (0.13 before either ask), allowed 0.9 of its width, so they spread over the
  clouds at the orb's foot rather than shrink (the operator's choice); the invitation's bookmark is
  a little smaller and higher (`STAT_ORB.bookmark.inviting`) to leave it two lines. Everything ends
  inside the glass, by 0.92 of the orb. Every number is one size (it shrinks only past four
  digits). A word under a number keeps to one line and shrinks only if it is too long even for
  that width: set this low, a second line ("streak") hung out under the orb, so the earlier rule of
  wrapping at the same size went. In English every word fits at full size.
  White, heavy, with a dark shade; no fixed line height (the iOS shrink trap). They ignore the
  system's larger-text setting, because the glass does not grow with it. A screen reader hears
  the whole sentence each chip used to show.
- **The best run wears a strip.** A gold capsule with a crown and the longest run there has
  been -- a bare number, "👑 5" -- straddles the top of the streak orb, inside it, so it floats and
  folds with the orb (`StatOrbRecord`, `STAT_ORB.record`). It stays for good once there is a best:
  through a run short of it and after a run lapses; only a family with no run yet has none. The
  number is `max(bestStreakDays, streakDays)`, so a run passing the best shows the new one at once.
  A screen reader hears the run going now and then "Personal best: 5 days"
  (`home.statOrb.personalBest`, plural forms). The operator's first picture read "PB 5" and was
  shown only while a best was being set; then "remove PB and change it to the personal best number
  - then it can stay forever".
- **Nothing yet is an invitation, not a zero** (kept from the chips): no streak reads "Start a
  streak today" over an orb banked down to 55%. No badge unlocked yet reads 0 on a banked-down
  orb, and nothing part-read leaves the bookmark banked down, reading "Read to bookmark".
- **Size.** `statOrbDiameter` is the content width over 4.4, between 72 and 112 points: 84 on an
  iPhone 16 Pro (the operator asked for them smaller than the first 97). All three stand in one
  row on every device, a quarter of an orb apart (`STAT_ORB.gap`, about 22 points on a phone;
  the operator asked for more room than the first 9), and the row stays inside the card's width.
- **Motion.** Each lit orb rises about three points and swells 3% over 3.6 seconds and back,
  one setting off 0.45 s after the other; not while the page is unsettled, with Reduce Motion, or
  for a banked-down orb.
- **Touch.** Each orb opens its pill (the middle one only while there is a story to open); the
  row passes every other touch through.

**The Your Learning Journey card, redrawn to the operator's mocks (2026-10-03/04).** The card is
a deep blue panel in the shared `HeroCardFrame`, laid out to the operator's third mock: on the
left a gold-ringed compass by the card's edge, and beside it a column with a gold eyebrow, the
next badge's name and how far off it is; under them, at the card's edge, the island week's step
tokens and a line saying which step the child is on; the island on the right, and a blue glass
**Explore journey** pill at the card's foot on the right, over the island. The frame takes two
things for it: `fill` (its own two-colour ground instead of the violet) and `backdrop` (drawn
over the fill and under the frame's sheen), and `HomeCard` hands both through. The backdrop is
three edge glows, a gleam in the top left corner and the island picture, all plain gradients and
one image: no SVG filters.

- **Sizes come from the mock, measured.** `JOURNEY_CARD`, `JOURNEY_CARD_TYPE` and
  `JOURNEY_CARD_TINTS` in `constants/home-journey.ts` hold every number, read off the third
  mock at 1.8 px per point on a card 370 pt wide (148 pt tall) and then checked by laying an
  iPad screenshot over it at the same size: every part is within about a point.
- **It scales as one piece, both ways.** `journeyScale(width)` is `width / 370`, held between
  0.8 and 1.4. A narrower phone shows the card smaller; a tablet's 500-point card shows it
  larger, so the tablet no longer has too much room around same-sized words (operator,
  2026-10-04).
- **The words keep off the island.** `journeyWordsWidth` gives the column beside the compass
  the room up to the island's trees; the eyebrow may run further, over its sky. Long words
  shrink to fit on one line. None of them fixes a `lineHeight`: with one, iOS shrank a line
  that was a hair too wide to a third of its size, far below `minimumFontScale`.
- **The step tokens are the island week.** `useJourneySteps(isActive)`
  (`components/home/use-journey-steps.ts`) reads `learningPlanProgress`, runs `stepStates` and
  hands the scene five steps (`journeyStepsShown`: the step in hand, the one before it and what
  follows; the week has seven and seven tokens do not fit beside the island), each with how many
  steps the week has, its area and the first skill it builds. The step in hand is a larger gold
  disc with the picture of what it is (`PLAN_STEP_ICON`, shared with the island's checkpoints);
  a finished step is the island's amber disc with a tick; a locked one, or one that opens
  tomorrow, is a blue disc with a padlock. A dash, a dot and a dash join them, gold as far as the
  child has come. The row sits at a fixed height, so the words above cannot push it. The hook
  returns the same array until a state changes, so its minute clock (which opens tomorrow's step
  at midnight) does not redraw the home screen.
- **The step line** reads `plan.stepOf` and `plan.focus` -- "Step 1 of 7 • Language &
  Listening" -- for the step in hand, or `plan.weekDone` once the week is done. The mock says
  "of 5", the number of tokens; the line counts the week's seven steps.
- **Explore journey** (`home.achievements.ctaJourney`) is a blue glass pill drawn by the card
  (`JourneyButton`). It sits inside a `pointerEvents="none"` wrapper: the whole card is the one
  thing to press.
- **The island picture** is cut from the first mock by `scripts/prepare-journey-art.py` (see
  `compliance/ASSET-REGISTER.md` §5b), narrower than at first so the step tokens run up to its
  soft left edge as in the third mock; the operator chose to keep this island over the third
  mock's. There is no separate file of the illustration, so it is enlarged on screen and a
  little soft. A glint plays once on its gold star when a badge is new.
- The paired `compact` tile keeps the old violet look, medallion and stars; nothing in the
  app shows it today.

**The world at the edge of every page is the operator's painting (2026-10-03).** `EarthHorizon`
draws `planet-horizon.webp`: the foot of the painting, a large planet rising out of cloud, with
the sky taken out by `scripts/prepare-planet-art.py`. `edge="bottom"` stands it the right way up
at the foot of the home page (`NightSky`) and the splash (`SplashSky`, so the two still match
when the splash fades off); `edge="top"` hangs the same picture upside down from the top of the
pages below, where the older globe and its cloud banks used to be. The sky behind it is still
the app's own (`HOME_THEMES` colours and `StarField`), and the only cloud is the painting's own.

- **The planet itself is as wide as the screen.** `planetHorizonLayout` scales the painting so
  that the width the planet shows between its clouds (`PLANET_ART.limbWidth`) is the screen's
  width, and centres it on the planet. Only cloud runs off the sides.
- **How far it stands from its edge is `planetReach`.** At the foot of the home page its top
  stands where the globe's did (`earthCap(…, 'bottom')`), so the home layout, the splash's
  tagline clearance and the voyage's zoom are unchanged. At the top of the pages below it
  hangs a little lower than the globe's underside did (`EARTH.planetHang`, 1.12; it was 1.3
  for an hour and the operator had it brought up). `PlanetCover` and the stars of
  `CelestialBackground` take `planetReach`, so page content and stars begin below its tip.
- **One round world between the pages, with a ring of cloud round its waist** (operator,
  2026-10-03). A page below the home page now rests a screen *and a gap* away
  (`slideTravel`, used by every `pageOffset` in `EnhancedPageTransition`). While the pages
  slide, the two paintings run on past their page edges into the gap (`overhang`) and meet
  there as one planet: the lower half hangs deeper than the upper stands, so they meet off the
  middle of the gap, where both show the same row of the painting -- a mirror line, not a
  seam -- overlapping by a point (`EARTH.seamOverlap`).
  - **The gap** (`cloudGap`) is what the planet would hide if the halves were one round
    world, held between 15% and 60% of the screen, made 10% thinner (`EARTH.cloudGap.thin`),
    and never more than the two paintings can fill. On a phone that last limit decides it.
  - **The ring** (`CloudRing`, `components/ui/cloud-ring.tsx`; `planet-cloud-ring.webp`) is
    the painting's own cloud bent into an ellipse round the waist, almost edge on: its front
    passes over the planet, its back shows only beyond the planet's edge, and it is a little
    see-through. `cloudRingLayout` sizes it against the planet's radius, centres it on the
    meeting row and keeps it inside the gap, pressing it flatter on a phone.
  - **Under the pages**, `GapSky` fills the gap with sky (home's lower colour to the next
    page's upper colour) and draws the next page's upside-down run-on, because that page's
    own background clips anything above its top edge. It reaches a point on under that page,
    so no hairline of backdrop shows where they meet (checked on every frame of a recorded
    slide).
  - Both ride on the home page's own slide value, so they are only ever seen mid-slide.
- **Headings over the planet sit in a night-sky halo** (`HeadingHalo`,
  `components/child-ui/heading-halo.tsx`; operator, 2026-10-03: "make the titles clear as
  day"). A soft radial glow of `NIGHT_VOID`, 72% at its middle and gone at its edge, drawn as
  one SVG gradient (no blur filter), behind `PageTitle`, `PageTagline` and the shared
  `PageHeader` title and subtitle -- so every page below the home page treats its heading the
  same way. The letters keep their soft shadow and no outline: an outline was tried before and
  read as a smudge.
- **History of the day**, so none of it is offered again without being asked:
  - A first painting, with a smaller planet among taller clouds, stood at the foot of the home
    page; drawn whole it left more cloud in view than planet, so it was enlarged, and then the
    operator supplied the second painting, which replaced it.
  - The first painting's stars and band of galaxy were laid over the app's sky and taken out
    again as too much. A test keeps them out.
  - The planet at the foot of the home page was lowered, then raised back.
  - A band of the painting's cloud was laid along the very edge in front of the planet (foot
    of the home page, then the top of the pages below with the title in front of it), and
    taken off both. A test keeps it off at rest.
  - A strip of cloud over the straight join between the pages came next, then a thick bank
    of stacked cloud filling a gap between them; the operator asked for it thinner, less
    dense and shaped like a ring, which is what is there now.
- The three stat lines under the cards carry a soft dark shade (`STAT_TEXT_SHADE`): on a short
  phone the page scrolls and they pass over the planet's white ice, where plain white words
  were lost.
- **Open:** on the pages below, the page title and the arched tagline lie on the planet's land
  and sea. They read, but less cleanly than on the old globe; the tagline's tests record that a
  dark outline behind the words was tried before and read as a smudge, so it has been left for
  the operator to decide.

The bar's Progress item wears a trophy (`trophy-outline`, filled when chosen) rather than the
rising line it had (operator, 2026-10-03): the page is the badge wall, and the home screen
already counts badges with a trophy.

On a tall phone (portrait, 840 pt or more) the sun grows by two fifths and the greeting and
cards sit 24 pt lower, then are raised a twentieth of the screen (operator, 2026-09-21), net about
20 pt higher than the plain layout (`heroSunScale`, `heroContentDrop`; operator request 2026-09-21): the plain
layout left about 140 pt of empty sky between the plan button and the bar on an iPhone 16
Pro, and a phone-sized sun read as small over that much canvas. The stars keep their
phone size (`starBasis`), and a short phone keeps the plain layout, which it needs to fit.

The sub-pages' labelled Home and Grown-ups pills keep the same see-through `SURFACE_PRIMARY`
as the round speaker on home (a solid fill was tried and rejected, 2026-09-21). The language
picker (`components/ui/language-picker.tsx`, `LANGUAGE_PICKER`) is a deep-blue gradient panel
with a lit rim, a title and subtitle, a round close button, and glass rows with a chevron; the
language in use is a bright blue row with a glowing rim and a white check badge.

The greeting is set on an arc (`ArchedGreeting`, `constants/arched-greeting.ts`; operator
request 2026-09-21): SVG text on a path bowing up over the cards, the subtitle on a smaller
arc about the same centre, a blurred copy behind the title for its glow, the block read out
as one heading. The type went up to 34/18 and the block stands 24 pt clear of the first card.
SVG text goes through the same `RCTFont` as ordinary text, so it keeps the rounded face.
Text on a path is dropped past the path's ends, with no ellipsis, so the fit is measured, not
guessed: `textAdvance` sums per-letter advances taken from SF Pro Rounded at the two weights
(accents measured as their base letter, CJK at an em). A title that would shrink below
`wrapBelow` breaks onto a second arc a line lower about the same centre, preferring the break
after a comma, so the name gets a line of its own (`planGreetingTitle`); nothing is ever set
larger than its arc holds. The flat half-em it replaced cut the W off "Welcome back, wdwdsd!"
(2026-09-22). A test holds every locale's greeting, with a name at `MAX_NICKNAME_LENGTH` of the
widest letter, to two lines at no less than `minScale` on a 375 pt phone.
The block is as tall as its words reach, not as its arcs: each line is told how wide its words
are, and the box ends where the lowest word ends on its arc (`archedGreetingLayout`'s `words`).
The arc spans the screen but the words sit in its middle; on a portrait iPad, with the full-width
arc and 1.3x type, the arc's ends droop about a hundred points below the apex, and a box sized to
them left that much empty sky between the subtitle and the first card, which read as the page
sitting off centre (operator, 2026-09-22). A phone's arc barely droops, so it moved a few points.
On a portrait tablet the whole block, greeting to trial button, then sits a twentieth of the
screen higher (`heroContentLift`, `PORTRAIT_TABLET_CONTENT_LIFT`; operator, 2026-09-22). The block
is centred between the sun and the bar, so the lift comes off the space above it and goes onto
the space below; taken off the top alone, centring would have moved it only half as far.
The language button's flag fills the whole button: `FlagArt` shows the real flag from
`country-flag-icons` (MIT; its square `1x1` SVGs, imported as components through the SVG
transformer) inside a circular clip just inside the rim. An emoji cannot do it: the glyph is
a bitmap that sits in the middle of its box and blurs when scaled. Latin, with no country,
keeps its emoji; the operator asked for real flags, not ones drawn here (2026-09-21).

The hero sky is layers, never one flattened picture. `buildHeroSky(width, sunFrame)` places
everything from the sun's own frame (offsets in sun-sizes for the near stars, fractions of the
width for the corners and clouds) so the same scene holds on a phone and a tablet. Layer order:
gradient sky and distant specks (`NightSky`) → warm halo (`HeroSkyBackground`) → hero star and
sparkle art (`HeroStarsLayer`) → clouds framing both edges and bridging into the card
(`HeroCloudLayer`) → shooting star (`HeroShootingStar`) → the sun (`HeroSunContainer`, the one
touchable thing, above the ScrollView). The art lives in `assets/images/home-sky/` as cut-outs
with real alpha; placement is data in `constants/home-sky.ts`, so re-arranging the sky is a
constants change.

The cards' frame is a `HeroCardFrame`: a blurred bloom outside the shape (SVG Gaussian blur),
a gradient stroke brightest at the top, a gradient fill darker toward the bottom, a top sheen,
four corner blooms, an inset highlight rim and a depth shadow. It measures its own height for
the bloom and reports press state. `ContinueCard` (the old continue card in this frame) is no longer
on the home page; its file and tests are kept. The `CardArrowButton` (dips and glows on press)
and `CardProgressBar` (capsule track, mint-to-aqua fill with a sheen) live on in the cards that
still use them.

| Concern | Location |
|---------|----------|
| Data model (`ChildHomeData`, return-visit states) | `types/child-home.ts` |
| Welcome choice, streak liveness, star lighting, safety score, card layout, tints, motion; the journey card's sizes, scale and the five steps it shows | `constants/home-journey.ts` |
| Hero sky placement, motion budget, halo and card-frame tints | `constants/home-sky.ts` |
| Sky layers | `components/home/home-hero-sky.tsx` and the `hero-*.tsx` files beside it |
| Storybook-glass frame, progress bar, arrow button | `components/home/hero-card-frame.tsx`, `card-progress-bar.tsx`, `card-arrow-button.tsx` |
| Stat pills (where they open, the jelly springs, the glass, each orb's edge) | `components/home/stat-pill.tsx`, `constants/stat-pill.ts` |
| Assembling the model from the store, badges and screen-time history | `components/home/use-child-home-data.ts` |
| Visit memory (`lastHomeVisitAt`, `achievementUnlockedAt`, `lastStoryCompletedAt`) | `store/app-store.ts` (persisted) |
| Glowing book / clock / shield / flame icons | `components/home/stat-icons.tsx` |
| Stat orbs (art map, sizes, words, float) | `components/home/stat-orbs.tsx`, `stat-orb-art.ts`, `constants/stat-orbs.ts` |
| The Your Learning Journey card: island, step tokens, Explore button | `components/home/achievement-card.tsx`, `components/home/use-journey-steps.ts`, `scripts/prepare-journey-art.py` |
| Destinations | `stories` (catalogue) and `progress` (catalogue opened at Progress via `sectionRequest`), both from the bar; the island, from the Your Learning Journey card |

Return-visit states, in priority order: new achievement → story completed → long absence
(7+ days) → active streak (2+ days) → first visit today → normal. Messages are always
encouraging; a lapsed streak is shown as an invitation to start one, never as a loss.

The Screensafe mark inside the ring (`ScreenTimeGuard`) is the shield-and-clock artwork
`screensafe-shield.png`, cut white-on-alpha from the operator's icon (2026-09-21) and tinted by the
ring to its state; it replaced a hand-drawn SVG of the same idea.

Tapping the Screensafe ring holds the whole screen until the window's move has finished
(`useScreenTimeLock` and `ScreenTimeInputLock` in `components/home/screen-time-input-lock.tsx`;
operator request 2026-11-12). The home and the library each hold it from the tap until the
window's open has landed (`onOpenSettled`, fired by the open's last `withTiming`, or at once
under Reduce Motion), and again from `onCloseStart` until `onClose`. While it is held, a
full-screen layer above the window takes every touch, and the bar's own presses (the ring
included) are ignored. A tap during the move used to cut the open short, or reopen the window
over a bar that had already come back. An open that is cut short never reports that it has
landed; the close that cut it releases the hold. On the library, Android back pressed before
the window appears cancels the open and puts the bar back.

Motion budget: background stars twinkle, the hero stars and sparkles breathe (opacity 0.75–1,
scale to 1.04, 2.5–6 s each, never in step), clouds drift 2–6 px over 9–15 s, the shooting star
crosses once every 16 s, the sun floats 2 px over 4.5 s, the four stat icons each move in their
own way (a page flicks, the clock keeps time, the leaf sways, the flame flickers),
the cover gives an occasional sparkle, the journey card's island star glints once when a badge
is new. Cards compress
about 2.5% on touch, the continue arrow dips to 90% and brightens, and arrows nudge on tap.
Under Reduce Motion the sky keeps only faint opacity changes (`heroMotionMode` → `gentle`);
everything stops while the page is not the one showing.

## The island (from the Your Learning Journey card)

Built 2026-10-02 at the operator's request. Pressing the card does not slide to a page: the
home's parts slide out of view, the sky dives at the earth, cloud closes over the screen, and
it opens on an island seen from the air, with the same sun or moon as the home screen a good
deal bigger on its horizon. The island's header is the one the other pages have (operator,
2026-10-02): the labelled Home pill on the left, which plays the trip back the other way, and
the speaker on the right, which turns the sound off and on. The island holds nothing else yet;
what goes on it is a later decision.

```
AchievementCard press → voyage.depart()
  home → leaving → crossing → arriving → island → returning → recrossing → landing → home
         (main page)   (island page, under cloud)          (island page)   (main page, under cloud)
```

| Concern | Location |
|---------|----------|
| Phases, which page each shows, timings (full and reduced), and every curve as a pure worklet | `constants/island-voyage.ts` |
| The state machine: three shared values (`travel`, `clouds`, `arrival`), timers, the page change | `contexts/island-voyage-context.tsx` (`useIslandVoyageController` in `app/_layout.tsx`, handed down by `IslandVoyageProvider`) |
| The cloud, and the touch guard while travelling (above the bar, zIndex 1600) | `components/island/voyage-layer.tsx` |
| The home's parts leaving, and the sky's dive | `components/home/voyage-row.tsx` (`VoyageRow`, `useVoyageZoom`), used by `home-scene.tsx` and `home-hero-sky.tsx` |
| The bar sinking | `JourneyBarOutlet` reads the voyage and translates the bar by `barSink` |
| The island screen | `components/island/island-scene.tsx` |
| Where the picture, the horizon band and the sun sit on any screen | `constants/island-scene.ts` (`islandLayout`) |
| The paintings, the layers cut from them, and the numbers they are laid out from | `assets/images/island/` (tablets), `assets/images/island-phone/` (phones), `constants/island-art.ts` and `constants/island-art-phone.ts` (generated), `scripts/prepare-island-art.py` |
| Which painting, trail and gulls a device is given | `constants/island-map.ts` (`islandMapFor`, `TABLET_ISLAND`, `PHONE_ISLAND`) |

How it holds together:

- **Three numbers drive everything.** `travel` (0 home at rest, 1 home gone) moves the rows, the
  bar and the zoom; `clouds` (0 clear, 1 covered, 2 clear again on the far side) drives the cover,
  so the cloud always travels towards the eye, in and out; `arrival` (0 to 1) settles the island
  and raises the sun. The controller runs them in time and changes phase on JS timers of the
  same length.
- **The page changes only under full cloud**, and at once: `island` is in `INSTANT_PAGES`, so
  `EnhancedPageTransition` places it without a slide. The island is mounted there too, under the
  shut cloud, a piece for each frame the screen draws (`BUILD_ORDER` in `island-scene.tsx`, paced
  from the UI thread by `hooks/use-built-in-steps.ts`; JavaScript's own frames run ahead of the
  screen, and paced by those the pieces piled into one 80 ms stall). It says it is ready once every
  piece is up, its picture has loaded and two frames have been drawn; the cloud waits for that, for
  at most `crossingMaxMs`. On an iPhone 11, first trip after launch, it took 516 ms of the 800. In
  any other phase the island is whole on its first draw.
- **No work lands on a moving frame** (2026-10-03, after the operator saw the voyage jitter).
  Each rule below came from a recording of the first trip after launch on an iPhone 16 Pro
  simulator, reading the gaps in `xcrun simctl io recordVideo`'s frame timestamps:
  - A phase's motion and its timers start from an effect after the phase has been drawn, and
    only once `whenCalm` (`utils/when-calm.ts`) has seen three frames come on time: at most
    `CALM.maxWaitMs` (500 ms) for a motion that starts under the cloud (`arriving`, `landing`),
    `CALM.afterTapMs` (200 ms) for one a tap starts (`leaving`, `returning`). Started first, the
    phase's re-render landed on the motion's opening frames: 60-100 ms hitches at the tap and as
    the cloud parted.
  - The island and the home count as settled (their trees, waves, sky and sun start moving) only
    once they have arrived: the island not while `crossing` or `arriving`, the home not while
    `recrossing` or `landing`. Counted from the page switch, both started 0.8 s later, mid-arrival.
  - Pages are warmed only while the voyage is `home` (`prewarmedDuring`), and one on the warm list
    that the child has opened stays mounted like the others. Until 2026-12-30 the trip back dropped
    the library, then built it again 1.2 s after the switch: on an iPad the cards sliding home stood
    still, half faded, for 100 ms and jumped to their places.
  - The header and the step card are never fully transparent (`CHROME_TRACE`, 1%), so iOS draws
    them under the cloud rather than for the first time as they begin to fade in.
  Measured on the first trip after launch: the dive went from 17 frames lost (worst 168 ms) to
  1-6 (worst under 40 ms, and none while anything was moving in the last run); the arrival from a
  72 ms hitch as the cloud parted to 1-4 frames lost, worst 25-40 ms. The work is still there; it
  happens under the shut cloud, which now holds about a second rather than half of one. The Mac
  was swapping heavily throughout, so small single hitches varied from run to run; the trip home
  was measured once, before its fixes.
- **The zoom is about the foot of the screen**, which is where the earth's centre is
  (`constants/earth.ts`; the painted planet's centre lies a little below it), far enough to
  bring the globe past the far corners (`voyageMaxZoom`).
  The sun is zoomed in a layer of its own so it stays above the scroll view and can still be
  touched.
- **The sun stands behind the horizon.** Three layers: the picture, the sun, then the band of the
  picture round the horizon with the sky cut out of it, so the foot of the disc is hidden by the
  mountains, the trees and the low cloud. `islandLayout` makes the sun as big as it can be with
  the whole face (the top 76% of the art) above the tallest thing in front of it and its top
  clear of the status bar. The sun is clipped at the foot of the band, and rises from below it.
  The cloud on the horizon is fuller in the band than in the picture: as painted it was two
  banks with sky between, and the foot of the moon showed through in patches (operator,
  2026-10-02), so `prepare-island-art.py` sets copies of the picture's own cloud behind the
  painted cloud (`CLOUD_FILLS`) until nothing of the disc shows below the cloud tops. To move
  or add a copy, change that list and run the script; the picture itself is never edited.
- **Night** is the same picture under a navy tint, with the band tinted by the same amount in
  its own shape (`tintColor`), so the moon between them is not dimmed.
- **Reduce Motion**: nothing slides or zooms; the screen fades through plain fog and back
  (`VOYAGE_TIMING.reduced`, no cloud shapes).
- **Leaving by another road** (a sign-out, a deep link) while on the island: `_layout` tells the
  voyage the island is no longer showing (`settleHome`) so the home is not left zoomed.
- A new page must be in `PageKey`, in `EnhancedPageTransition`'s map of shared values, and in the
  pages handed to it, or it never mounts.

### The island alive

Since 2026-10-02 (operator request) the island moves: the trees sway, the clouds drift, the
water ripples and gulls fly across. Each painting is one file the operator supplied and is
never edited; `scripts/prepare-island-art.py` takes it apart into layers, and the app draws the
layers and moves them.

**Two paintings, one per kind of device** (operator, 2026-10-03). Tablets show the wide painting
(`assets/images/island/island.webp`, 1122×1402). Phones show a second painting of the same
island made for a tall screen (`assets/images/island-phone/island.webp`, 941×1672): cropped to
a phone, the wide one lost its sides and crowded the trail. `useAccessibility().isTablet` picks
between them through `islandMapFor` (`constants/island-map.ts`), and each `IslandMap` carries
everything that differs: the art, the trail and its guide points, the dash spacing, a
`trailScale` for the dash and glow sizes, and the gulls' courses. The scene hands the map's
parts to the water, the falls, the lights, the gulls, the trail and `useLearningPlan`. The
script makes both: with no option, or `--art tablet`, the wide one exactly as before (checked:
regenerating it changed no file); with `--art phone`, the phone's layers into
`assets/images/island-phone/` and its places into `constants/island-art-phone.ts`
(`ISLAND_ART_PHONE`). Everything read off the phone painting (the sky, sea line and sun,
the mountains, clouds, trees, falls, windows, lamps and lighthouse) is in the script's `PHONE`
table. On the phone painting the clouds on the right and the cloud bank on the horizon are one
mass, so they drift as one near cloud, and the line between it and the far clouds on the left
runs at x 370, where no cloud is cut (at first it ran at x 430, and a small cloud by the
mountain peak was half in front of the sun and half behind it). That small cloud then hung in
front of the sun's face, and the operator asked for it gone: it is in `CLOUDS_LEFT_OUT`,
painted out of the base like every moving cloud but drawn in no layer, and so is a thin strand
of it the script had taken for land (`LEFT_OUT_SPECK`). The operator then found a single
pixel of moon glowing through between the mountain and the cloud: a pocket of painted sky shut
in between them, and a ring of half-clear pixels in the cloud round it. Inside
`CLOUD_UNDER_MOUNTAIN` (the stretch where the cloud lies against the sun) the near cloud is now
carried under the mountain and into such pockets, and small see-through holes inside the
cloud's own body are made solid (`closed`), so the fix drifts with the cloud. A patch in the
still band was tried first and dropped: the band and the cloud are each darkened separately at
night, so wherever the band is part-clear over the cloud it comes out lighter, and the patch's
edge showed as a light stroke. Checked by measuring the light let through at each of the 15
drift positions, and on the iPhone 16 Pro at night. As on the tablet, the bank
in front of the sun is filled out with copies of the painting's own low cloud (`CLOUD_BANK`,
`CLOUD_FILLS`): as painted it has open sky between it and the mountain, under its low middle,
and between two peaks, and the foot of the sun showed through there (operator, 2026-10-03). It has no swelling corner cloud, and only the waterfall
a phone can see moves (the lower falls and the beach island sit under the step card on every
phone).

```
back  island-base      the painting with everything that moves painted out
      island-water-1…3 wave marks, cross-faded in turn
      waterfalls       streaks running down each fall and ripples spreading in its
                       pool, behind covers cut to their shape; spray at the foot
      low trees        each on its own, leaning about its foot
      far clouds       high left and right, drifting; corner cloud, swelling
      (night tint)
      stars by night   island-stars-1…3, in open sky only, twinkling in turn
      the sun or moon
      horizon cloud    drifting, in front of the sun
      island-land      the horizon band, sky and cloud and water cut out
      horizon trees
front gulls by day     drawn in code
      lights by night  lit windows, lamps by the houses and on the bridge, and the
                       lighthouse: glow, twin beams, a pulse of light
```

**Stars at night** (operator, 2026-10-03), on both paintings. The art script places them only in
open sky, clear of every cloud as far as it drifts (`stars_of`), so nothing that moves passes over
them, and draws them into three sheets. They are as big on screen as the home screen's stars
(1.1 and 1.9 points, about one in five the larger, some warm-white), set by `STAR_POINT` (painting
pixels per screen point where that painting is usually shown) and spaced by `STAR_EVERY`. The
scene shows them at night only, over the night tint and behind the moon, so the moon, the clouds
and the land hide them. Each sheet dims to `starFloor` (42%, as on the home screen) and back once
per turn of the lamp's clock, a third of a turn after the one before (`starGlow`), so some stars
are always bright; with Reduce Motion they hold still.

| Concern | Location |
|---------|----------|
| Every curve (sway, drift, swell, ripple, flight, wingbeat), as pure worklets, and the gulls' courses | `constants/island-life.ts` |
| Seven clocks, each turning 0→1 for ever; stopped and reset when the island is not showing | `hooks/use-island-clocks.ts` |
| The pieces | `components/island/island-clouds.tsx`, `island-trees.tsx`, `island-water.tsx`, `island-falls.tsx`, `island-gulls.tsx`, `island-lights.tsx`, `island-stars.tsx`, `moonlit-image.tsx` |
| Which pieces exist and where each sits in the painting | `constants/island-art.ts` (generated: `farClouds`, `nearClouds`, `billows`, `lowTrees`, `horizonTrees`, `water`, `falls`, `litWindows`, `villageLamps`, `lighthouse`) |

- **Everything is a function of a clock**, so nothing accumulates: a tree's lean is
  `treeSway(wind, index, sway)`, a cloud's place `cloudDrift(tide, …)`. All of it runs on the UI
  thread; no state changes while the island is alive.
- **A cloud only drifts away from where it was painted and back**, and each is carried on a
  little way under the land in its own colour, so no hole opens where a tree stood in front of it.
- **A tree leaves a gap when it leans.** What was behind it is not in the painting, so the script
  fills the gap with a blur of what is round it; on the horizon, where the tree stood against
  cloud, the land is left open so the moving cloud shows through.
- **The water is three sheets of drawn wave marks**, each stroke a little further along on the
  next sheet; `waterGlow` cross-fades them so that the light on show is always the same.
- **A waterfall is a strip of streaks running down behind a cover** (operator, 2026-10-02: the
  first version, wave marks on the water sheets, could not be seen). The strip repeats every
  `tile` rows, so `fallShift` only ever moves it within one tile and the join is never seen. The
  cover is the painting round the fall with a hole the shape of the falling water, so the streaks
  show nowhere else. Two puffs of spray swell and fade at the foot.
- **The pool at the foot of each fall ripples** (operator, 2026-10-02): three rings spread one
  after another from where the water lands (`poolRing`), in a window behind a cover of the pool's
  own shape. Every cover, fall or pool, has a hole wherever *any* fall or pool lies, and all the
  windows are drawn before all the covers (`IslandWaterfalls`), so one cover never hides what
  moves under its neighbour. A ripple cannot be seen over painted foam; the lowest pool's rings
  start further out, in open water, for that reason.
- **The gulls are drawn**, not cut from the painting (the painted ones are painted out): two
  wings hinged at a body, flapping in bursts and gliding between. Their courses are numbers in
  `GULL_COURSES`. **They fly by day only** (operator, 2026-10-02).
- **Night**: pieces behind the moon take the night from the one tint over the painting; pieces in
  front of it (horizon cloud, land, horizon trees) are each dimmed in their own shape
  (`MoonlitImage`).
- **Night lights** (operator, 2026-10-02), drawn over everything in place of the gulls: the
  windows of the three cottages, the lighthouse and its keeper's house are lit (one steady
  sheet); eleven lamps stand by the houses and on the bridge posts, in two sheets that glimmer
  out of step (lamps scattered along the paths were tried and removed at the operator's request
  the same day); and the lighthouse behaves like a pulsar (operator's word): twin thin beams
  turn about the lamp (`beamReach` is the cosine of the turn, so they shorten to nothing as they
  swing through the eye), the lamp flashes at that moment, twice a turn (`lampFlare`), and a ring
  of light spreads from each flash and fades (`pulseRing`). Where
  the windows and lamps are is written in the script (`WINDOWS`, `VILLAGE_LAMPS`,
  `LIGHTHOUSE_LAMP`); the script stops if a lamp is on water or on a tree that sways. With the
  clocks stopped the lights are still lit, only steady.
- **Reduce Motion, or the island not showing**: the clocks stay at nought and the scene is the
  painting at rest.
- To add or move a tree, cloud or gull, change the lists at the top of the script (or
  `GULL_COURSES`) and run it; `--debug <dir>` writes the layers put back together at rest and
  with everything moved as far as it goes, and prints how far the first is from the painting.

Not yet seen on a device: Android, a small phone, a tablet on its side, Reduce Motion. Frame
rate with about fifty pieces moving has been watched in the simulator only, not measured on a phone.

### The learning plan on the island

Built 2026-10-03 at the operator's request, to the operator's mock: seven numbered checkpoints
on a dotted trail that starts on the islet at the top right and winds down the island to the
bridge, with a card at the foot of the screen for the day that is next. One checkpoint is one
day's activity; a week is a plan. The operator's decisions: the week is a **mix of what the app
already has** (the three books, read together, listened to and recorded in a grown-up's voice, and
the music practise; the words, numbers and feelings games were removed on 2026-10-16 to be
built afresh, see `PHASE-10-LEARNING-GAMES.md`); **one step
opens a day** — finishing today's opens the next tomorrow, and nothing expires. **Preview** was
left out at first and added the same day, when the operator asked for the card to match their
mock like for like. The older screens keep their own design; the plan only sets the child off on
them, opens their own preview cards, and hears when they are finished.

```
island        PlanTrail (glowing dashes along each leg's own curve through its guide points; gold as far as the open day)
              PlanCheckpoint ×7 (on the stage, so they settle in with the island; the open one breathes with the wind)
              PlanPanel (a floating card outside the stage, fading in with the header)
  Start / open checkpoint → useLearningPlan().start(view) → store.beginPlanStep(run) → _layout.handleStartActivity(launch)
     story    → requestStoryOpen(story, mode) — the reader opens over the island in the day's mode (read, narrate or record); markStoryCompleted ticks the day
     music    → practise page; the music challenge's onComplete ticks it (a skipped song does not)
     game     → the game page slides up as the practise does; the shell's completed mission ticks it (recordMissionFinished); Back or a spent day leaves it open
  back from any of them → the island, at rest, as it was
  Preview › (story days only, `previewable`) → useLearningPlan().start(view) → _layout.handlePreviewActivity(launch, coverRect)
     story    → the story card (story-transition `startTransition`) flies out of the cover; its Cancel, and the reader's close, come back to the island (`storyCardReturnRef`)
```

| Concern | Location |
|---------|----------|
| The plan's shape: steps, kinds, skills, launches | `types/learning-plan.ts` |
| The units a day can be (each book read, recorded and listened to, the wombat's picnic game and the music practise, with the place, aim, skills and minutes of each, and what each must come after) and the three goals a family can pick | `data/plan-units.ts` |
| The week itself: `buildWeek(goals)` scores the units by the family's goals, opens with a book read together, keeps every domain (language, feelings, music, maths), puts each unit after the one it must follow and pulls that one in if the goals had not chosen it (a listen after its recording, the picnic after the wombat's book), and gives the same week for the same goals on any device; no goals gives `ISLAND_WEEK`, the week as it always was | `services/plan-builder.ts`, `data/learning-plan.ts` |
| What the family wants, picked at the end of onboarding or under Edit Profile, kept on the device only | `store/app-store.ts` (`childGoals`, `setChildGoals`), `components/onboarding/onboarding-pages.tsx` (`GoalsPage`) |
| The rules: a step is done, open, opens tomorrow or locked; local days; which days can be previewed; the icon a mode wears | `constants/learning-plan.ts` (`stepStates`, `localDayKey`, `launchFor`, `previewable`, `PLAN_STEP_ICON`, `PLAN_MODE_ICON`) |
| Where the checkpoints are in the painting, the guide points the trail bends through, the trail's geometry, and where a checkpoint's name goes | `constants/island-trail.ts` (`ISLAND_TRAIL`, `ISLAND_TRAIL_VIA`, `trailPath`, `trailDashes`, `checkpointLabelTop`) |
| What is remembered: `learningPlanProgress` (persisted) and `planRun` (not persisted, what the child set off on) | `store/app-store.ts` (`beginPlanStep`, `leavePlanStep`, `recordActivityFinished`, `markStoryCompleted`, `stepTickedOff`) |
| The view the island draws from, refreshed each minute so midnight opens the next step | `hooks/use-learning-plan.ts` |
| The pieces | `components/island/plan-trail.tsx`, `plan-checkpoint.tsx`, `plan-panel.tsx` |

### Games: the experience shell and the Place engine

Built 2026-10-17 (Phase 10, M2). A game is a **pack** (data, layered art, short sounds) played by an
**engine** inside one **shell**. The shell owns everything a game needs once: loading, the intro
where the host shows the first action, play, pause, the celebration, the real-world bridge and the
way back. Strings are never in a pack: the manifest carries keys into the 14 locales. The first
pack, *Wombat's Picnic Count*, is bundled under `assets/packs/wombat-picnic/` and is day 3 of the
island week; its art is cut from *Snuggle Little Wombat* by `scripts/prepare-pack-art.py`.

```
island day 3 → PlanLaunch { kind: 'game', packId, missionId } → _layout: page 'game' (slides up like practise; currentScreen 'game')
   ExperiencePage (band from the child's age) → ExperienceShell(packId, missionId)
      loading → loadPack (bundled only, for now) → intro (host shows the first action once) → playing ⇄ paused
      → celebrating (recordMissionFinished, the save cleared, two seconds) → bridge (three tips, Finish) → done(completed)
      Back, or the day's screen time running out, → done(left), with what was placed saved per child for next time
   PlaceEngine: layers from the crop for this device (phone or tablet, never both), fitted whole inside the safe area;
      tap-place in every band ('1-2': a tap sends the thing to its zone; '2-4': tap then tap the zone; '4+': drag too, snapping within 24 pt);
      every input goes through apply(rules, state, input) → effects: place, refuse, play-sound, react-host, set-state, stage, complete
```

| Concern | Location |
|---------|----------|
| The pack manifest: art per crop (layers with frames and clocks, where each placeable thing starts, where each zone is), objects with states, zones, rules, missions by band in stages, sounds, keys | `types/game-pack.ts`, `assets/packs/<pack>/pack.json` |
| The rules interpreter, pure: triggers (tap, hold, dropInto, refused, countEquals, allPlaced, stageMet, missionMet, chose) and effects, `once`, stages met in order, mission rules after pack rules | `components/experience/rules.ts` |
| What makes a pack valid (files present, layers in both crops, keys in all 14 locales, every band, within 3 MB), checked by Jest for every bundled pack | `services/pack-validation.ts`, `__tests__/services/bundled-packs.test.ts` |
| Loading a pack and resolving its files to what Metro bundled | `services/pack-service.ts`, `data/bundled-packs.ts`, `assets/packs/<pack>/index.ts` (written by the art script) |
| The shell's lifecycle as a pure reducer (every phase × every event), and the shell itself | `components/experience/shell-state.ts`, `experience-shell.tsx` |
| The Place engine: fitting the painting, snapping a drop to a zone, laying placed things along a zone, the host's reactions, the twinkling star sheets | `components/experience/engines/place/place-geometry.ts`, `place-engine.tsx` |
| Sounds: one `expo-audio` player per pack sound, made with the scene and released with it; silent when the app is muted | `components/experience/pack-sounds.ts` |
| What is remembered: `gameSaves[child][pack]` (persisted, never synced, cleared with the profile and by the `progress=clear` seed), `challengeCounts.mission`, the plan day ticked through `planRun` | `store/app-store.ts` (`saveGame`, `clearGameSave`, `gameSaveFor`, `recordMissionFinished`) |
| The page's three registration points, as every page has | `app/_layout.tsx` (`PageKey`, `handleStartActivity`), `constants/page-slide.ts` (`ISLAND_ACTIVITY_PAGES`), `components/ui/enhanced-page-transition.tsx` |
| Screensafe: the game page counts as an activity (warnings wait), and the shell leaves on the day's limit so the owl speaks on the island | `hooks/use-activity-in-progress.ts`, `components/screen-time/screen-time-provider.tsx`, `experience-shell.tsx` |
| Making a pack's art and sounds from a book | `scripts/prepare-pack-art.py` |

Not yet built (M3 onwards): packs downloaded from the CMS, free play from the Library and the Make
engine. A game opened from a book's page and the Choose engine arrived with Phase 12 stage 0, and
the Scene engine (for `tap_scene`) with the second book, below.

### Learning challenges on a page (Phase 12, stage 0)

Built 2026-11-09 against [`PHASE-12-LEARNING-LIBRARY.md`](../PHASE-12-LEARNING-LIBRARY.md). A
story page may carry one **learning challenge**: a short game played *over* the page,
with the page art as its backdrop, whose copy, pictures and bands all travel **inline in the story
data** (`page.learningChallenge`, `interactionType: 'learning_challenge'`), not in a pack. The
engine is chosen from the challenge's **family**; `mechanicId` and `adapter` only parameterise it.
Nothing in a book names an engine, so book 76 is a folder and an upload.

```
reader, a learning_challenge page → the next-page button (right-touch-area) opens the challenge until it has been played on this visit to the page; the story text box slides down and fades away while the game is up (and pointer/screen-reader hidden), then slides back when it ends (leaving the page forgets it, so back still goes back and coming forward again replays the game); there is no separate "Have a go" button (removed 2026-11-10); record mode turns as before
   LearningChallengeHost over the page (same slot and z-order as the music challenge)
      shellReducer: loading → intro (the cards arrive) → playing; one steady prompt, the instruction, from the first frame (no setup line, no hint swaps, nothing for the grown-up underneath)
         → celebrating (the choice's successLine over the page's own painting)
              a choice with tips: the cards fade out and the band goes with them; once they have gone (at once under Reduce Motion) the host hands { tips: { picture, label, heading, tips } | null, storyText, after } to the reader in onDone. There is no Skip (removed 2026-11-11, operator decision) and no Next in the game
            → done → onDone({ tips, storyText, after }) → challengeDone(pageId, 'learning') → the text box slides back on the same page, telling the chosen item's own outcome.storyText (per band and language, through getLocalizedText) in place of the page's text when it has one; leaving the page forgets it, so coming back shows the page's own text; the reader's next arrow carries on with the story. A choice's story text has no narration audio yet
            → the chosen page: `after` is the chosen item's outcome.stateAfter, else the challenge's stateAfter, else null. The reader turns to it the way Next turns a page (operator, 2026-11-12: "the page should turn like any other page"): `crossFade` holds the page's own words and its painting underneath, the page with the chosen picture (`learning-outcome-picture`, at patchFrame(after, art), the screen for a book that is not cover-fit) fades in over `PAGE_IMAGE_FADE_MS`, and the words fade out and the choice's own words fade in, with Next and Back waiting until the turn is done. A choice with words but no picture turns only its words; one with neither turns nothing. The host draws no after picture of its own, and its veil over the page fades out with the cards (`exiting={FadeOut}` over `LEAVE_MS`) the moment a choice is made, so the turn starts from the page as it is. The reader keeps it for that page (`learningOutcome`, by page id) and the leaving layer keeps what it showed (`previousOutcome`). A whole-master after (`coversMaster`: 0,0 and 1×1) is a page of its own: it also replaces the blurred bands on an upright tablet. It stays until the page is turned, is held in the leaving layer through the turn's cross-fade, and is gone when the page is visited again, so coming back shows the page's own painting and offers the game again (operator, 2026-11-12). Little Fox gives every choice on pages 4, 8 and 11 such a page (`page-N/outcomes/<item>.webp`, rendered by ai-tools as that page's choice alternatives) with words of its own in every band it is offered to; The Lantern Bridge does the same for its page 11 choices (offer a paw, share the lamp), while its two counting pages, 4 and 8, keep their painting (operator, 2026-11-12). To keep the bridge the same throughout, only page 5 happens on it: pages 6-10 were redrawn on the riverbank at its foot, page 8's three hooks now hang on three lamp posts by the river (tap spots measured again on the new painting), and the words of pages 6 and 10 were changed to match; page 11 was redrawn to fix Toby's paws, and its choice pages with it (operator, 2026-11-12). Since 2026-11-16 the book is told again from page 6 (a bag of lanterns on the last post lights the bridge): the counting games are on pages 4 and 7 and the choice with its two pages on page 10, all on the new paintings (`PHASE-12-LEARNING-LIBRARY.md`)
   the tips (components/stories/learning-tips.tsx), kept by the reader for this page only: a small golden star-dotted "i" (TipsBadge, 34 pt scaled, breathing gold halo, sparkle and a small wiggle while closed) sits on the text box's top-right corner; pressing it slides the text box away again and fades in TipsPanel (picture in a circle, named, the successLine as heading, up to three tips for the child) in tipsPanelFrame, clear of the corner buttons, the tips centred in their own block and Close at the panel's foot; Close fades the tips away and brings the text back. While open, the panel sits in a clear full-screen shield (`learning-tips-shield`, zIndex 30, above the corner coins' 20 and the controls layer's 10, modal to VoiceOver), so nothing but Close can be pressed, the badge included (operator, 2026-11-11). Closed, the panel and shield are out of reach and out of the screen reader. Turning the page forgets the tips
   engineFor(family): choose → ChooseEngine (a tray of 2–3 pictured cards inside the page's safe zone, 28–72 % across, 23–60 % down; tap only in every band)
      open mechanic (target ''): any card completes; guided: a non-target card wobbles ('repair'), its picture and word are set aside (TRIED_OPACITY, no motion, so Reduce Motion shows it too) and it stays live, while the prompt explains the clue: that card's own items[].outcome.successLine, else the challenge's hints in turn (only the cards with no line of their own move the hints on), else the instruction again; the target completes; never a wrong sound or word (the family's repair contract, `mechanics.json` families, 2026-12-02)
      each card names its picture underneath (the item's label); the chosen card stays in view, ringed, while the others dim; its own outcome (items[].outcome.successLine / stateAfter / tips) is shown when it has one, else the challenge's shared line and patch
   engineFor(family): tap_scene → SceneEngine (no cards: each item is a hotspot on the page art, items[].hotspot in master fractions, placed by spotFrame(hotspot, art) and grown to 56 pt around its centre; a soft breathing ring until found)
      sceneMode(adapter): multi_tap_count → count (each spot once, numbered 1, 2, 3 in the order tapped; the last one completes), difference_find → every (the same, ticked), anything else → find (the target completes; another spot wobbles, its ring dims to TRIED_RING without motion and it stays live, and the prompt explains the clue the same way a wrong card does; an open scene takes any spot)
      a spot tapped again keeps its number and the prompt keeps the question; no wrong sound; a found spot's own successLine is shown when it has one
      a counted spot may leave its own picture (count / every, items[].outcome.stateAfter as a small patch in master fractions): the host hands the pictures so far to the reader as each spot is counted (onReveal, in the order tapped); the reader draws them in the page-art layer, under the veil (learning-revealed-picture, patchFrame against the page's own art frame, a REVEAL_MS fade, none under Reduce Motion) and keeps them when the game ends; that spot loses its ring so the picture shows, and keeps its number. find reveals nothing during play: its stateAfter is still the `after` handed over at the end
      advanceOnComplete: true → the reader turns to the next page by itself once the game is done, and the pictures stay on the outgoing page through the cross-fade (previousRevealed). It is for a game that asks for every item and ends on the next page's picture: the CMS validator refuses the flag on any other adapter or beside a challenge-level stateAfter, and the reader stays on the page whenever the game hands over an after picture, story text or tips of its own, so none is lost. The Lantern Bridge's page 7 hangs page 8's three lanterns this way, one per hook pressed, then page 8 loads (operator, 2026-11-17)
      the prompt sits at the top unless it (at two lines) would lie over the spots or the pictures they leave; then it sits at the bottom, when the bottom is clear of them
```

| Concern | Location |
|---------|----------|
| The challenge as data (families, domains, copy per level and language, items with spoken labels and either a picture (choose) or a `hotspot` on the page art (tap_scene), an optional `outcome` of their own, `byAge` per band, `stateAfter`), mirrored in the gateway and the CMS schema; Little Fox and The Lantern Bridge are the shared fixtures | `types/story.ts` (`LearningChallenge`), `gateway-service/.../model/LearningChallenge.java`, `scripts/story-schema.json` (`definitions`), `contract-fixtures/stories/little-fox-meets-a-friend.json`, `the-lantern-bridge.json` |
| Which engine a family plays on, and which families a page may offer today (`isFamilyPlayable` reads `PAGE_FAMILIES_BUILT`: `choose` and `tap_scene`; `authored_sim` and `navigate` share the Scene engine but wait for their own modes); a page whose family is not built reads as a plain page | `components/experience/engines/index.ts` |
| The Choose engine and its geometry (tray in the safe zone, square cards in a row, `chooseOutcome`) | `components/experience/engines/choose/choose-engine.tsx`, `choose-layout.ts` |
| The Scene engine and its rules (`sceneMode`, `spotFrame`, `sceneTap`, `MIN_SPOT`) | `components/experience/engines/scene/scene-engine.tsx`, `scene-layout.ts` |
| The host: the shell's reducer with the `skip` event and `skipped` phase, the steady prompt, one `onDone({ tips, storyText, after })` that hands a teaching choice's tips, any choice's own story text and its after picture to the reader once the cards have gone, for the reader to turn to, and `onReveal(pictures)` for a counting scene whose spots each leave a picture; no Skip and no tips UI of its own. The catalogue's `copy.hints`, `setupLine` and `parentPrompt` stay in the data but are not shown (the operator found the changing prompt and the grown-up band confusing on device, 2026-11-09) | `components/stories/learning-challenge-host.tsx`, `components/experience/shell-state.ts` |
| Copy and choices resolved for a band, language and reading level (English fallback, nearest level) | `components/stories/learning-challenge-view.ts` |
| The reader: `isLearningChallengePage`, the next-page button as the way into the challenge (`learningChallengePlayedOn`, cleared on every page change), the text box sliding away while a challenge or its tips are open, the reader's chrome passed to the host so the prompt sits clear of it, no auto-advance in narrate mode, `challengeDone(pageId, 'learning')` when a challenge ends, which returns to the same page, the tips badge on the text box and the tips panel, and the chosen page turned to like any page and held over the painting until the page is turned (`learningOutcome`, `crossFade`) | `components/stories/story-book-reader.tsx` |
| **Cover fit.** A book with `displayFit: 'cover'` (the Phase 12 books: full-screen 4:3 masters, narration at the bottom) is drawn at an explicit cover frame with none of the older books' 1.35/1.8 zoom: `focusFrame(screen, challengeFocus(page.learningChallenge))` is the centred `coverFrame(screen)` unless the page's challenge has hotspots that the centred crop would cut off, in which case the art moves just far enough to keep every spot shown in any age band `FOCUS_MARGIN` (24 pt) inside the screen (it never opens a gap at an edge, and centres on spots taller than the screen). The reading view and the challenge use that one frame, so the picture does not jump when the game opens, and it goes to the host as `art`, so the tray's safe zone and `patchFrame(stateAfter, art)` are placed in the master's own coordinates, as the ai-tools display contract asks. Every book, cover-fit or not, puts the narration along the bottom edge between the page-turn arrows (`narrationLayout(width, height, insets, isTablet)`, in both orientations; since 2026-11-11 for older books too). Older books keep contain-and-zoom and the screen as their frame. **Tablets (operator, 2026-11-12):** a tablet draws the phone's reader scaled up, by `readerScale` (its long side over the reference phone's 874 pt, about 1.38 on an 11-inch iPad, against `PHONE_READER`). The caption is the phone's box and the phone's 16 pt words times `captionScale`, which is that scale or less, so that the box fits between the arrows. Lines wrap as they do on the phone, and the text-size option scales the words as it does there. The tips panel is the phone's panel, with its words, padding and Close, times the scale `tipsPanelLayout` gives, centred; upright, it takes the width the side arrows leave and stays above the corner arrows. Upright, a cover-fit page shows the whole scene (`readerArtFrame` → `containFrame`) across the middle, with the same picture blurred and dimmed behind it in the bands above and below (`story-page-scene-bands`). An older, contained book keeps its own zoomed picture but gets the same blurred bands behind it (operator, 2026-11-12). The challenge plays on that whole scene, but its cards keep the size the cover fit gave them (`trayArt`). On its side, a tablet keeps the cover fit, and its choice cards are big and centred on the screen (`centredTray`: 62 % of the width, 36 % of the height). | `components/stories/page-frame.ts`, `narration-layout.ts`, `story-book-reader.tsx` (`renderPageImage`), `learning-challenge-host.tsx`, `choose-layout.ts` (`trayFrame(art, bounds)`) |
| A challenge's pictures travel with the book: counted for download, resolved to the cache, checked for integrity | `services/page-assets.ts`, `asset-download-utils.ts`, `cache-manager.ts` |
| Content checks a book must pass (cadence by band, each mechanic once and as the catalogue says, bands and targets (a counting mechanic, which asks for every item, names none), copy and labels, a picture for every choice and a hotspot on the picture for every scene item, art present), run by `cms-manager validate` | `scripts/lib/learning-challenges.js`, `scripts/learning/mechanics.json` (the ai-tools catalogue, version 2), `scripts/cms-manager/src/lib/schema-validator.js` |
| App chrome strings (`experience.tips`, `common.close`) in all 14 locales; the story's own lines come from the book | `locales/*/index.ts` |

Dev bundle (2026-11-09): `data/generated-stories/little-fox-meets-a-friend.ts` is built from the contract
fixture; under `assets/stories/little-fox-meets-a-friend/` the pages, covers and after-states are the
ai-tools render of the same day, and the choice cards are cut from the rendered pose sheets until
ai-tools renders cut-outs and per-choice patches. It is replaced by the export once that lands. Page 4 (E06, a calming choice; operator,
2026-11-11, replacing the E01 feelings faces) asks "What should Finn do to help Bramble?" after his
loud hello, with three pictured ways to help (Say sorry, Talk softly, Stay still), each with its own
line and three tips for the child, two of them for the `1-2` band; page 8 (E02, choosing a kind way to help) likewise offers three
ways Finn could help, each with its own line and after picture; page 11 (L11, choosing what to say)
offers three gentle things Finn could say, pictured with their words, each answered by Bramble. All
three shapes still have to flow back into ai-tools' `book.json`.

Rules the tests hold: **skip never records completion**, for music too (`useMusicChallenge.skip`
no longer fires `onComplete`, 2026-11-09); the celebration shows the story's own result and no
stars or scores; the `1-2` band sees the same two cards (Choose items sit at the catalogue minimum,
so the derived rungs coincide). Not yet: the reader's cover fit for 4:3 full-screen pages, the page's
pulsing `interactive_object` as a second way in, the Maestro flow, rendered art for any of the 75.
| Setting off, previewing and coming back | `app/_layout.tsx` (`handleStartActivity`, `handlePreviewActivity`, `launchedFromIslandRef`, `storyCardReturnRef`), `constants/page-slide.ts` (`ISLAND_ACTIVITY_PAGES`, `voyageStaysOut`) |
| Seeding a week part done, for a device check or a Maestro flow | `services/e2e-state.ts` (`planDone=N` on the seed link: the first N days done yesterday) |
| Where a seed link is answered at all | `services/e2e-state.ts` (`isE2eAllowed`): a build made for testing (`extra.e2e`, which `app.config.js` keeps on a local gateway), or a development build whose gateway is local or not configured, as Metro's is. A development build pointed at a deployed gateway ignores seed links, since one can sign a device in, wipe it or reshape its child record (2026-10-29) |

- **Finishing is reported by the screen that knows.** The reader reports a finished book
  (`markStoryCompleted`, whichever mode it was read in) and the practise screen calls
  `recordActivityFinished(activityId)` from `useMusicChallenge`'s `onComplete`. The store ticks
  the day off only if that book or activity is the one the child set off on from the island
  (`planRun`), so opening the same book from the Library changes nothing. The first finish of a
  day is kept; doing it twice cannot move it to a later day.
- **"Tomorrow" is the local calendar day** (`localDayKey`), not 24 hours: a step finished at
  23:50 opens the next at midnight. The hook keeps a clock of its own so the island need not be
  reopened to see it.
- **The island stays out while an activity it set off is showing**: `voyageStaysOut` keeps the
  voyage in its `island` phase through `practise` when it was launched from the island
  (`launchedFromIslandRef`), so the island is still mounted, at rest, when the activity slides
  away and it slides back. `pageOffset` lifts the island *above* while it shows; from anywhere
  else the island rests below. The activity's back button goes to the island, not the menu, by the
  same flag; the flag and `planRun` are cleared whenever the page is the island or the home.
- **Only main ↔ island is instant** in `EnhancedPageTransition` (both ends in
  `[main, ...instant]`); island ↔ activity slides like any other pair.
- **The phone trail is laid for six phones at once** (2026-10-03, on the phone painting): an
  iPhone SE (375×667), a 16e (390×844), a 16 Pro (402×874), a 16 Pro Max (440×956) and Android
  phones 412 and 360 points wide. It snakes: from the islet top right along the top, back across
  the middle, and home along the foot to the head of the bridge (the bridge itself is under the
  step card on most phones). The places were found by a search that scored overlaps on all six
  screens, kept the circles on land and off the lighthouse and the cottages, and held them near a
  hand-drawn snake; each leg's guide point was then chosen so no dash hides on any phone but the
  SE, which loses 6 of 31 under names, and no leg comes within 16 points of another (operator,
  2026-10-18: the 5 → 6 leg looped back over 4 → 5, because Story Corner sits just under that leg
  and too close to Music Grove for a straight leg of three dashes; 4 → 5 now arcs over the river
  bend, as the legs off the islet already cross water, and 5 → 6 leaves Music Grove heading left).
  Every leg also curves (operator, 2026-10-18: "add a curvature to all the paths"): each bows away
  from its straight line by at least 8% of its length and turns no sharper than 50 degrees along
  the way. Where names crowd both ends of a leg, it takes three guide points, level near its
  circles and sagging between them (phone 1 → 2 and 6 → 7, tablet 2 → 3); 6 → 7 on a phone is the
  tightest, an 8% sag between Echo Glade above and the names below. The dashes at each end of a
  leg also point into the circle they join, within 25 degrees (operator, 2026-10-18, of the phone's
  5 → 6: "needs improving"): its three dashes had run flat out of Music Grove and met Story Corner's
  number badge, 53 degrees off. Music Grove moved 17 painting pixels right and 7 down, and 5 → 6
  now arcs from its side down into Story Corner; tablet 2 → 3, at 21 degrees, is the loosest. An iPhone SE has about 200 points between the horizon and
  the card, too little for seven full checkpoints, so a phone under `CHECKPOINT_COMPACT_BELOW`
  (700 points) tall gets `CHECKPOINT_DIAMETER_COMPACT` (48 points, still over the 44-point touch
  target) and 10-point names (`checkpointSize`). A name is tucked over the foot of its circle
  unless it would run under the card, and then sits above its number badge
  (`checkpointLabelTop`, against a floor the scene works out from the card's measured height).
  `island-trail.test.ts` pins every circle (badge included, `checkpointReachAbove`), every name,
  the header room and the card clear of each other on each of the six phones, and the tablet
  trail on four iPads (mini, Air 11, Pro 11, Pro 13), so a move of one point is caught before a
  device is. Labels take their own width and are clamped to the screen. The phone painting is
  laid out like the tablet one, the sun kept centred where the screen is narrower than the
  painting: phones but the SE see about x 135 to 905 of its 941, the lighthouse included; the SE
  sees all of it.
- **The checkpoints follow the operator's mock** (2026-10-03, the third look that day, matched
  to a close-up they supplied): a disc with a thin pale ring, filled from the centre out, and a
  small round number badge sitting on its top edge. A day not yet open is blue, darker in the
  middle, with a white padlock and a navy keyhole and a soft blue aura; the open day is bright
  yellow with its activity in the middle (an open book for a story, the activity's glyph in the
  book's red otherwise) and a wide yellow glow that breathes with the wind; a finished day is
  amber with a white tick. Badges are navy on blue discs and brown on warm ones. The name sits
  on a rounded tag tucked over the foot of its disc (`CHECKPOINT_SHAPE.labelOverlap`), pale blue
  under blue discs and cream under warm ones, in heavy navy or near-black. Proportions are in
  `CHECKPOINT_SHAPE` (`constants/island-trail.ts`), colours in `CHECKPOINT_TINTS`; both were
  sampled from the operator's images. The names are a point smaller than the mock's proportion
  would make them on a phone (11 pt), to stay readable.
- **The card is the operator's mock, like for like, with the plan's own content** (2026-10-03,
  the third card that day): deep night blue with a pale blue edge and a scatter of sparkles and
  dots (`PLAN_CARD_STARS`, its own set for the phone so no sparkle sits on the words), floating
  a margin in from each side and `PLAN_CARD.bottomGap` off the home indicator. Cover (or the
  activity's tile), "Step N of 7 · <kind of learning>" with the kind in blue, the place, what
  will be read or played, a sentence on what it builds (`plan.islandWeek.<day>.aim`), a chip for
  the minutes and one for each of the day's two skills (`SKILL_ICON`), the app's gold call to
  action (`GoldButton`, "▶ Start activity", `balanced={false}`) and an underlined "Preview ›"
  link. On a tablet it runs nearly the width of the screen (held to `PLAN_CARD.maxWidth`), words
  beside the cover and the buttons beside the words, as in the mock; on a phone it stacks, with
  Start and Preview across the foot. The card itself is not a button. When the next step opens
  tomorrow a moon and "opens tomorrow" stand where the buttons were; after the seventh day it
  says the week is done. There is no next week yet (operator decision pending). Earlier the
  same day it was a full-width sheet, then a compact home-style card; both were replaced.
- **The content is the content's own.** The story days' minutes take in the book's own
  `duration` where it states one (*Hold On, Juni* 5 → 5–7, *My Turn to Ding* 3 → 3–5; tested);
  the games' minutes are the plan's estimate. Day 7 is the **Story Bridge**: *My Turn to Ding* is
  a daytime bus ride about waiting your turn, so the place is not called a bedtime one and the
  day practises patience.
- **Progress is on the device only.** `learningPlanProgress` is persisted with the store and is
  not in the Phase 8 child sync; a second device starts the week afresh.
- **The trail glows, like the operator's mock** (2026-10-03): small slim capsules (`TRAIL_DASH`,
  13 × 8 painting units, 10 apart, sized against a checkpoint as in the mock). Under each leg runs
  one continuous soft band of light (`plan-ribbon-<leg>-<layer>`, six faint round-capped strokes
  through the leg's dashes, widening and fading outward): pale blue along the way ahead, warm
  along the legs walked. Each dash has a tight glint of its own colour, two capsules that soften
  outward; the way ahead is lemon cream on a pale yellow glint, the legs walked are near-white
  on an orange-gold glint, as in the mock's walked leg, so they still read inside the open day's
  yellow glow. **The trail draws no SVG filter.** The first version blurred every band and glint
  with `FeGaussianBlur`; on iOS that blocked the main thread for about 12 s when the island was
  mounted, then half a second into the voyage, so the dive froze before
  the clouds came in. The stacked layers look the same and the longest freeze is now 0.24 s on
  the iPhone 17e and 0.29 s on the iPad Pro 11, first trip after launch. `plan-map.test.tsx`
  fails if any filter comes back. Each leg is its own curve from checkpoint to
  checkpoint through one guide point (`ISLAND_TRAIL_VIA`), chosen so that no dash falls under a
  disc, a number badge or a name on a 390×844 phone or an 834×1210 tablet, and so the curve
  stays close to a straight line; `island-trail.test.ts` counts the hidden dashes (none, on
  either), keeps every dash above the step card, keeps every leg at least 16 points from the
  others, and checks that every leg curves gently (a bow of at least 8% of its length, no turn
  sharper than 50 degrees) and that its end dashes point into the circles they join. To reroute a
  leg, move its guide points and run that test.
- **Every day can be played again, and the last one, once done, opens the road map**
  (operator, 2026-10-05). A done checkpoint can be pressed: `useLearningPlan.start` starts a done day
  as it does an open one, and the step is ticked off again when it finishes, which keeps its first
  date. Locked days and days that open tomorrow still take no press. Tapping the last day while
  it is done plays nothing. It opens the road map over the island (`island-roadmap`,
  `accessibilityViewIsModal`, with the island under it hidden from screen readers).
  "The adventure continues" (`roadmap.title`, 14 languages) sits above the road map, in the room
  the painting leaves between the bear's rock and the panels (`ROADMAP_ART.*.title`). It uses the
  panels' serif at a larger size and a warmer glow, over a soft dark shadow so it reads on the lit
  rock. The map fades in over 420 ms, and the heading fades in 260 ms behind it over 520 ms, so it
  arrives once the map has settled. Back, Play again and Android's back fade both out over 300 ms
  (`ROADMAP.fade`). The map stays mounted until its fade-out finishes (`shownStep`). While it fades
  it takes no touches and is no longer modal, and opening it again mid-fade keeps it. Under Reduce
  Motion the fades shorten to a 150 to 200 ms dissolve and the heading does not wait. A first cut
  used Reanimated's `FadeOut` exiting animation, and on one iPad run the map stayed on screen
  after Back had closed it. Measured from a recording on an iPad Pro 11: the map is in about
  300 ms after the tap, the heading by about 600 ms, and the map is gone about 200 ms after Back. The map has
  its own header: Back to the island, a compact gold "Play again" beside it that closes the map
  and plays the last day, and the speaker. Android's back button closes the map, not the island.
  The map closes whenever the island page is left, and the owl's island tour waits while it is
  up. Once the week is done, the card says any day can be played again and the last one shows
  what comes next (`plan.weekDoneBody`). A first cut swapped the island for the map as soon as
  the week was done; the operator wanted it only from the last checkpoint, with every day still
  playable.
  - The art is the operator's portal painting, in two shapes (`constants/roadmap.ts`,
    `ROADMAP_ART`). The phone painting (941×1672) is for phones and upright tablets. The 4:3 one
    (1448×1086) is for tablets on their side. `roadmapArtFor` picks the one nearer the screen's
    shape.
  - The portal and the road map are always whole on screen, in any orientation: inside the safe
    area, and with the portal under Home and the speaker wherever it lies beneath them.
    `roadmapLayout` tries the scale that fills the screen and steps down 1% at a time until both
    fit. The map's Back and Play again are measured, since their words change with the language. On a phone the road map is
    nearly the painting's full width, so the painting is narrower than a phone is tall. It stands
    on the foot of the screen with about 110 pt of sky above it.
  - Wherever the painting leaves the screen uncovered, it carries on as its own mirror image
    (`roadmapMirrors`, sides and corners), so every edge runs on pixel for pixel. Above the
    painting, the mirror fades into the painting's own top-edge sky (`ROADMAP_ART.*.sky`), because
    the portal's glow nearly touches the tablet painting's top and its reflection read as an
    hourglass. A blurred copy was tried first and left hard edges at the sides on a tablet held
    sideways.
  - The supplied paintings had the places written on their panels. These are painted out (see
    `compliance/ASSET-REGISTER.md` §5e), and the app writes them in each language
    (`roadmap.stops`) in the system serif, with the warm glow of the painted "Q2 2027" above. The
    quarters stay painted. A name may take two lines and shrinks before it would leave its panel.
  - Two-word country names keep a non-breaking space so a panel breaks between the countries:
    "Japan and / New Zealand", not "Japan and New / Zealand". Japanese has no space to break at,
    so it carries a line break after と.
  - A screen reader hears the scene and then each stop as "Q2 2027: Japan and New Zealand"
    (`roadmap.scene`, `roadmap.stop`).
  - The painting was seen on an iPhone 16 Pro in English, German and Japanese, and on an iPad Pro
    11 upright and on its side. The day-7 flow was seen on the iPhone in English and German:
    opening the map, Back, Play again into the reader and back to the island, and day 1 played
    again. The week-done card is seen with its new line.
- Seen in daylight and at night on an iPhone 17e, and on an iPad Pro 11, including Preview for a
  story (card, read, close, back on the island) and for a words day (game card, ✕, back on the
  island). Not yet seen: Android, Reduce Motion, a child older than four
  (word builder, number puzzles), a phone reading a previewed book through (the simulator could
  not be turned). By day the lit dashes are yellow on sand and green, and read less strongly
  than at night; the glowing trail was seen by day on both, not yet at night.

### The game sandbox (dev only)

A seed link (`…?e2e=1&sandbox=<laptop server url>&page=N`) mounts `components/sandbox/sandbox-layer.tsx`
over everything: it fetches a concept from the repository's **`game-sandbox` module**
(`game-sandbox/serve.js` at the repo root) and plays
it through the **real** `StoryBookReader` and engines, so a mock picture plus a short
`concept.json` becomes a playable page game with no rebuild — edit the JSON, tap Reload. The chip
row offers Reload (back to the page in view), Games (`game-picker.tsx`: every catalogue game by
subject from the server's `GET /games`, each marked by `game-shelf.ts` as playing here, having no
engine in the app yet (`isFamilyPlayable`), or not fitting the page's cards or tap spots; picking
one asks the server to try it on the page in view, and the reader remounts there with
`openChallengeOnStart`; Keep and Back to the written game follow while a game is being tried), a
Measure overlay (taps and drags come back as master fractions, the space hotspots and `stateAfter`
patches are written in, and are appended to the concept's `measurements.jsonl` with the page in
view), a band cycle (1-2 / 2-4 / 4+ via `setChildAge`), and a warnings badge
(`scripts/lib/learning-challenges.js` findings plus any family with no engine yet). The request
lives in a transient store field (`sandboxRequest`, never persisted) that only
`applyE2eState` sets, so a shipped build renders nothing here. The sandbox follows the page in view
through the reader's `onPageChange`; that and `openChallengeOnStart` are optional reader props no
other caller sets. The app carries only this thin
socket; the server, concept format, templates and authoring loop live outside the app, in the
root `game-sandbox/` module (see its README and AGENTS.md; moved there from ai-tools on
2026-12-06).

### Performance runs (test builds only)

A link with `?perf=<scenario>` makes the app drive itself round a scripted journey and record how the
device copes. `hooks/use-performance-run.ts` answers it only where `isE2eAllowed` does, so a store
build ignores it. The readings come from a local native module,
[`modules/device-performance`](modules/device-performance/README.md), which writes them to a file on
the device and never sends them. Scenarios are in `constants/performance-scenarios.ts`; a screen joins
in with `usePerfCommand` (the reader answers `reader-begin`, `reader-next` and `reader-close`), returning `false` when
it could not do the step, which the report then names. Run it with
[`tools/perf`](../tools/perf/README.md).

## Story Garden (feature-flagged)

The child-facing catalogue and the book-opening ritual, gated by `useStoryGarden`
in the Zustand store (default `false`). `components/stories/simple-story-screen.tsx`
is the single mount point that switches between the legacy catalogue and the garden.

```
Portrait Story Garden  →  tap a book  →  focused book (Read Together / Listen to <name>)
  →  cover expands  →  book begins opening  →  landscape requested  →  book settles open
  →  landscape reader  →  final page  →  book closes  →  Read Again / Put It Back
```

| Concern | Location |
|---------|----------|
| Shelf definitions (4 places ← 9 categories) | `constants/story-places.ts` |
| Every duration, easing and ratio | `constants/story-garden-motion.ts` |
| Opening state machine | `hooks/use-book-opening.ts` |
| Reduced motion | `hooks/use-reduced-motion.ts` |
| Auto-hiding reader controls | `hooks/use-auto-hide-controls.ts` |
| One-hotspot-at-a-time rhythm | `hooks/use-interaction-rhythm.ts` |
| Reader mount seam | `requestGardenOpen` in `contexts/story-transition-context.tsx` |
| Book-opening choreography | `contexts/story-transition-context.tsx`; timings in `constants/story-opening.ts`, tested in `__tests__/constants/story-opening.test.ts` |
| Orientation policy | Phones portrait-locked and turned for a story; tablets never locked. `needsGuidedTurn`, `applyDefaultOrientation` |
| Reading progress (Continue Reading, bookmark) | `storyProgress` in `store/app-store.ts` |

The garden never calls `startTransition` / `selectModeAndBegin`. It runs its own
ritual and then calls `requestGardenOpen(story, mode, voiceOver)`, which `_layout`
observes to mount the reader. The legacy transition path is untouched.

Parent-facing exits (Parent corner, Record a Voice) go through
`useParentsOnlyChallenge` before leaving the child experience.


## State Management

**Zustand** (`store/app-store.ts`) with `persist` middleware backed by AsyncStorage.

Persisted state: onboarding status, auth state, user profile, screen time settings, text size,
notification preferences, crash reporting consent, story progress, finished books, challenge
counts, earned badges.

The store is persisted at `version: 1`. `migrateAppState` moves a version-0 store forward by
counting as finished every book with `completedCount > 0`.

**Not persisted**: `isAppReady`, `hasHydrated`, `activityInProgress`, `screenTimeWarningUp`, loading states, navigation state.

The store hydrates on app launch. `hasHydrated` gates the UI to prevent rendering before
persisted state is loaded.

## Internationalization

14 languages supported: `en, pl, es, de, fr, it, pt, ja, ar, tr, nl, da, la, zh`.

- **App UI strings**: `locales/{lang}/index.ts` → loaded by i18next at startup
- **Story content**: `localizedTitle`, `localizedDescription`, per-page `localizedText` in story data
- **Fallback**: Always English (`en`) when a translation is missing
- **Language selection**: User picks in Settings → stored in AsyncStorage → `i18n.changeLanguage()`

Arabic (`ar`) is RTL but the app does not yet have full RTL layout support -text renders correctly
but layout remains LTR.

### The app in a browser

The app opens in a browser (`npm run web`), but it is not a product and CI does not build it: the app
pipeline builds the iPhone and Android bundles instead. Two things keep the page accessible:

- `expo-image` 57 drops `alt` from the picture itself on the web, though iOS and Android treat it as
  `accessibilityLabel`. A picture that can be on screen as the app opens takes `accessibilityLabel` instead, empty
  if it is decoration (`EarthHorizon`, `CloudRing`).
- The page had no title. `DocumentTitle` (`components/ui/document-title.web.tsx`) gives it one from the root layout; in
  the app it draws nothing.

### Pictures and skies that never hold up the screen

On iOS, `expo-image` shrinks an oversized picture to its frame on the main thread, each time it loads or
its frame changes, and `expo-linear-gradient` redraws in software on every resize. Pages stay mounted
behind the reader and all resize when a phone turns, so both used to freeze a book for up to a second.

- `constants/picture-sizing.ts`: spread `SCREEN_PICTURE` on a picture that fills most of the screen, whatever
  its `contentFit`, and the graphics chip scales it. It keeps the full picture in memory, so leave it off
  small tiles. Do not use `enforceEarlyResizing` for those: it can leave the small copy in memory under the
  full picture's address, and the reader would then show it full screen.
- `components/ui/sky-gradient.tsx`: `SkyGradient` for any opaque, full-screen, top-to-bottom sky.
  `LinearGradient` is still right for small, angled or see-through washes.
- `contexts/page-window-context.tsx`: on a phone, only a book turns the screen. From the moment a book opens
  until it has closed and the phone is upright, the pages behind it keep their upright size and safe areas,
  so they are not laid out twice per book. If the phone never turns back, they let go after
  `ORIENTATION_SETTLE_TIMEOUT_MS`. iPads and tablets always follow the turn. A page that stays mounted
  behind a book reads `usePageWindow()`, not `useWindowDimensions()`; so does `useAccessibility()`.
- The same provider stops drawing the pages while the book covers them, on every device, and while a book
  is moving on a phone that has turned. iPadOS searches everything drawn for something to focus at each
  page turn, which cost a turn about 75 ms.
- The library takes `bookOpen` and holds the reading place (`hooks/use-held-while.ts`) until the book starts
  to close, so a page turn does not change the featured card behind it.
- **A page that is not showing does not move.** `usePageShowing()` (`contexts/page-showing-context.tsx`) is
  true only for the page on screen, stays true until that page has slid right away, and is false behind an
  open book. `useAmbientLoop` and `useSettledAfterTransition` ask it already; any other endless animation on a
  page must ask it itself. A loop also gated on the screen's own `isActive` (home's skies, the island's clocks)
  still stops as the slide begins, as it always has. A screen kept mounted beside a page, as Terms and Privacy are
  beside the settings, needs its own `PageShowing.Provider`: their star fields once twinkled from launch
  onwards, on every screen.
- Do not animate an `expo-image` itself: it loads and shrinks its picture again on every update. Put it, still,
  inside an `Animated.View` (`components/home/sky-face.tsx`).
- `modules/quiet-focus`: on an iPad the keyboard focus search is offered nothing until Tab or an arrow key is
  pressed. It is native only and adds nothing to the React tree, because a wrapper there would be a layer of
  its own and break the shared stack described under the owl's tours.

## Key Design Decisions


### 1. Bundled + CMS hybrid model
Core stories ship with the app binary for instant offline access. New stories are added via CMS
without requiring an app update. This gives the best of both worlds: guaranteed content on first
launch + live content updates.

### 2. Signed URLs instead of direct GCS access

The asset paths that arrive with them are not trusted either (2026-10-29). `CacheManager.safeAssetPath`
accepts a path only if it stays inside the asset cache: plain segments of letters, digits, `.`, `_`
and `-` (so no `..`, `.`, empty segment, backslash or control character), no URL, at most ten
segments and 512 characters. Anything else is refused rather than normalised: a download throws,
a lookup finds nothing, a removal removes nothing. `AssetDownloadUtils.getBatchSignedUrls` keeps
only the signed URLs whose `path` this device asked for, so the gateway cannot choose where a file
lands. `__tests__/services/cache-manager.test.ts` holds the table of refused and accepted paths.
Clients never access GCS directly. The gateway generates 1-hour signed URLs. This allows:
- Fine-grained access control (authenticated users only)
- Path validation (prevent directory traversal)
- Usage tracking and rate limiting
- No GCS credentials on the client

### 3. Delta-sync with checksums
The app sends its story checksums to the server. The server returns only stories with different
checksums. This minimizes data transfer -a typical sync with no changes is 2 API calls and
zero downloads.

### 4. Music assets are always local
Instrument images, note audio samples, and success songs are bundled with the app via `require()`.
This ensures zero-latency playback (critical for a musical instrument feel) and full offline support.
CMS only stores string IDs that reference local assets. See `MUSIC_FEATURE.md` for details.

### 5. Expo Managed Workflow
The app uses Expo's managed workflow (no bare native code modifications). Native builds are done
via EAS Build. This simplifies CI/CD and allows OTA updates via `expo-updates`.

### 6. Screen time enforcement
Parents can set daily screen time limits. The `ScreenTimeProvider` context tracks active usage
and, when a limit is near or reached, mounts `ScreenTimeOwlAlert` over the app: an owl perches
bottom-left and delivers the message in a run of four small speech bubbles (the warning, then one
real-world tip each) rather than a full-screen panel. Time tracking pauses when the app is
backgrounded.

The service says each of the two warnings, five minutes left and limit reached, at most once a day
(`lastWarningDates` in `services/screen-time-service.ts`), so the second still comes after the
first. That memory lasts as long as the app is running: a relaunch on the same day, or a
reset of the usage, can bring one again. The two reset buttons on the account page show only in
developer mode. A reset during an open session starts its time again from zero and leaves the
30-second check running, because that check both raises the warnings and saves the time as it goes.

The owl never speaks during a story, a song or a game. `useActivityInProgress`
(`hooks/use-activity-in-progress.ts`), called once in `app/_layout.tsx`, keeps the store's
`activityInProgress` true while the reader is open, a book is opening or closing, or the page is
`practise`, `freeplay` or `game`. The provider hides the alert while it is true and shows the latest
warning when it turns false, unless the day it was given has passed; a story card at rest does not
hold it. The provider used to go by
`currentScreen`, which the reader and the island's music never set and leaving a song never cleared,
so an alert could land on a story or never come at all. The notification, where a family has turned
them on, still goes out at once.

The monitor follows the child's current age (`updateChildAge`), because a session can open before the
saved age has loaded, and a parent can change it while the app is open.
The provider keeps the store's `screenTimeWarningUp` true while a warning is held or showing. The
app store's rating request, 1.5 seconds after a book closes, is left for another book while it is.

In the parents' dashboard, the trend chart colours each day against that limit
(`constants/usage-trend-bars.ts`): a day that went past it is amber -- the same `#F59E0B` the rest
of the parents' area warns in -- and a day inside it stays teal. Bar heights alone only say how the
days compare with each other, so a fortnight of long days read exactly like a fortnight of short
ones. Amber rather than red on purpose: red belongs to the limit being spent now, which is the
home ring's job.

The owl (`components/screen-time/owl-sprite.tsx`) is a layered puppet, not a frame sequence. Five
cut-outs in `assets/images/screen-time/owl/` (body, head, closed eyes, open beak, raised wing) are
stacked on one canvas and driven by Reanimated shared values: the body breathes from the feet, the
head tilts and peeks about the neck, an eyelid window slides down over the closed-eye art, the beak
opens in syllables while a bubble is new, and the wing rises from behind the body for the greeting.
Geometry, timings and the pure motion curves live in `constants/owl-companion.ts`; the idle habits
(blink, glance, ruffle) are scheduled by `hooks/use-owl-rhythm.ts` and fall silent under reduced
motion. The alert waits for the owl's `arrive` phase to end before it shows the first bubble, and
on dismissal plays `delight` or `leave` before calling back to the provider.

The same owl is the app's tutorial. `components/owl-guide/owl-guide.tsx` mounts on each screen
that has something to explain (`<OwlGuide id="…" targets={refs} />`): it dims the screen, cuts a
spotlight around the step's target (measured from the refs the screen hands it), and puts the
step's copy in the speech bubble with a pointer aimed at the highlight. The owl always stands
on its rock in the bottom-left corner (`components/screen-time/owl-perch.tsx`: a painted ledge,
the night clouds, and the owl, sliding in from the left edge and out again), raising its wing
toward the highlight. The bubble rests above the owl, or beside it in landscape; when a
highlight sits where the bubble or the perch would cover it, `placeGuideBubble` in
`constants/owl-guide.ts` lifts the bubble into a callout above or below the highlight instead. The step tables, placement planner and spotlight geometry live in
`constants/owl-guide.ts` (reusing the existing `tutorial.*` strings in all fourteen locales);
which guides have been seen is persisted by `contexts/owl-guide-context.tsx` under the old
`@tutorial_state` key, migrating the previous shape on load. A guide that has been seen can be
replayed from a screen's own menu with `replay`, which does not mark it again.

The bar is glass, like the round header buttons (proof of concept, operator request
2026-09-22): a `BlurView` and a top-lit sheen over a light blue tint in place of the solid
`SURFACE_NAV`. The Screensafe ring in it draws at full strength (`arcOpacity`) in the same
colour as the glyphs beside it, white when it is the place chosen; at the home scene's own
0.55 on top of the glyphs' dimmer white it read as switched off.

The bottom bar is explained once, on the home page, where it is first seen: `main_menu_tour`
walks the Learning Journey card, then the three stat orbs left to right (streak, Continue / Read to
bookmark, achievements), then the bar left to right (Learn, Progress, Screensafe, Search, Profile),
then the language flag and the sound -- twelve steps, one dot each (operator decisions 2026-09-18,
2026-10-04). The library's `catalogue_tour` stays on the shelf: the theme capsule, Filter, the
featured book (which opens its card) and the shelves. The story card's `book_mode_tour` starts on
the page strip (its step still titled "Start from a page", from the tour's own words) and then the three ways to read, named with their buttons'
words. `island_tour` (2026-10-04) welcomes the family to the island, then rings today's checkpoint,
the plan card (Start activity / Preview) and the Home pill; it waits for the arrival to settle.
The old carousel menu's steps (Stories, Instruments, Grown-ups) and its `story_modes_tour` were
removed with their copy.

**Tour revisions.** A tour that changes enough to be seen again carries a higher number in
`GUIDE_REVISIONS` (`constants/owl-guide.ts`; `main_menu_tour`, `catalogue_tour` and
`book_mode_tour` are on 2). `@tutorial_state` keeps `seenRevisions` beside `completedGuides`; a
tour counts as done only when its finished revision is current, so a family who finished an older
one sees the new one once, and tours that did not change stay done. A record from before revisions
counts every finished tour as its first. The E2E link's `tutorials=done` writes the current
revisions too. On a scrolling page the tour still moves the page to bring a subject out from under
the bubble; flying the owl up instead was built and removed the same day (operator: "that made no
sense"). Subjects on one row (`GuideStep.row`: the three stat orbs) share one view of the page:
every bubble on the row is laid out out of sight (opacity 0, untouchable, hidden from the screen
reader) and the page moves once, far enough for the tallest -- it used to move again for the
Continue step's taller bubble (operator: "it scrolls up even when going through the same row of
orbs"). The Continue step's bubble shows the orb in both its states side by side
(`ContinueOrbLegend`: "Read to bookmark", then the family's own cover, or a sample, under
"Continue"). A pinned subject -- the bar's buttons, the flag and the sound on the home, Home and
Settings on Profile -- has the page put back where the child left it before it is ringed
(`GuideScroller.away`, how far the tour has moved the page; the ring waits for the page to settle).
Pinned steps always end a tour, so the page comes down once, as the tour reaches the bar (Learn),
and holds still from there. Moved for the orbs, the page's own head had sat under the flag
(operator: "scroll the main menu down during the tutorials before we highlight the buttons at the
top"); first built for top-half furniture only, then "the scroll should happen when the navigation
bar comes into view of the tutorial ie learn".

**The tutorial review (2026-10-04).** Every tour was reviewed in code and walked on the simulator;
the operator chose to fix the broken behaviour and the ring shapes, and to remove the tours no one
could reach (the copy corrections and the reader's tips were left for later):

- *A tour lets go when its screen goes away.* `OwlGuide` dismisses (not seen) when it unmounts while
  its tour holds the one slot -- a book card closed, or Android's back, part-way through used to
  leave `activeGuide` set, and every other tour and the screen-time owl waited behind it for good.
- *The library's shared refs survive a section switch.* `SectionCrossfade` keeps the section it is
  leaving on screen for 200 ms; both layers carry the page's `ScrollView` and its Home button, and
  React cleared those refs when the old layer went. `useHeldRef` (`hooks/use-held-ref.ts`, a React
  19 ref with a cleanup) only lets go of its own element, so Profile's "Back home" is ringed and the
  page still scrolls for the catalogue, search and profile tours.
- *Steps only for subjects that are there.* `searchTourTargets` hands in the recent searches only
  once there are some, and the island hands in today's checkpoint only while today's step is open.
  The Progress tour waits while a badge's sheet is up (the trophy orb opens one).
- *Rings the shape of their subject.* `capsule` is a ring whose corners are half its height, for
  the theme bar, the Home and Grown-ups pills, the island's Home pill and the card's three ways to
  read. The shelves step rings the first shelf (`tour-first-shelf`) rather than the whole column,
  which ran past both ends of the screen and lit nothing.
- *The island's plan card rises clear of the bubble* for its step (`useGuideLift`, as the book card
  does); the Home pill is pinned, so the card settles back before it is ringed.
- *Removed 2026-10-16:* `emotion_cards_tips`, with the emotion cards game.
- *Removed:* `screen_time_tips`, `feelings_tips`, `spelling_tips`, `numbers_tips` and
  `freeplay_tips` (their screens are no longer opened), their mounts, their copy in every language,
  and the tutorial words nothing read (`tutorial.gestures`, the old welcome and library titles,
  `buttons.skipAll` and the other unused buttons). Stored `@tutorial_state` ids for them are dropped
  on load.

Bar steps carry `revealsBar`, which makes the owl step back
to `PERCH_STEP_BACK` for the whole step -- it stands on the bar's left end, and without the flag
it only stepped back when the lit button happened to be under it. A step whose target key is
handed to a tour is kept even if nothing on screen carries that ref: the home page used to list
a `learning_button` it never rendered, and the tour showed a Learning bubble pointing at nothing.
Every owl bubble -- the tours and the screen-time owl alike -- offers the word Skip
(`tutorial.buttons.skip`, in every language) where it used to have a cross: `OwlSpeechBubble`'s
`closeAsWord` (operator decision 2026-09-19). The title is padded by the
word's measured width, so a long translation ("Überspringen", "Praeterire") never runs under it.

A guide on an app page does not draw inside its page: pages sit under the shared journey bar
(`JourneyBarOutlet`, zIndex 1500), which would cover the owl and the spotlight on its own
buttons. `useGuideOnTop` (`components/owl-guide/owl-guide-layer.tsx`) hands the guide to
`OwlGuideLayer`, mounted just above the bar in `app/_layout.tsx`; without a layer (screen
tests, the story reader) it draws in place. Pages are mounted before they are shown, so each
is wrapped by `guidePages` and a guide on a page that is not on screen draws nothing -- in the
layer it would otherwise cover whatever page is showing. The screen-time owl alert sits at
zIndex 3000 for the same reason: Fabric flattens the wrappers between, so it competes with the
bar and the story reader directly. So does the story overlay in
`contexts/story-transition-context.tsx` (the book lifting off the shelf and the story sheet):
it is drawn at `STORY_OVERLAY_LAYER_Z` (`constants/story-overlay-layer.ts`), above the bar and
the guide layer and below the paywall (2500) and the grown-ups check (3000). At its old 1000
the bar painted over the sheet and hid its Record button. The bar stays mounted beneath the
sheet, as it always has; it is covered, not removed. Anything new drawn from a root provider
competes in this same stack -- give it a named layer and a test against
`JOURNEY_BAR_LAYER_Z`.

The bar lights the section it is on and nothing elsewhere: the main menu passes
`selected={null}`, the highlight fades out, and it comes back up on the section chosen rather
than sliding in from the last one. "Learn" on the main menu opens the library's home section.

## Testing

```bash
cd grow-with-freya

npm run test          # Run all tests
npm run test:ci       # Run with coverage + CI reporters
npm run lint          # ESLint
npx tsc --noEmit      # Type checking
```

Test files live in `__tests__/` mirroring the source structure. Jest is configured with
extensive mocks for React Native modules (`__mocks__/`).

## Related Documentation

| Document | Scope |
|----------|-------|
| `MUSIC_FEATURE.md` | Music challenge architecture, instruments, state machine, CMS config |
| `SONGS_README.md` | Song library, categories, instrument compatibility, AI guidelines |
| `scripts/README.md` | CMS pipeline, upload scripts, Firestore schema |
| `.github/workflows/README.md` | All CI/CD pipelines |
| `gateway-service/README.md` | Backend API reference |
| `func-tests/README.md` | Functional test suite |
## Production storybook presentation

Every book places its narration along the bottom edge, centred between the page-turn arrows
(`components/stories/narration-layout.ts`), in both orientations (operator, 2026-11-11: the
older books' right-hand panel is gone, so every book reads the same way). The box hugs its
verse, four lines at most and never more than a third of the screen. The back and next arrows
sit level with the middle of that box: their row (`story-nav-panel`) takes the box's bottom edge and
its measured height, so they follow it in every mode and orientation (operator, 2026-11-11). Language
comparison remains scrollable, including at larger accessibility text sizes.

**Sound words.** Story text marks a sound word, the sound itself (an exclamation such as
"Plonk!", or what something goes or went), by wrapping it in single asterisks:
`*Whoosh!* went the wind`. The reader never prints the marks. `storyWords` in
`components/stories/sound-words.ts` splits each line into the reader's tappable words and picks
out the marked pieces, and `renderTextWithHighlight` draws them the way a picture book does: the
heavy rounded face at `SOUND_WORD_SCALE` (1.2×) the story size, in a warm ink
(`SOUND_WORD_COLOR`, 6:1 contrast on the white text box), on the same line height, still tappable
and highlighted like any other word. Punctuation left outside the marks keeps the story style. A
lone asterisk, two together, or a pair with a space just inside it is printed as written. Sound
words used as ordinary nouns or verbs ("gave a squeak", "tapped") are not marked.

**Two lines at a time (2026-11-11).** In Read and Narrate modes the story text box is two lines tall
with no scrolling (`components/stories/text-pages.ts`). The page's text is split into its own lines,
wrapped lines are found by a hidden, full-width measuring copy (`text-measure.tsx`), and the rows go
two to a part; a line of sound words (`*Splosh!* *Splash!*`) pairs like any other line, at its usual
`SOUND_WORD_SCALE` (operator, 2026-11-11: no part of its own). Next fades the shown lines out (`FADE_OUT_MS`, 300 ms) and the next part
in (`FADE_IN_MS`, 400 ms; slowed on 2026-11-11 so the change is seen), and only turns the page from the last part; Back steps back through the parts first. In Narrate
mode the parts follow the voice forward, each taking its share of the page by letter count, and never
pull the reader back. A ring round the Next button (`page-progress-ring.tsx`) starts empty and only moves
when Next is pressed: a step per part, and the press that leaves the last part (turning the page, or
opening its game) completes it. A page whose words fit in one part has no ring, and its first press turns the page (or opens its game) at once (operator, 2026-11-11: the ring spinning in and out before the turn read as a glitch). That leaving press turns
the page (or opens the game) at once, and the ring resets alongside (operator, 2026-11-11, replacing
the earlier ring-first wait): it closes over at most `RING_CLOSE_MS` and collapses clockwise over
`RING_COLLAPSE_MS` with no hold (its tail runs round after its head and vanishes at the top), the two
together inside the old words' fade-out (`FADE_OUT_MS`). A new page of two or more parts starts the ring
empty. A turn not made by Next (a page pick) closes and collapses the ring the same way as the new page
arrives. Back undoes a completed ring, and turning back never collapses it. Under Reduce Motion the ring is gone at once. A page turn (Next or Back, one `crossFadeTo`) holds the old page's words in the
box (`textHold`) while they fade out (`PAGE_TEXT_FADE_MS`, the same as `FADE_OUT_MS`), then swaps in the new
page's words and fades them in over `FADE_IN_MS`, so the next page's text never shows early; the picture's
cross-fade starts in the same frame as the words' fade-out and lasts `PAGE_IMAGE_FADE_MS` (out plus in,
700 ms), so the new picture and the new words settle together (operator, 2026-11-11); the page number and the Next button follow the
words, not the page index. The new page's lines are measured during that fade, so they arrive
already split. The green finish tick shows only on the book's final lines (`onFinalLines`); before
that, the last page's Next is the usual arrow. Record mode and compare-language keep
the whole text, scrollable, with no ring. Reduce Motion swaps parts without fading.

**The reader's coins (2026-11-11).** Every book page's buttons are the operator's painted coins
(`components/child-ui/reader-coin.tsx`, art in `assets/images/reader-coins/`, cut by
`scripts/prepare-reader-coins.py` and registered in `compliance/ASSET-REGISTER.md` §5f): exit, menu,
sound (`MusicControl variant="coin"`), back and next, with the tick coin on the book's final lines.
Each coin's picture is `COIN_CANVAS` (1.25) times the button so the disc fills the button and its
painted shadow spills round it; the Pressable keeps the old 50-point size. A coin that cannot be
pressed (back on the first lines, next in record mode before a recording, exit while closing) is
dimmed to `COIN_DIM_OPACITY`; muted sound is dimmed with a brown slash drawn over it. The page
number sits in `PagePill` (`components/stories/page-pill.tsx`): a cream-and-gold pill drawn in code
with an SVG open book and the app's own `page / length`, read aloud as `reader.page`. The music
screens keep the `story` look of `MusicControl`. The corner coins sit `readerEdge(inset)` in from the
screen's side (`narration-layout.ts`: 45% of the safe-area inset, never under 20 points), so on a
phone on its side they use the room beside the camera rather than the whole inset plus 20; the
learning-challenge chrome, the menu and the tips panel use the same edge, and the cloud keeps its own
width (`narrationLayout`). The cloud is `NARRATION_WIDTH_SHARE` (85%) of the room between the arrows, centred (operator, 2026-11-11: narrowed by 15%). Closing the book (the exit coin or the final tick) first closes the menu and
tips, slides the top coins, page pill, Play pill and narrate controls up and the cloud and bottom coins down over `CHROME_EXIT_MS`
(320 ms), and only then starts the book-closing animation; under Reduce Motion it closes at once.

**Page Preview (2026-11-11).** The menu's Page Preview sheet (`pages-preview-modal.tsx`) wears the
menu panel's colours: a cream face (`PREVIEW_FACE`) inside a 4-point gold rim (`PREVIEW_RIM`), its
title and page numbers in `MENU_INK`, the current page framed and labelled in the rim's gold. It has
no close button; a tap outside it closes it (that backdrop is announced as `common.close`).

**The cloud behind the words (2026-11-11).** The story text box is one of the operator's clouds
(`components/stories/story-cloud.tsx`, art in `assets/images/story-cloud/`, cut by
`scripts/prepare-story-cloud.py`, registered in `compliance/ASSET-REGISTER.md` §5g) in place of the
white rounded box, at the box's own width and height: the cloud with smiling faces for every book,
and the cloud with a flute and a trumpet for a music book (tagged `music`, or with a
`music_challenge` page). `cloudFrame(width, height, theme)` scales the art so the cloud's body fills
the box's height, keeps the two ends and the sun (the crown) at their drawn shape, and widens only the
two plain strips between them to fill the width; the sun rises above the box. A box too narrow for the
ends and the sun shrinks the whole cloud instead and centres it. `cloudInset` pads the words in from
both sides past the end pictures, worked out from the box's tallest height in that mode, so the
measurer, the two-line parts and the cloud agree. The compare-language box keeps its blue panel.

**The reading ring on the next coin.** `PageProgressRing` is drawn the coin's own size with a stroke
of `COIN_RIM` (6%) of it, so it lies exactly on the coin's painted gold rim; it has no grey track (the
rim is the track) and fills in the arrows' purple (`RING_FILL`).

**Play, on music pages (2026-11-11).** "Begin Playing" became the operator's Play pill
(`components/stories/play-pill.tsx`, art in `assets/images/play-pill/`, §5h): a purple play triangle
and `reader.play`, at the coins' 50-point height and the picture's own shape. It keeps the same
testIDs and press (`handleBeginMusicChallenge`) in both places, top centre and under the narration
controls. Appearing, it glides down over `PLAY_SLIDE_MS` from just above its place (its height plus
the top margin) while fading in, and leaving it glides back up; under Reduce Motion it just appears.
Ready to Play on the music sheet shows its words with no note drawn in front of them.

**The reader's menu (2026-11-11).** The menu coin opens `ReaderMenu`
(`components/stories/reader-menu.tsx`, art in `assets/images/reader-menu/`, cut by
`scripts/prepare-reader-menu.py`, §5i): a panel composed from the operator's leaf and mushroom
corners, the rest of its rim swept from their own band, in three slices (top with the pointer and
leaves, a straight middle stretched to the rows, bottom with the mushrooms), so it is
as tall as its rows and takes rows added or taken away without change. Each row is the operator's
icon tile, its words (shrinking to fit one line) and the gold arrow; the rows are built per mode
(Auto-Play in Narrate, Change Instrument on music pages, the tips row's words by mode). The panel is
`MENU_WIDTH` (276) times the button scale. The painted pointer is a short horn out of the panel's top-right
corner, pointing up and right at 45° (`MENU_PANEL.tipX`/`tipY` 918/31 of 920; operator, 2026-11-11:
a pointer along the top sat under the sound coin once the panel moved off the camera island).
`menuPlacement` puts its tip `TIP_GAP` below and left of the menu coin so the 45° line runs through the
coin's middle, and never lets the panel's right edge past the screen edge or the right safe-area
inset, so on a phone on its side the panel stops short of the island.
Past the room below the coin the rows scroll inside it. The Font / Button Size submenu sits in the
same panel (`ReaderMenuPanel`). Both are built with the book and kept mounted, measured and with
their pictures decoded; opening or closing fades the whole panel as one (`MENU_FADE_MS`, at once
under Reduce Motion), and while closed it takes no touches and is hidden from the screen reader.

**Audio settings (operator, 2026-11-12).** Every long press on a sound button opens the same
painted panel, `AudioSettings` (`components/ui/audio-settings-panel.tsx`, art in
`assets/images/reader-audio/`, put together by `scripts/prepare-audio-panel.py`, §5k of the asset
register). That covers the reader's sound coin, the home's sound button and the shared `MusicControl` on every other page.
It reads the app's own volumes, text size and Reduce Motion. In the reader it opens in place (`presentation="overlay"`, since the reader is one full-screen
tree); everywhere else it opens in a full-screen `Modal` that fades in and is closed by Android back.
The old blue `AudioControlModal` is gone (operator: "replace the old version and clean up old code").
The panel itself, `AudioSettingsPanel`, is the operator's empty frame with the three cards of their first
panel set into it exactly on its centre line, evenly spaced, in `AUDIO_PANEL` units taken from the
composed picture. The title sits under the crest, which is a little right of the frame's centre, and
there is no close coin (operator); Done (narrower, centred) and a tap outside close it. It shares the
language panel's dimmed layer and fade (`usePanelPresence`, `PanelFrame`), heading and Done (`PanelTitle`,
`PanelDone`). Done sinks into its lip and shrinks a touch while held, in both panels. Each card holds the
operator's icon in the frame's round slot, the name and level in the panel's ink, and a `PaintedSlider`
(`components/ui/painted-slider.tsx`): a thick purple track with a gold knob, dragged or tapped, and
adjustable a tenth at a time with VoiceOver. Tapping the round button mutes its channel; tapping again
brings back the last level it was heard at (full if it was never heard this time), and a muted button
is dimmed with a stroke across it.

**The reader's language panels (2026-11-12).** Compare Languages and Change Language both open
`LanguagePanel` (`components/stories/language-panel.tsx`, art in `assets/images/reader-languages/`,
sliced by `scripts/prepare-language-panel.py`, §5j), drawn to the operator's mock-up: a cream panel in
a gold rim with a leaf sprig, an orange crest and mushrooms, over the dimmed page. The frame is the
operator's own picture of the empty panel, with its own soft edge, in three slices (top, a middle
stretched to the list, bottom); the script maps it onto the layout's 1248 units by its width, so a
new frame picture needs only `PANEL` there to match `LANGUAGE_PANEL`. Everything on it is drawn by
the app from `LANGUAGE_PANEL`, in the mock-up's own units times one scale: the heading, the close coin, the
languages three to a line (flag emoji, own name, a tick when chosen) and Done. Compare Languages
adds its ON/OFF switch and a hint; the language being read is gold (`reading`), the one beside it
teal (`comparing`), and the rules for a press are unchanged and stay in the reader. Change
Language passes no switch and no hint (the heading then sits `title.alone` lower) and ticks the
app's language gold; a press stores it and closes.
`languagePanelLayout` sizes it: as wide as the safe area allows up to `maxScale` (times the text
size, to 1.3), all the lines showing where they fit (tablets). Where the height is what limits
it (a phone on its side), it is made smaller to fit until a language would be under
`smallestPill` (40) points tall, and past that it shows three whole lines and `peek` of the
fourth, the list scrolling under a soft edge at its head and foot (the fades are strips of the
panel's own paper, so they match it across its shading). Where the width limits it (a narrow
window, such as a tablet sharing its screen) the whole panel simply shrinks with every line
showing, so in a window a third of a tablet wide the languages are about 21 points tall: the
frame is one picture and is not relaid for narrow windows. The words are drawn at the mock-up's
sizes times `text`, which makes up whatever the app's text size asks that the panel itself could
not grow by (all of it on a phone); the phone's own text setting is not applied
(`allowFontScaling={false}`), because the boxes are fixed. It fades and grows in
(`LANGUAGE_PANEL_MOTION`), stays mounted while it fades out and unmounts when the fade ends, and
does both at once under Reduce Motion. It is an overlay view, not a native `Modal`; while open it
is the screen reader's modal view, and the Android back button puts it away first.

Reveal elements (`type: reveal`), including cropped patches and legacy full-canvas
overlays, use fixed scene geometry. Their opacity animates, but their geometry does not scale;
this keeps delivered before/after patches aligned to the background throughout the
transition. Other interaction types retain their existing animation. Reader prop
keys include story and page identity so identical prop IDs on successive pages reset.

This change needs the generator's protected, lossless WebP overlays. It does not make
unprotected generated after-scenes safe or certify artwork quality. No API or CMS
metadata contract changes are needed.
