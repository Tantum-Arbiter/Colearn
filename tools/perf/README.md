# Performance runs on real devices

Runs the same scripted journey on a phone or tablet, brings the recording back, and checks it
against budgets or against an earlier run. Needs Node 22.18 or later. No packages to install.

```bash
node tools/perf/perf.ts devices
node tools/perf/perf.ts run --device "iPhone (5)" --minutes 5 --repeat 3
node tools/perf/perf.ts compare --before old-1.jsonl --before old-2.jsonl --after new-1.jsonl --after new-2.jsonl
```

`run` and `report` exit with 1 when a budget is missed. Recordings are kept in `tools/perf/results/`,
which git ignores. The recorder inside the app is
[`grow-with-freya/modules/device-performance`](../../grow-with-freya/modules/device-performance/README.md).

## The build to test

Always a release build, made with `EXPO_PUBLIC_E2E=1`, which is what lets it answer the link. A store
build ignores the link. A test build talks only to a gateway on `localhost`, so on a real device it
runs offline, which also keeps the network out of the figures.

It has the same bundle id as the real app, so **installing it replaces Early Roots on that device**.

iPhone and iPad, from `grow-with-freya` (the first `pod install` takes about 25 minutes):

```bash
export LANG=en_US.UTF-8 EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_GATEWAY_URL=http://localhost:8080 SENTRY_DISABLE_AUTO_UPLOAD=true
npx expo run:ios --configuration Release --device
```

An iPhone or iPad needs Developer Mode on (Settings, Privacy & Security), and a cable straight into the
Mac the first time. To keep the real Early Roots on the device, give the test app an id of its own in the
generated `ios/` project, empty its entitlements file (a wildcard profile has no push, Apple sign-in or
linked domains), build it with your team, and pass that id to every command:

```bash
node tools/perf/perf.ts run --device "iPhone (5)" --id com.growwithfreya.app.perf
```

Samsung (needs `adb` and USB debugging on):

```bash
export EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_GATEWAY_URL=http://localhost:8080 SENTRY_DISABLE_AUTO_UPLOAD=true
npx expo run:android --variant release --device
```

## Scenarios (Early Roots)

| Scenario | What happens |
|---|---|
| `app-tour` | Library, home, the island and back, then Snuggle Little Wombat opened, its instrument panel closed, and six page turns. About 80 s a round |
| `reader-loop` | Only the book, again and again |
| `home-idle` | Home, untouched: what the ambient animation costs |
| `by-hand` | You drive. Use it for games, music and anything not scripted yet |

They live in `grow-with-freya/constants/performance-scenarios.ts`.

## Which device for what

| Device | Use it for |
|---|---|
| **iPhone 11** | The gate. The oldest and slowest: if it passes here, it passes on the other Apple devices |
| **Samsung** | The Android gate |
| **iPad mini (2022)** | The tablet layouts, the reader above all |
| **iPhone 17 Pro** | 120 Hz only |
| **iPad Pro, iPad 2025** | An occasional check. Too fast to find problems first |
| **MacBook** | Runs this tool and Instruments. Its simulators prove a scenario works, never how fast it is |

The Windows PC has no part in this: it cannot drive an iPhone, and the Samsung runs from the Mac.

## When to run what

| When | Run |
|---|---|
| A change to animation, images, the reader or the island | `app-tour`, 5 min, three times on the iPhone 11, before and after, then `compare` |
| Before a release | The same on the Samsung and the iPad mini |
| Before a release, once | `app-tour --minutes 45`, unplugged, on the iPhone 11 and the Samsung: leaks, heat, battery |

## Getting figures you can trust

- Unlock the device and set Auto-Lock to Never. The app keeps the screen awake only once a run has begun, so a
  phone about to lock can cancel the run in its first seconds, and a locked one cannot start the app at all.
- Let the device cool first, unplug it, turn Low Power Mode off, and set the same brightness each time.
- Leave it alone. If the app leaves the screen, the run is cancelled. That includes another session on the
  same Mac launching something on the device.
- Watch a new scenario once on the device before trusting it. A panel left open can hide the very thing you
  mean to measure.
- One run is an anecdote. `compare` takes the middle run of each side, and treats a change under 10%
  as noise. It refuses runs from different devices, system versions, scenarios or lengths.
- Read the list under "Do not trust this run" when there is one.

## Budgets

In `apps/<app>.json`. The hitch limit of 5 ms per second is the line Apple draws for "good". The
others are starting points: tighten them once the iPhone 11 has a baseline. Launch time, CPU and peak
memory are reported without a limit until then.

## When a run is bad

The table says which screen. Then look at why, on the same device and build:

```bash
xcrun xctrace record --template 'Animation Hitches' --device '<udid>' --attach EarlyRoots --time-limit 60s --output hitches.trace
```

`Time Profiler`, `Allocations`, `Leaks` and `Power Profiler` work the same way. On Android, use the
Android Studio profiler or Perfetto.

## Figures, 30 December 2026

`app-tour`, 5 min, release builds, iOS 27.3.1. Each cell is the middle of three runs. "Original" is commit
1e49b74b, "books" adds the first round of fixes (books and page turns), "now" adds the second (hidden pages rest,
the iPad's focus search, the remaining slow skies and pictures). "Books" and "now" ran in turn on the same evening;
"original" was measured earlier that day, against "books". The fixes are described in
`grow-with-freya/ARCHITECTURE.md`, "Pictures and skies that never hold up the screen". The recordings are in
`results/`, which is not committed.

| | iPhone 11: original | books | now | iPad Pro 12.9-inch (5th gen): original | books | now |
|---|---|---|---|---|---|---|
| Hitch, whole run (ms/s) | 65.0 | 7.7 | 6.9 | 37.4 | 18.7 | 5.5 |
| Hitch, home | 45.6 | 7.0 | 6.4 | 21.0 | 19.3 | 5.4 |
| Hitch, library | 11.2 | 10.3 | 8.4 | 41.9 | 35.8 | 8.7 |
| Hitch, island | 11.8 | 11.2 | 11.1 | 28.6 | 27.3 | 15.0 |
| Hitch, reader | 109.8 | 6.5 | 5.5 | 52.1 | 11.5 | 1.5 |
| Worst frame in the reader (ms) | 930 | 105 | 104 | 187 | 72 | 35 |
| CPU, whole run | 54% | 47% | 33% | 53% | 52% | 33% |
| CPU, reader | 59% | 47% | 20% | 54% | 51% | 17% |
| Peak memory (MB) | 534 | 346 | 341 | 591 | 437 | 434 |

Both are still over the 5 ms/s limit, the iPad only just. On the iPhone 11 the second round's hitch change is
within what `compare` calls noise; its gain there is the work saved.

### The island, later the same evening

Before (dc6c996b) and after the island was built a piece a frame under its cloud and pages stopped being warmed
during the voyage. `app-tour`, 4 min, middle of three runs each, taken in turn. Not to be read against the table
above, whose runs were longer.

| | iPhone 11: before | after | iPad Pro 12.9-inch: before | after |
|---|---|---|---|---|
| Hitch, whole run (ms/s) | 6.1 | 5.0 | 5.9 | 4.2 |
| Hitch, island | 9.7 | 1.6 | 13.3 | 8.1 |
| Worst frame on the island (ms) | 100 | 36 | 86 | 33 |
| Hitch, home | 5.3 | 5.1 | 5.3 | 3.9 |
| Hitch, library | 11.5 | 7.9 | 10.8 | 10.0 |
| Hitch, reader | 5.1 | 5.7 | 1.7 | 1.5 |
| Peak memory (MB) | 342 | 341 | 430 | 432 |

The iPad is under the 5 ms/s limit and the iPhone 11 on it (its runs were 5.0, 4.5 and 5.1). What is left on the
island falls under the shut cloud, where nothing can be seen to stop. The library was then the roughest screen on both.

### The library, the same night

Before (417892e2) and after the library and Grown-ups went up a piece a frame out of sight, with the slide waiting
for them. `app-tour`, 4 min, middle of three runs each, taken in turn on both devices.

| | iPhone 11: before | after | iPad Pro 12.9-inch: before | after |
|---|---|---|---|---|
| Hitch, library (ms/s) | 10.1 | 1.8 | 9.7 | 5.1 |
| Worst frame in the library (ms) | 60 | 34 | 54 | 26 |
| Hitch, whole run | 5.1 | 4.3 | 4.1 | 3.7 |
| Hitch, home | 5.1 | 5.5 | 3.0 | 3.7 |
| Hitch, island | 1.6 | 1.6 | 8.3 | 8.5 |
| Hitch, reader | 5.5 | 4.7 | 1.8 | 1.7 |
| Peak memory (MB) | 320 | 356 | 436 | 467 |

Both devices are now under the 5 ms/s limit for the whole run. The library is under a tenth of the tour, so `compare`,
which looks at the whole run, calls the change noise: read the library's own line. It marks the iPhone's memory as
worse. The same earlier build peaked anywhere from 321 to 403 MB on that phone on this day, the difference is there
from the library's first opening and does not grow, and the three runs after (391, 356, 337) lie inside that range, so
nothing here shows the change costs memory, or that it does not. Peak memory needs more than three runs to compare.

### Forty-five minutes on battery, 31 December 2026

`app-tour --minutes 45` on the iPhone 11, unplugged, started over Wi-Fi with the phone cool and full, commit
88b5c063. One run. It completed 38 rounds and passed every budget.

| | Result |
|---|---|
| Hottest state | nominal throughout |
| Battery | 100% to 95%, the step coming at 25 min |
| Hitch, whole run | 4.1 ms/s; between 3.7 and 4.4 in every five minutes, with no drift |
| Worst frame | 105 ms, in the reader |
| CPU | 32%, steady |
| Memory | peak 336 MB; the five-minute average rose from 307 to 323 MB between minutes 5 and 45 |

This iPhone reports its battery in steps of 5%, so the 6.7% per hour the tool prints is not that exact: the
run used less than 10%, which is under about 13% per hour. The tour does not cover games, instruments or
voice recording. The Samsung has not been run.
