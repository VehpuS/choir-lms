## Why

Bugs that only show on a phone, such as audio that turns thin on Bluetooth earbuds (`clear-playback-while-listening`), are debugged from what a person hears and a few screenshots. What is missing is the order and timing of what the app did around the moment: which audio session type was set and why, when the microphone opened, which player had the track, when the page was hidden, when an earbud connected. Spike tools for the lead-in (`track-lead-in`) already show how useful a timestamped log with a Save button is, but they are throw-away pages, not part of the app.

## What Changes

A debug log built into the web app, off by default, that any area of the code can write to:

- **A timestamped buffer** of events (`area`, `event`, small JSON data), kept to a fixed size, written only while recording is on, and kept on the device across a reload so a log survives the app being closed by the system.
- **Settings > Debug log**: a switch to record, `Download log` and `Copy log`, `Clear log`, and the number of events held.
- **Marks while recording**: a small bar on every screen with `Sound is thin` and `Sound is clear` (and a free `Mark`), so what a person hears is on the same timeline as what the app did.
- **A dump** with a header (user agent, display mode, language, the audio session type, audio contexts and their rates, the input and output devices the browser lists) and the events.
- **Always captured while recording**: page errors and unhandled rejections, page visibility and lifecycle (hidden, shown, frozen, resumed), device changes, and a once-a-second sample of the audio state when it changed.
- **Audio instrumentation** for the playback quality bug: audio session type changes with the reason, the microphone opening and closing with its track settings, the player a track is on and each hand-over with what the rule saw, preparing and fallbacks, audio context states, and the media element's events.

What it never holds: audio, track or file names, or anything typed by the person. Items are identified by their opaque library ids.

## Capabilities

### New Capabilities

- `in-app-debug-log`: record, mark, download and copy a timestamped log of what the app did, for bug reports.

## Impact

- `packages/mobile-rehearsal-player/src/app/components/debug-log/` (the buffer, storage, watchers, dump, share and the mark bar), `screens/settings/` (the category and page), and one-line writes in the audio session arbiter, the microphone source, the listening hand-over and loads, the Media Session and the media element watcher.
- The page watchers are web only. On native the log records what areas write, and `Share log` (the system share sheet) and `Copy log` take it off the phone (tasks F2).
- Drive and library events: the sign-in, Drive loads, adding Drive files to the library and keeping files offline (tasks F1).
- No new dependencies.
