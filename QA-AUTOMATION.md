# QA Automation

How CoLearn is tested, what each layer is for, and how to run it.

---

## The layers

| Layer | Tool | Lives in | Runs against | Speed |
|---|---|---|---|---|
| Unit + component | Jest + RN Testing Library | `grow-with-freya/__tests__/` | Rendered components, no device | ~2 min, every commit |
| Backend unit + integration | JUnit | `gateway-service/src/test/` | Spring context | Minutes |
| API end-to-end | Cucumber + WireMock | `func-tests/` | A running gateway | Minutes |
| App journeys | **Maestro** | `grow-with-freya/.maestro/` | The real app on a simulator or emulator | Minutes |
| Website | **Playwright** | `website/e2e/` | The built Next.js site | Seconds |
| App performance | `tools/perf` | `tools/perf/`, `grow-with-freya/modules/device-performance/` | A release build on a real phone or tablet | 5 to 45 min, on demand |
| Load | Gatling | `nft/` | A deployed gateway | Long, on demand |
| Security | pytest | `security/` | A deployed gateway | On demand |

The two new layers are Maestro and Playwright. Everything above them was already here.

---

## Why Maestro and not Playwright for the app

Playwright drives browsers. The mobile app is React Native running natively, so Playwright cannot
reach it. The app can be opened in a browser (`npm run web`), but nobody uses it that way, and the journeys that
matter most — Google and Apple sign-in, RevenueCat purchases, audio, notifications, orientation,
secure storage — are native, so a browser harness would be testing a different app from the one that
ships.

Maestro drives the actual build on a simulator or emulator, which is the thing parents install.

---

## Running the app journeys

Needs the Maestro CLI (`brew install mobile-dev-inc/tap/maestro`) and a booted simulator with the
app installed.

```bash
cd grow-with-freya
npm run e2e          # every flow
npm run e2e:smoke    # the smoke subset
MAESTRO_DEVICE=<udid> npm run e2e   # a particular simulator
```

`MAESTRO_FRESH=1 npm run e2e` boots the simulator again first, which is the cure when flows start
failing on elements that are plainly on screen.

Fifteen flows, on a phone and on a tablet (`MAESTRO_DEVICE=<ipad udid>`): home opens; a story opens
from the shelf and closes again; a story only the server has reaches the shelf; a signed-in parent
comes straight back in; a first run meets onboarding; the flag switches languages and it sticks; the
grown-ups door asks its question; the offer opens and closes; a story beyond the free plan wears a lock;
the library's themes and Filter stay in view as the shelves scroll, and still answer a tap
(`core/library-themes-stay-in-view.yaml`); a page picked in a book's card is marked and offered to
read from (`core/start-from-a-page.yaml`); and a finished week on the island plays a day again and
opens the road map from the last day, with Back and Play again (`core/island-week-done.yaml`). A family who
says at onboarding that they want to talk about feelings gets a week that starts with Juni's book
(`core/onboarding-goals.yaml`, which walks the whole of onboarding, answering the crash-reports
dialog with No Thanks, then carrying on as a guest through the sheet that follows). Day 3 on the island
is the wombat's picnic: three berries tapped onto the leaf, the celebration, the bridge, and the day's
tick (`core/island-game-day.yaml`); and a day whose screen time is already spent stops the game within
half a minute and the owl speaks on the island (`core/game-screensafe-stop.yaml`).
`helpers/close-the-reader.yaml` is the way through a book that something else opened and back out.

**The development build must match the bundle.** The build installed on a simulator is native code.
One built before the Expo SDK 57 upgrade (2026-09-23) cannot run today's bundle: it stops at start
with "Property 'MessageQueue' doesn't exist", and every flow fails on its first check. Build it again
after a native upgrade. To build what CI builds locally (a release app with its JavaScript inside),
in `grow-with-freya`:

```bash
export LANG=en_US.UTF-8 EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_GATEWAY_URL=http://localhost:8080
npx expo prebuild --platform ios --no-install
(cd ios && pod install)
(cd ios && xcodebuild -workspace EarlyRoots.xcworkspace -scheme EarlyRoots -configuration Release \
  -sdk iphonesimulator -derivedDataPath build -destination 'generic/platform=iOS Simulator' \
  ARCHS=arm64 CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO)
xcrun simctl install <udid> ios/build/Build/Products/Release-iphonesimulator/EarlyRoots.app
MAESTRO_DEVICE=<udid> ./.maestro/run.sh -e APP_BUILD=release
```

The first run of `pod install` takes about 25 minutes, and the build a few more. `ios/` is gitignored
and reaches about 6 GB while it builds, so delete `ios/build/Build/Intermediates.noindex` and
`ios/build/ModuleCache.noindex` afterwards. On 2026-10-06 the three journeys above, and six of
the earlier flows, passed this way on an iPhone 16 Pro: every flow that needs no stub gateway.
`stub-story-on-the-shelf`, `signed-in-sync` and `premium-story-locked` (its "The Locked Lantern"
comes only from the stubs' catalogue) need `npm run e2e:stubs` running.

Flows live in `.maestro/flows/<area>/*.yaml`, grouped as `core`, `parent`, `money` and `auth`.
`.maestro/helpers/` holds steps shared between flows. Failures write logs, screenshots and a
recording to `~/.maestro/tests/<timestamp>/`.

Selectors are the app's own `testID`s — there are over 900 of them already. Prefer an `id:` over
matching visible text: text moves with translation, ids do not.

## Running the website tests

```bash
cd website
npm run test:e2e       # headless, desktop and mobile viewports
npm run test:e2e:ui    # watch them run
```

Playwright starts the dev server itself. Point it at a deployed environment instead with
`PLAYWRIGHT_BASE_URL=https://earlyroots.co.uk npm run test:e2e`.

With no Playwright browser downloaded, `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` drives the
installed Chrome instead.

Three files. `educators.spec.ts` holds the educators page to what the app can do today (no usage
figures, named testimonials or school features that do not exist), checks its product cards step and
show real screens, and that the school form only opens an email. Of the other two, `pages.spec.ts` covers every page (it answers, names itself, fits a phone, and the legal
pages say what they must). `home.spec.ts` covers the home page's promises: every link leads
somewhere, each store badge leads to its real listing or says the app is coming soon, nothing the page asks for is missing,
there is no pricing band or Plans link, the trial is the five days the app gives, no retired claim has
crept back, pictures are sized for their space, motion rests off screen and under Reduce Motion, a tap on the
hero sky or on an instrument still makes a sound, the sound switch silences both, and on a wide
screen the page keeps the design's proportions at any width. It also holds the hero's story to the
app's own page turn (one painted surface with no holes, 32 strips, about 2.1 seconds, a cross-fade
under Reduce Motion), the living hero (the lantern sways where it is painted, fireflies drift, the
scene leans to the pointer, all still under Reduce Motion), the five lessons a story can teach, and
the screen-time section: guidance by age (shared moments only for under-twos), the parent's view whose trend follows the 7, 14 and 30-day range, and the app's owl landing, speaking the app's own alert and ideas, and simply being there with Reduce Motion. A further check holds that every divider separates two different colours. The hero tablet is held to its showcase: Lantern Bridge page 9, the choice on page 10 and page 11 with no page number shown at rest or mid-turn, two seconds on each, a slide to the growing-together page whose words fit in every language, the first pages of Little Fox Meets a Friend, and back round, all cross-fading under Reduce Motion. The first screen is held to arriving in one go: while one picture is kept back nothing of the hero or the sections after it shows, a picture that never comes delays it by 2.5 seconds at most, it still shows without scripts, and it fades in as one unless Reduce Motion is on. Every join between two bands is held to one drawn wave, edge to edge and flush with its band, with no straight pieces; the night paintings are checked to have no transparent edge of their own; and the footer night is checked to rise in a wave in front of the fox's hill. `site.spec.ts` covers the whole site: the eight message files carry the same keys with no empty
strings and the same placeholders; choosing each language changes the page, sets `<html lang>` and is
remembered (also when restored from an earlier visit); the language picker announces its state; header
links reach their sections (also from the educators page) and the phone menu closes behind you; the logo
leads home; questions open and close by mouse and keyboard; store links open in a new tab with
`noopener noreferrer`; the school form refuses to open an email without a name and a valid address;
every page loads with no console errors or warnings, one main heading and no skipped heading levels,
a name for every button, link and field, and nothing fetched from another site; the home and educators
pages never scroll sideways at 320 to 1920 px; and `robots.txt`, the sitemap and the sharing tags are
right. `units.spec.ts` checks the owl rig, page-turn and wave arithmetic directly (desktop project only): each wave shape stays in its box, really rises and falls, has no jumps, and draws the same line whichever side it fills. `pages.spec.ts` also checks that the footer is the painting
with its links laid over it, that it says goodnight and its Get the app button carries the visitor back to the top of the home page (from any page), and that the goodnight line sits clear of the wave above and the links below. `home.spec.ts` further checks the six-stop app tour, whose sixth stop is a real screen-time recording under eight seconds long that plays only while it is the chosen stop; the story reader recording in Stories, shown uncropped with its menu opening; the line about more ways to encourage learning; and the three ages side by side. The sixth stop's recording is held to playing once, resting on its last frame without the tour moving on, and playing again only on return; the screen-time band to wearing the operator's night painting whole and unstretched with its painted cream wave trimmed off, a breathing moon, and star and firefly canvases that rest off screen and hold still under Reduce Motion, nothing laid over or blurring its moon, land or cloud, and no added clouds or mist; the owl's ledge to sitting flush with the phone's screen edge; and the Numbers lesson to its abacus icon. The screen-time band's phone scene is held to its order (calm menu bar, close-up, ring red, pull back, then the owl, whose ledge stays hidden until its cue), to replaying from the calm menu bar when the owl is sent away, to being one still under Reduce Motion, to keeping owl, bubble and menu bar inside the phone with the owl above the bar, and to standing beside the unchanged example week on wide screens. `site.spec.ts` checks that the navigation bar and footer wear the Early Roots mark rather than the old roundel, that the logo scrolls the home page smoothly back to its top, that the one switch between the app and educators marks where you are, glides its marker, goes to the top of its own view, marks neither side on other pages and heads the phone menu, and `educators.spec.ts` that the educators page is held until its pictures are ready and then arrives with its heading, words and buttons rising one after another (as the home page does), that a first crossing to the other view arrives the same way, that both simply appear under Reduce Motion, and that going to and from the educators page
crosses over rather than cuts.

---

## Starting from a known state

A flow opens a seeding link before it does anything else, and the app applies it only in a
development build or one built with `EXPO_PUBLIC_E2E=1` (`isE2eAllowed`, `services/e2e-state.ts`).
In a shipped build the link is read and thrown away.

```
com.growwithfreya.app://?e2e=1&onboarded=1&guest=1&tutorials=done&screenTime=reset&language=en&tier=free
```

It is a link to the page the app already opens on, carrying an `e2e` flag, because expo-router owns
deep links and answers a path it does not know with its "Unmatched" screen. Parameters: `reset`
(wipe first), `onboarded`, `guest`, `tutorials=done|fresh`, `screenTime=reset`, `language`, `tier`,
`childAgeMonths`, `nickname`, `progress=clear` (every book back to its first page), `planDone=0..7`
(the first N days of the island's learning plan done yesterday, so day N+1 is open today; 0 clears
the plan). Anything the link leaves out is left alone. `.maestro/helpers/start-seeded.yaml`
does this for every flow; seeding took the home flow from 63 seconds to 15.

The scheme differs by platform. The iOS development build answers only `com.growwithfreya.app://`;
the Android one answers `growwithfreya://` (the app's own scheme) and, for pointing the development
build at the bundler, `exp+grow-with-freya://expo-development-client/?url=…`. The helpers choose by
platform. On CI both development builds forget the bundler whenever they are stopped, so flows
launch through `.maestro/helpers/launch.yaml`, never a bare `launchApp`.

Every bundler link ends in `&disableOnboarding=1`. On a fresh simulator or emulator the development
build otherwise opens its "This is the developer menu" sheet over the app on first load, and the
sheet hides the page from the accessibility tree: home draws, but `home-language-button` is never
found. On Android the flag marks that introduction as seen for as long as the app stays installed.
The iOS launcher reads it only inside the `url` parameter, so there it does nothing, and
`launch.yaml` taps "Continue" whenever the sheet appears.

## The gateway, stubbed

Flows run against WireMock rather than a real gateway, so a run cannot depend on somebody's data
or a deployment being up.

```bash
cd grow-with-freya
npm run e2e:stubs   # WireMock on :8080, from wiremock-server/mappings
npm run e2e:metro   # Metro with EXPO_PUBLIC_E2E=1 and the gateway pointed at the stubs
npm run e2e         # in a third shell
```

`wiremock-server/run-local.sh` fetches the standalone jar once, so no Docker is needed; the
docker-compose file still works if you prefer it. The app's endpoints are stubbed in
`mappings/app-gateway-endpoints.json` (profile, stories version and delta, asset urls, account
deletion); `/auth/google`, `/auth/apple`, `/auth/refresh` and `/auth/revoke` were already stubbed
for the func-tests and are reused. WireMock 3 rejects a mapping whose `id` is not a UUID — give a
mapping a `name` instead.

**What no stub can reach.** Google and Apple sign-in are native SDKs, and purchases are RevenueCat
on the device, so neither goes anywhere near the gateway. A flow gets a signed-in parent from the
seeding link (`signedIn=1`), which writes a session the way a real sign-in would, and a plan from
`tier=`, which sets the same dev override the Grown-ups page uses. A real purchase still needs a
sandbox account and a human.

**The token has to be a real JWT.** The app reads `exp` off the access token before every request
and refreshes when it is close, so a seeded session carrying a plain string sends the app round the
refresh loop forever. The seed writes an unsigned JWT with a far-future expiry.

**Proven**: a seeded signed-in parent relaunches, the app calls `/api/profile`,
`/api/stories/version` and `/api/stories/delta` against the stubs, and the story that exists only in
the stub reaches the shelf and the search — a flow finds it by name. Its cover comes from
`wiremock-server/__files/e2e/cover.webp`.

## Traps on iOS

- **Text that wraps is one string with a newline in it.** `"Welcome back.*"` will not match it.
  Match an id, or a word that sits on one line.
- **An overlay hides the page beneath it from the accessibility tree** while it is up, which is
  correct — iOS leaves out what is covered. The page comes back when the overlay closes. If it does
  not, the overlay did not actually close: a tap in the top few percent of the screen lands in the
  status bar and never reaches the app, which is easy to misread as a broken tree.
- **A `Pressable` round a group collapses it into one element.** The language chooser read as a
  single blob of fourteen languages until its scrim and card were marked `accessible={false}`.
- **A reader can turn the screen without asking, and taps then miss.** In Expo Go the phone's
  reader went sideways with no "turn the screen" prompt. Maestro still took the device to be
  upright, so "Use this instrument" was tapped where it would have been and nothing happened.
  `close-the-reader.yaml` tells the device it is sideways (`setOrientation: LANDSCAPE_LEFT`) once
  the reader is up, whichever way it got there.
- **A phone reads sideways, and the tree stops keeping up there.** Turn the device with
  `- setOrientation: LANDSCAPE_LEFT` (which is what a family does, and what makes taps land), but
  do not expect to assert what a page says: the reader is plainly on screen while the tree still
  describes the shelf. The way in and the way out are reliable; the pages themselves are held by the
  reader's Jest tests.
- **A full disk stalls the driver, and then every flow fails.** With the disk at 100% and swap
  near its limit, iOS's test service stopped answering: "Timed out while fetching snapshot from
  testmanagerd" in the `xctest_runner` log, a request hanging for 7 to 16 minutes, then
  "Connection refused" and every later flow failing within milliseconds. It happened with a
  development build and with a release build, on ordinary screens. Check `df -h` and
  `sysctl vm.swapusage` before a run. Freeing 9 GB of build leftovers made the same run pass,
  with every flow taking one to five minutes.
- **When the tree goes partial, reboot the simulator.** After hours of driving, whole subtrees stop
  being reported — the bar vanished from the tree while plainly on screen and tappable by
  coordinate. It is the simulator's accessibility service, not the app: `xcrun simctl shutdown` and
  boot again, and it comes back.
- **A helper's own `env:` beats the `env:` it is called with.** A default seed in
  `start-seeded.yaml` silently won over the seed each flow passed, so flows ran against the wrong
  state and some passed for the wrong reason. The helper now has no default: the caller always says.
- **A flow that changes where the app opens has to start it again.** Onboarding, a login screen and
  the shelf are all decided as the app starts, so `start-seeded.yaml` seeds, waits for the write,
  stops the app and launches it again. Seeding alone leaves the app where it already was.
- **Signing out is not the same as carrying on without an account.** `signedIn=0` used to turn guest
  mode on, which walks straight past onboarding; guest mode is now only what `guest=` says.
- **iOS asks for an App Store review on its own**, and the dialog hides everything beneath it. The
  interruptions helper taps "Not Now". It can arrive a moment after a book closes, after the helper
  has already looked, so `island-week-done.yaml` runs the helper again inside a retry until the
  island is back.
- **Constant ambient animation slows the snapshot, so Reduce Motion is on for the suite only.**
  `run.sh` turns it on and quits the app as the suite starts. When the suite ends, it always turns
  it off and quits the app again, whether the run passed, failed or was interrupted, and whatever
  it was before. So run flows through `run.sh` (or `npm run e2e`), not a bare `maestro test`, and
  never set it by hand. On 2026-10-07 a simulator left with Reduce Motion on made the island voyage
  "just flash white": under Reduce Motion the voyage skips the cloud dive and only fades through fog.
  If that happens, turn it off with
  `xcrun simctl spawn <udid> defaults write com.apple.Accessibility ReduceMotionEnabled -bool false`
  and relaunch the app, which reads the setting as it starts.

## What still needs building

1. **Opening the stubbed story**, so a flow covers the reader itself: the assets download on a tap,
   which the stub answers but no flow exercises yet.
2. **One journey written and parked**:
   - *The day's screen time running out.* The app only watches the clock while a child is inside a
     story or music screen (`startWarningMonitor` runs from `startSession`), so the owl
     cannot appear on the home page however spent the day is. A flow would have to sit inside the
     reader, which is landscape, where the tree is unreliable. The seeding link can spend a day
     (`screenTime=spent`) and that part is tested.
3. **The remaining journeys.** Covered so far: home opens, and the language flag switches languages.
   Still to write: the core child journey (home → library → read a story → back), the money paths
   (trial, paywall, restore, a locked story), the rest of the parent and safety paths (grown-ups
   gate, Screensafe limits, screen-time alert), and sign-in and sync against the stubs.
3. **Devices beyond the phone.** Tablet landscape is covered only by Jest today. On an 11-inch
   tablet held sideways, the island's checkpoints 3 to 7 sit below the screen, so the road map
   cannot be reached there. That is a known gap in the island's layout, and no flow turns the
   tablet.

---

## Where each layer runs in CI

| When | What runs | Where | Roughly |
|---|---|---|---|
| Every push and pull request touching the app | Jest, types, lint, npm audit | ubuntu | 3-5 min |
| Mondays 06:00 UTC, and changes to the app's lockfile or `audit-allowlist.json` | npm audit gated on the allowlist, licences, lint and types (`security-scan.yml`) | ubuntu | 2-3 min |
| Whenever a watched pipeline starts or finishes, and hourly | The green/amber/red pipeline dashboard is rebuilt on GitHub Pages (`ci-dashboard.yml`, https://tantum-arbiter.github.io/Colearn/) | ubuntu | 1 min |
| Every push and pull request touching the website | Playwright, both viewports | ubuntu | 2 min |
| Push to `main`, `mvp` or `develop` | **Smoke journeys on an Android emulator** | ubuntu | 20-30 min |
| Nightly, and on demand | **Every journey, Android and iOS** | ubuntu + macOS | 30-60 min |
| Every push and pull request touching the app | Expo version check, then the iPhone and Android bundles (`npm run build:bundles`) | ubuntu | 3-5 min |

Both pipelines test **one build per source**: `app-e2e-build-android.yml` / `-ios.yml` build the
E2E release app, or find it already built from the same source, and `app-e2e-journeys-android.yml`
/ `-ios.yml` run flows against exactly that app. The per-push pipeline runs the `smoke` tag on
Android, after the checks (security audit, tests and lint, type check) have passed: then
`build-android` builds or reuses the app, and `app-journeys` runs against it (manual only while
paused). The nightly runs every flow on both platforms. A night
with no app changes, or a rerun after a flow change, reuses the app and goes straight to the
device. Every run, passed or failed, keeps a JUnit report (the first pass, and the rerun if there was one) and puts a table of each journey's result on the run summary: passed, passed on retry, or failed. A failure also keeps the recordings and logs.

iOS sits in `app-e2e-nightly.yml` rather than the per-push pipeline because macOS runners cost
roughly ten times as much per minute. Run it on demand from the Actions tab, choosing a platform
and optionally a tag.

The nightly tests **release builds**: the JavaScript is inside the app, so no Metro and no
development launcher run on CI. Every failure the nightly hit with development builds came from
that pairing on a slow runner (the developer-menu sheet, iOS's "Open in" prompt, a first bundle or
a manifest request outlasting the launcher's timeout). The flows are told with `-e APP_BUILD=release`,
and `launch.yaml` then starts the app with a plain `launchApp`; without it they keep using the
bundler link, as the per-push pipeline and local runs do. `EXPO_PUBLIC_E2E=1` switches over-the-air
updates off in `app.config.js`, so a release build never swaps in a published bundle, and keeps
the seeding link working (`isE2eAllowed` reads `extra.e2e` when `__DEV__` is false).

**An E2E build never talks to the live API.** A release build loads `.env.production`, whose
`EXPO_PUBLIC_GATEWAY_URL` is the production gateway, so the first release runs sent the seeded,
unsigned session there (rejected, and the flows fell back to the sign-in screen). The nightly now
sets `EXPO_PUBLIC_GATEWAY_URL=http://localhost:8080`, which a `.env` file cannot override, and
`app.config.js` refuses to build an E2E app whose gateway is not `localhost`, `127.0.0.1` or
`10.0.2.2`. Both jobs start WireMock (`wiremock-server/run-local.sh`) before the journeys; Android
reaches it through `adb reverse tcp:8080 tcp:8080`, and an E2E build is the only one that allows
plain HTTP on Android (`usesCleartextTraffic`). The iOS build is signed ad hoc
(`CODE_SIGN_IDENTITY=-`): unsigned, the app has no entitlements and SecureStore fails in the
simulator, so a seeded session is never stored.

Each job keeps its built app in the Actions cache, keyed on the app's source (not on `.maestro`,
tests or docs), and saves it as soon as it is built, so a rerun after a flow or workflow change
skips prebuild, pods and the native build. The build workflow is part of the key too, so a change
to how the app is built rebuilds it; the build job's summary says whether it built or reused. The Android release build skips release lint (an init script sets
`checkReleaseBuilds = false`) and runs Gradle with a 4 GB heap and 1 GB metaspace: with Expo's
defaults, `lintVitalAnalyzeRelease` ran out of metaspace and the build hung instead of failing. A failed Android run keeps the emulator's logcat, the runner's memory every ten
seconds, the kernel log and the emulator's crash store; a failed iOS run keeps the runner's memory
pressure and busiest processes every twenty seconds.

Where a development build is used, both platforms wait for Metro's first bundle before a flow
runs: iOS gives up on a first build that outlasts its request ("Failed to load app from
http://localhost:8081 with error: The request timed out").

A software-rendered emulator can be too busy to answer the system in time, and Android then puts
"Pixel Launcher isn't responding" over whatever is on screen. It stays until someone answers it, so
`launch.yaml` and `dismiss-interruptions.yaml` tap its "Wait" (`android:id/aerr_wait`). On the
nightly the launcher hangs as the emulator boots and stays hung, so "Wait" alone does not keep the
dialog away: the job disables Pixel Launcher before the journeys (the flows launch the app
directly and never go home) and gives the emulator three of the runner's four cores and 4 GB, since
frames on the library screen took over two seconds with the default two cores.

The emulator runs **Android 12 (API 31)**. On the API 34 image it froze as the library screen drew
(right after decoding the globe and cloud banks), five runs out of five and under every renderer
option tried (`swiftshader_indirect`, `guest`), then exited about 45 seconds later with no crash
report. On API 31 the same flows pass. If adb drops the emulator mid-run ("device offline"), which
happened once on API 31 with the emulator still alive, `.maestro/run-with-device-retry.sh` waits for
it to come back and runs the suite once more, and says so with a warning on the run. iOS gets
the same single rerun when Maestro loses its driver ("Device became unreachable"): on a freshly
booted simulator the driver's first call can time out waiting on the accessibility service
(`XC_kAXXCAttributeFocusedApplications`) even after `bootstatus` reports the boot complete, and
Maestro then fails every flow without starting any.

If the first pass fails on assertions in three flows or fewer, those flows (and only those) run
once more, and a `Flows retried` warning on the run names them. More than three failures, or a
flow that fails twice, stays red. This is a stopgap: on iOS a story card's children drop in and
out of the accessibility tree (the lock was drawn but missing from the tree in one run and present
in the next), so "A story beyond the free plan wears a lock" and "A child opens a story" fail now
and then with the app working. The fix belongs in the app, below; a flow that shows up in those
warnings week after week is a flaky flow, and the convention below applies.

iOS asks `Open in “Early Roots”?` before it hands the seeding link to the app, and on a freshly
booted simulator it can ask late: the helper's one optional tap on "Open" had already run, the
prompt stayed up, the seed never arrived and the flow saw onboarding instead of home.
`start-seeded.yaml` and `seed-only.yaml` now wait up to ten seconds for the prompt, tap "Open",
and check the prompt has gone (twice more if it has not).

Two iOS steps failed once on a build that had passed them (run 36362242417). The tap on the home
tab in "A child opens a story" reported success and left the app on home, so that tap and its wait
for the library sit in a `retry` (two more tries, the library must still appear). In "A story
beyond the free plan wears a lock" the lock was on screen but not in the accessibility tree, with
the keyboard up and, in later runs, with it closed: the lock sits inside the card's `Pressable`,
which carries its own label, and iOS folds the card's children into it more often than not. The
flow now checks the lock badge on Android only, and on both platforms checks what the lock is
for: tapping the story opens the offer (`trial-scroller`), not the story, and the offer closes
again. Saying "locked" in the card's `accessibilityLabel` would let VoiceOver hear it too and put
the badge check back on iOS (needs the word in all 14 locales).

A loaded runner can also leave the development build's first request to Metro unanswered past its
timeout (10 seconds on the CI iOS build). The build makes one attempt and stops: newer builds show
"There was a problem loading the project." with a Reload button, older ones drop back to their
launcher. `connect-dev-client.yaml` waits up to a minute at a time and retries up to four times,
tapping Reload or opening the bundler link again.


---

## Conventions

- A flow is named for what a person does, not for the screen it touches.
- Tag a flow `smoke` only if it must pass before anything ships.
- A flaky flow is fixed or deleted in the same week. A suite people ignore is worse than no suite.
- New UI gets a `testID` when a journey needs to reach it, named for the thing, not its position.
- Anything a flow needs to see must be its own accessibility element. A `Pressable` wrapping a whole
  card collapses its contents into one element on iOS, which hides them from both VoiceOver and the
  test.
