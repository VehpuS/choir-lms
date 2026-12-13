## Why

`nocturne-visual-system-and-playback-shaping` shipped the Nocturne visual system, real-audio waveforms and playback shaping, verified on web. Native iOS and Android were deliberately out of scope (decided 2026-10-02 and 2026-10-06), which left several native-only items. They are tracked here so that change can be archived without losing them.

## What Changes

- Native waveform peaks: native shows the neutral flat band today because it has no decoder. Choose between a native decoder module, a JS-only partial MP3 envelope, or a server step, after a spike.
- Peak storage on device: confirm the AsyncStorage budget, eviction and quota-error behavior once native has an extractor.
- Native offline audio and score storage (moved 2026-10-27 from `offline-audio-caching`): the native `AudioStore`, `react-native-track-player` playing from local files, and the on-device checks of the offline UX.
- Semitone pitch on native: web has independent pitch through a SoundTouch worklet; native shows the inert fallback (`canShapePitch`) until a native pitch path exists.
- Native pitch detection (moved from `pitch-detection`): microphone capture on iOS and Android behind the existing `PcmSource` seam, so the monitor strip, the Pitch view, the Settings page, the detected piano key and the score marks work on native. The web pipeline, store and views are shared and already built; native needs a capture source, permission strings, and coexistence with `react-native-track-player`.
- Native composite tracks (moved from `composite-tracks`): a native multi-stem engine behind the existing player seam, a native prepared-stem store, a native file save for the mix export, and the device checks. The engine and the prepared-stem store are web-only in `composite-tracks`; the record, the mix model, the offline renderer and the Library surfaces are shared.
- Native track lead-in (from `track-lead-in`): the count, starting tone and trim before a track or loop on iOS and Android, the punch pre-roll's count-in, and online tempo lookup without the web's CORS limits.

## Impact

Not scheduled. Design and spec deltas are to be written when native becomes a priority target. See `tasks.md` for the full notes carried over from the original items.
