# device-performance

A local Expo module that records how an app runs on the device it is running on, and writes it to a
file there. Nothing is sent anywhere. It imports only `expo` and `react`, so another Expo app can
take this folder as it is (`__tests__/config/device-performance-module.test.ts` holds it to that).

| Part | What it does |
|---|---|
| `ios/`, `android/` | Take readings and append lines to a file. No arithmetic beyond that. |
| `src/recorder.ts` | One session: a sample every 2 s and at every change of screen |
| `src/scenario.ts` | Sends the steps of a scenario, round and round, until the time is up |
| `src/commands.ts` | How a screen answers a step: `usePerfCommand('reader-next', …)` |
| `src/link.ts` | Reads `?perf=<scenario>&perfMinutes=<n>&perfId=<id>` off the opening link |

## Using it in another app

1. Copy this folder to `<app>/modules/device-performance` and rebuild the native app.
2. Write a hook like `grow-with-freya/hooks/use-performance-run.ts`. Gate it on a test build.
3. Answer commands with `usePerfCommand`, and list the scenarios that send them.
4. Add `tools/perf/apps/<app>.json`.

An app that is not made with Expo can still use `tools/perf`: write the same file, answer the same
link, and put the file at `Documents/perf/<id>.jsonl` (iOS) or `files/perf/<id>.jsonl` in the app's
external folder (Android).

## The file

One JSON object per line: a `start`, then `sample`s and `event`s, then an `end`. The types are in
`tools/perf/lib/session.ts`. A reading the device cannot give is `null`, never a guess. A file with
no `end` means the app died during the run.

## What the figures do and do not see

- **Frames** are timed on the main thread. `hitchMs` is how late frames arrived against when the
  system said they were due, so it means the same at 60 Hz and 120 Hz. Work the GPU or iOS's own
  render server does too slowly is **not** seen here. Use Instruments' Animation Hitches for that.
- **JS blocked** is how late a 100 ms timer fires on the JavaScript thread. Up to two frames late is ignored:
  React Native fires timers on a frame, so a healthy app is always a little late.
- **Launch** runs from the process starting to the splash leaving home, so it includes the splash animation.
  `launchKind` says how the app opened (`full` or `quick` here): `compare` gives no verdict on launch time when the kinds differ.
- **Memory** is the footprint iOS judges the app by, and PSS on Android. Do not compare the two.
- **CPU** is per core, so 200% is two busy cores.
- **Heat** is the state the system reports. Neither platform gives an app a CPU temperature.
- **Battery** moves in whole steps, so it needs a long run, unplugged.
