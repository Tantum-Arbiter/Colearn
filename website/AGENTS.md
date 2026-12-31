# Agent Operating Rules — `website` (Marketing / Legal Site)

> Read this **after** the root `../AGENTS.md`.
> This is the **Next.js 16** marketing + legal site at `earlyroots.co.uk`.
> Separate from the mobile app — different stack, different locales, different release cadence.

---

## 1. Communication

Communication & code-display rules: see root `../AGENTS.md` → **Communication & Code Display**.

---

## 2. What Lives Here

| Layer | Location |
|---|---|
| App Router pages | `src/app/<route>/page.tsx` |
| Layout | `src/app/layout.tsx` |
| Static assets | `public/`. App paintings live in `public/art/`, captured app screens in `public/screens/` |
| Utils | `src/utils/` |
| i18n messages | `messages/{locale}.json` |
| Styling | Tailwind (`tailwind.config.ts`), `src/app/globals.css` |
| Config | `next.config.js`, `postcss.config.js` |

---

## 3. Key Differences vs Mobile App

- **8 locales here** (`de, en, es, fr, it, nl, pl, pt`) vs **14 in the mobile app**. Do not assume parity — adding a locale to mobile does **not** automatically add it here, and vice versa.
- Translations come from **`src/i18n/LanguageContext.tsx`** (`useLanguage()`), switched in the browser, **not** `react-i18next`. `next-intl` is installed but not wired in; per-language URLs are a later phase.
- **React 18** (not 19 like the mobile app).
- **No subscription / auth flows here** — sign-in, payments, RevenueCat all live in the mobile app.
- This site is the **canonical home for privacy policy, terms, and contact endpoints** — `contact@earlyroots.co.uk` (root AGENTS.md).

---

## 4. Test-Driven Development

**Playwright** covers this site end to end: `website/e2e/`, run with `npm run test:e2e`, and on every
pull request via `.github/workflows/website-e2e.yml`. `pages.spec.ts` checks that every page answers,
names itself, carries a description, fits a phone, and that the footer still leads to the pages the
stores require. `home.spec.ts` holds the home page to its promises: every link leads somewhere, the
store badges lead to a real listing or say the app is coming soon, nothing requested is missing, the copy matches what
the app charges and gives, and motion rests when it is off screen or turned down. With no Playwright
browser installed, `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` runs them on the installed Chrome. See [`../QA-AUTOMATION.md`](../QA-AUTOMATION.md).

There is **no unit test setup yet** (Vitest + React Testing Library remains the lightest fit).
Treat that as a gap, not as permission to skip testing.

When adding meaningful logic (anything beyond static page content):
1. **Propose adding a test setup first** — Vitest + React Testing Library is the lightest Next.js fit. Get approval before adding deps.
2. Until then, validation = `npm run build` (catches TS + Next.js build errors) and visual review via `npm run dev`.
3. For pure presentational pages, build + visual review is sufficient.

---

## 5. Editing Rules

- **TypeScript strict** — no `any`.
- **App Router only** — no `pages/` directory routes; use `src/app/`.
- **Server Components by default**; add `"use client"` only when you need state, effects, or browser APIs.
- **No client-side data fetching for SEO content** — fetch in Server Components or use static rendering.
- **No comments in code.** Use meaningful names.
- Tailwind classes via `className` — no inline `style` props unless dynamic. Keep class lists readable: break long ones across lines with `clsx`/`cn` helpers if a helper already exists.
- All user-facing strings go through `useLanguage()` — never hardcode English in JSX (book titles and store names are proper names and stay as they are). Add to **all 8** `messages/*.json` files; fall back to English in code but keep parity in JSON.
- Images: use `next/image` for everything in `public/`. Provide explicit `width` and `height` or `fill` with a sized parent.
- **Brand name** in user-facing text is always **"Early Roots"** (root AGENTS.md).

---

## 6. Privacy / Legal Page Rules

Privacy policy, terms, and account-deletion pages are **legally meaningful**:
- **Never edit copy on these pages without confirming with the user first.**
- Changes here may need to be mirrored in the mobile app's `legal/` directory and in store listings.
- Don't translate legal text with the translation script — legal copy needs human review per locale.

---

## 7. Evidence-Based Analysis

```
File: website/src/<relative path>
Lines X-Y:
    <exact snippet>
```
Unverified claims must be marked: **"⚠️ UNVERIFIED — Unable to confirm this claim in codebase"**.

---

## 8. Refactoring

- **Always ask** before deleting a page route — search engines may have it indexed.
- When renaming a route, add a redirect in `next.config.js` rather than letting the old URL 404.

---

## 9. Commits

Commit rules: see root `../AGENTS.md` → **Commits**.

---

## 10. Commands

```bash
# Install
npm install

# Dev server
npm run dev                # http://localhost:3000

# Production build (use this as the type-check gate)
npm run build

# Start built site
npm run start
```

---

## 11. Out of Scope

- **Do not add mobile-app features here** (auth, paywall, etc.) — this is a marketing site.
- **Do not add analytics / advertising SDKs** without approval (root AGENTS.md: no behavioural tracking).
- **Do not add Sentry to this site** without a separate consent + privacy review.

---

## 12. Art Direction (Home Page)

The home page is a one-for-one build of the operator's design mock of 2026-11-26 (1122 × 1402): a
child's storybook night, alive and playful. On a wide screen the whole page keeps the mock's
proportions at any width; below 1024px it stacks.

- **The design unit.** `--u` (in `globals.css`) is one mock pixel: `100vw / 1122` from 1024px up, so
  `lg:left-[calc(220*var(--u))]` means "220px in the mock". Every wide-screen size and position on the
  home page, the header and the footer is written in `--u`; phone sizes use ordinary Tailwind classes.
  Change a wide-screen measurement by reading it off the mock, not by eye.
- **Section heights are the mock's** (hero 310, stories 232, music 200, island 152, grown-ups 136,
  questions 113, footer 140, in `--u`), which is what lets each painted background sit
  exactly under its content. The sections added since the mock follow the same unit: learn 322, tour 350,
  screen time 572. Stories is taller than the mock so its tablet can show the reader whole.
- **Backgrounds** in `public/art/mock/` and `public/art/educators/` are the mocks' own paintings, 3840px
  wide. In the night bands the sky is re-rendered from a fitted gradient and only the painted art (tree,
  bushes, moon, hills) is kept from the mock. The night bands (`hero`, `music`, `footer`, and the
  educators `hero`) are **whole rectangles with no transparency**: a painting never draws its own edge.
  The light bands are keyed so that everything close to their paper colour is fully transparent. The art
  itself is still enlarged from the mock, so it is soft up close; replace it with full-size art when the
  operator has it, keeping the same proportions.
- **Every divider separates two different colours, and only three light colours exist.** Light sections
  are `poster.cream` (`#FDF6ED`), except Learn (`poster.mint`, `#E8F4EC`) and the app tour
  (`poster.lilac`, `#EEE9FA`), so no two neighbouring sections share a colour. Each light band gets a
  cream wave on top (`Wave`, which carries `data-divider`), and the band below draws its own top wave in
  the light colour above it. Never invent another off-white: a two-level difference reads as a mistake,
  not a divider. The promise band on the educators page is the one lavender
  band there.
- **Every join is one drawn wave.** `src/utils/wave.ts` makes each curve from a named shape (a cosine
  with a small ripple, drawn as 24 smooth pieces), and `Wave` fills one side of it in the neighbouring
  band's colour: 16 units tall on wide screens, 48px on phones. No join is a straight line, a painted
  edge, or two layers showing through each other. Over a painting, pick the shape and `span` so the wave
  never sits below the mock's old edge where there is detail (foliage, hills, animals): beyond that edge
  the painting was filled by mirroring and is only fit to show as plain sky. `twin` (crests at both
  ends) covers the hero's corner bushes, `lean` the educators animals. Nothing
  with words in it may sit inside a wave.
- **Each section sits over the one after it** (`main > :nth-child(n)` in `globals.css`), so a device's or
  picture's shadow falls softly onto the next band instead of being cut in a straight line; on the night
  bands it simply disappears. The hero is the exception (lowest), so the promise strip can overlap it.
  Sections whose devices sit near their bottom edge (`Learn`, `AppTour`) are `lg:overflow-visible`.
- **The paintings stir, gently** (`components/scene/SceneLife.tsx`): twinkles over the painted stars,
  a breathing glow on the educators lantern and book, a flickering cottage window in
  the footer, and fireflies near bushes. Positions are mock pixels of each band, found from the painting
  itself; add new ones the same way rather than by eye. All of it stops with reduced motion.
- **Desktop-only paintings say so** in `sizes` (`(min-width: 1024px) 100vw, 1px`), so phones neither
  download them at full size nor log a Next.js warning.
- **The footer night rises in front of the Questions hill.** The footer painting is 160 units tall, 20
  of them above the footer, and is masked to the `crest` wave (`waveMask`); the footer sits above `main`
  (`lg:z-[45]`), so the hill simply goes behind the wave. The hill wrapper hangs 28 units below the
  Questions band so the wave covers the hill's faded foot and no cream shows under it.
- **After regenerating an image under the same name**, stop the dev server and delete
  `.next/cache/images` before looking: the optimiser serves the old copy first, and deleting the cache
  while the server runs can leave a request hanging.
- **The hero is alive.** The lantern is its own cut-out (`lantern.webp`) that sways from its hook over a
  breathing glow; fireflies drift by the bushes; the fireflies and the devices lean a few pixels towards
  the pointer. The star canvas lies under the hero's cream wave so its haze never tints the cream.
  All of it stops with reduced motion.
- **The first screen arrives in one go, on both the home and educators pages.** The first section
  (`data-arrival`, via `useArrival` in `utils/arrival.ts`) holds `data-ready="false"` until every picture
  in the first viewport has decoded and the fonts are in (2.5 seconds at most). Then (`arriving`) its
  layers fade in, the things marked `data-rise` (eyebrow, heading, words, buttons, devices) rise in one
  after another by their `--rise` order, and the sections after it fade in a moment later; then `true`.
  Straight to `true` with reduced motion. The same happens each time you cross to the other view, so a
  first crossing never shows a half-loaded page. Only hero parts rise: moving the sections below
  breaks layout checks made straight after load. While
  waiting, the hero is plain night sky with its cream wave, never a half-built scene. Without scripts a
  CSS animation shows everything after 3 seconds. Pictures in the first view are `priority` or
  `loading="eager"`; keep it that way when adding one.
- **Everything in front is the app's own**: paintings from `grow-with-freya/assets/` in `public/art/`,
  screens captured from the running app in `public/screens/`. No stock art.
- **Type:** Fredoka for headings (bold on wide screens), Nunito for text.
- **Motion is playful and gentle.** Things bob, breathe, twinkle, float and wiggle when touched; blocks
  pop in once (`Reveal`); the island trail draws with the scroll. Nothing flashes or loops fast. CSS and
  `IntersectionObserver` only — no animation library. With reduced motion everything is simply present,
  and content must be visible without JavaScript.
- **Sound only when asked for.** Tapping the hero sky plays a note; tapping an instrument plays it
  (`src/utils/chime.ts`). The hero's sound switch silences both. Nothing plays by itself.
- **The educators page** (`src/components/educators/`) is built the same way from two further mocks,
  each with its own unit: `--v` is one pixel of the 1774-wide upper mock (hero, product cards, facts) and
  `--w` one pixel of the 1339-wide lower mock (reasons, promise, form). Its backgrounds are in
  `public/art/educators/`.
- **Product first.** The home hero's tablet is a showcase of two real books from the app
  (`StoryFlip`, order and timing in `src/utils/storyShowcase.ts`): The Lantern Bridge page 9, the
  choice on page 10, then page 11; a slide to a "Growing together" break page (the app's night
  colours, the mark, a line on what sharing stories builds and three true points: words and reading,
  feelings and kindness, counting and music); then Little Fox Meets a Friend pages 1 to 3; another
  break; and round again. Each page rests 2 seconds (the operator's pace, faster than the app's own 3),
  pages of one book turn with the app's page curl (`src/utils/pageTurn.ts`, 32 strips, 2.1 s), and
  everything between books slides. With reduced motion every change is a cross-fade. The page images
  (`public/screens/book-*.webp`) are real iPad captures with the reader's page number taken out: the
  operator asked for no page number on the showcase, so the pill was filled from the app's own page
  painting (`grow-with-freya/assets/stories/<book>/page-N/background.webp`, cover-fitted and colour
  matched), never blurred over. The `-page` copies also have the reader's buttons painted out for the
  curl, which paints the buttons back on top. Page 11 was captured with a reader change that is not on
  `mvp` (it keeps a story line whole instead of splitting it across two screens), so the app there breaks
  that page's first line differently.
- **Screens come from the simulator**, seeded with the E2E link, into `public/screens/`. Avoid shots that
  show seeded oddities (the Progress page's minutes total, the screen-time trend bars); the Badges page and
  the grown-ups' gate are safe.
- **The screen-time owl is the app's own owl.** `components/screen-time/OwlAlert.tsx` and
  `utils/owl.ts` port `grow-with-freya/components/screen-time/owl-sprite.tsx`, `owl-perch.tsx`,
  `owl-speech-bubble.tsx` and `constants/owl-companion.ts`: the same five art layers (`public/art/owl/`),
  the same rig numbers, arrival glide, landing squash, wave, breathing, blinks, glances, ruffles and beak
  talk, and the same bubble (pop, page slide, typewriter, dots, Skip). Change them together. The owl lands
  when the section comes into view, deals two of the app's ten off-screen ideas, moves on by itself every
  seven seconds unless hovered, and comes back after Okay or Skip. Its words are the app's own, copied
  into `messages/*.json` (`owl`, `usage`) from `grow-with-freya/locales`. With reduced motion the owl and
  its words are simply there. The animation loop runs only while the section is on screen.
- **The owl appears inside a phone, as it does in the app** (`screen-time/LimitJourney.tsx`), beside the
  parent's view on wide screens and under it on phones. The phone shows two real frames of the app's home
  screen cut from one recording (`public/screens/limit-calm.webp`, `limit-red.webp`, identical but for
  the ring). The moment plays in beats, `calm → zoom → red → back → owl`: the camera closes in on the
  menu bar (scale 2.3 from the screen's bottom edge, so nothing is exposed), the red frame fades in over
  the calm one, the camera pulls back, the screen dims, and only then is `OwlAlert` cued (`hold`), its
  ledge hidden until that moment. When the owl leaves (`onAway`) the moment plays again from `calm`.
  With reduced motion it is one still: ring red, owl and words in place. The bubble always sits above
  the owl with its pointer down; the stage ends above the menu bar so the owl never covers it. Leave
  headroom for the longest tip (German): measure the bubble against the phone's top before changing the
  phone's height, the perch (`--perch`) or the bubble's type size.
- **The example week stays beside it.** `UsageCard` and its caption are not part of the phone scene.
- **App recordings play through `AppClip`** (`public/screens/<name>.{webm,mp4}` with
  `<name>-poster.webp`): muted, only while on screen and only while `active`; with reduced motion they wait with controls.
  They loop unless given `once`, which plays to the end and rests on the last frame until the clip
  becomes `active` again. Keep them short (under nine seconds) and cut tight.
  - `screen-time-alert` is the sixth stop of the app tour, not part of the screen-time band: the ring
    turns red, a tap opens the "Screen time alert!" window with a week of bars, then the 30-day view,
    then the window closes into a drop and the menu bar comes back (8.2 s). It plays `once`: the tour
    rests on this stop, and the clip plays again only when someone picks another stop and returns.
    Recorded on the iPad simulator at the real one-hour limit: 29 example days and a today row
    59 minutes long written into `screen_time_sessions`, so the limit is crossed on camera. Remove the
    example rows afterwards.
  - `reader-menu` is the tablet in Stories: a page of Little Fox with every reader button, then the menu
    opening on its five options, then closing again by playing the opening backwards so the loop has no
    jump. Recorded in landscape; the frame keeps the recording's own shape so no button is cropped.
- **The parent's view is a drawn card, not a screenshot** (`UsageCard`): today's ring, the 7, 14 and
  30-day trend with the dashed limit line and amber days over it, as in `usage-overview.tsx`. Its numbers
  are an example week and the card says so.
- **Under two, the page recommends shared moments only.** The app still stops at 15 minutes, and the card
  says that too; do not present 15 minutes as an allowance.
- **Learning and screen time are sold with the app's own facts.** `Learn` shows five real pages (counting
  and a helping choice from The Lantern Bridge, a feelings choice from Little Fox Meets a Friend, a
  two-language page and the instrument picker from Snuggle Little Wombat). Only Snuggle Little Wombat has
  translated text today, so say "in books that have been translated", never "any story". `ScreenTime`
  states the limits in `grow-with-freya/services/screen-time-service.ts` (15 minutes under 2, 1 hour from
  2 to 5, 2 hours from 6), the five-minute warning, and
  the 7, 14 and 30 day view. The app names the WHO and AAP itself; it does not lock at the limit and a
  parent cannot set their own number, so claim neither. No scores, stars or wrong-answer sounds is a rule
  the app's tests hold.
- **Going between pages crosses over.** Header and footer links use `PageLink`, which wraps the route
  change in a view transition (old page lifts and fades, new one rises in; plain navigation where the
  browser has no view transitions or motion is reduced). The header and the language pill keep their own
  transition names so they stay put.
- **Educators claims.** Only what the app does today: no teacher dashboard, lesson plans, curriculum
  mapping, school accounts, usage figures or named testimonials until they are real. The quote band
  carries Early Roots' own promise.
- **The school form sends nothing.** It opens the visitor's email app with a message to
  `contact@earlyroots.co.uk`; do not add a backend to it without a privacy review.
- **Beyond the mock, on purpose:** the sky hint and sound switch (top right of the hero), the Annual
  price line on the Premium card, and the Learn, tour and screen-time sections. The footer is the closing
  painting: "Goodnight. See you tomorrow." and a gold Get the app button in its sky, which carries the
  visitor back to the top of the home page where the store badges are, with the logo, legal links and
  copyright laid over its lower edge. No store buttons in the footer itself.
- **The logo is the app's splash mark** (`public/art/logo-mark.webp`, the open book with a sprout and
  roots, composed from `grow-with-freya/assets/images/splash-logo/`): white on a navy disc in the
  navigation bar, plain white in the footer. The browser-tab icon (`src/app/icon.png`) and the home-screen
  icon (`apple-icon.png`) are the same mark on navy, and the share image carries it above the wordmark.
  The old "Grow with Freya" roundel is not used anywhere on the site.
- **There is no Plans band.** It was removed on the operator's word, with its header link. Prices now
  appear nowhere on the home page; the `plans` strings are kept in `messages/*.json` in case it returns.
- **The screen-time band wears the operator's night painting** (`public/art/mock/moonlit.webp`): forest
  left, moon over a flowered hill right, two small clouds. `tools/fit_night_painting.py <source>
  public/art/mock/moonlit.webp` is the only processing: it cuts off the cream wave painted into the
  picture's foot (the page draws its own) and melts the top 5% into the band's sky (`.bg-moonlit`, the
  picture's own top colour). No resampling, sharpening, blur or added ground. The file in the repo was
  fitted from the operator's own file, 2172 pixels wide (the widest that exists so far). If a larger
  one arrives, rerun the tool and update `width`/`height`/`aspect` in `scene/MoonlitHills.tsx`.
  **Nothing may hide or blur it:** it sits flush at the foot of the band at its own proportions; cards,
  phone and words keep clear of its moon, its land and the cloud beside them in every language; the
  whole moon is clear of the cream wave. Over it only: a breathing moon glow and shine, stars with the
  odd shooting star and rising moon-dust on one canvas (above the picture), and fireflies over the
  meadow on another that lean towards a nearby pointer (`scene/NightParticles.tsx`,
  `utils/nightParticles.ts`). No mist, no added clouds, no redraw: each was tried and rejected.
  Canvases run only while on screen; with reduced motion everything is drawn once and holds still.
- **Anything that reacts to being scrolled into view goes through `src/utils/watchSight.ts`.** A busy
  device can deliver several updates at once, oldest first; reading only the first left whole sections
  invisible and the owl's scene unstarted. Never read `entries[0]` or `([entry])` from an
  `IntersectionObserver`.
- **Pictures that never finished loading** were a fault in Next.js 15: when the first visitor to need a
  picture left mid-load, it stayed stuck for everyone until the server restarted. Fixed in 16.5.3; do not
  go back below it.
- **One switch swaps the two halves of the site** (`Header`, `data-view-switch`): "The app" and
  "Educators" side by side with a navy marker under the one you are on, in place of the old Educators
  link and Get the app button. Changing sides crosses the page over while the marker glides across (it
  has its own `view-transition-name`, as do the two labels so they stay readable above it); pressing
  the side you are on scrolls that view to its top. On pages that are neither view there is no marker.
  On phones the same switch heads the menu, and Get the app stays below it because there it opens the
  store. The logo also scrolls the home page smoothly back to its top.
- **Claims:** prices come from `grow-with-freya/constants/fallback-prices.ts`, limits from
  `services/story-access-service.ts`, the trial length from `locales/en/index.ts`. No testimonials or
  user counts that are not real. Checked against the app on 2026-12-31 and not to be claimed until the
  app does them: that the owl never interrupts a story, that the app stops at the limit, that nothing plays
  by itself, that Basic opens everything (Premium alone has all songs and the clarinet, saxophone and
  trumpet), a number of free books, or that the grown-ups' gate is always a sum.
- **Store links** live in one place, `src/utils/storeLinks.ts`. A store whose link is `null` shows its badge
  as "Coming soon" with nothing to press. Both are `null`: on 2026-12-31 neither store had a public listing.
  Set the real address once the listing opens; the tests then hold the badge to it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
