# Spike 1.1: lead-in join timing on web

A standalone test page for `openspec/changes/track-lead-in` task 1.1. It plays a 4-click lead-in from Web Audio, starts a click track on the next beat, records the output, and reports how far the track's first click is from where it should be.

It compares:

- **Route:** `native` (the media element plays on its own, as the app does at 0 semitones) and `routed` (through `createMediaElementSource`, as after pitch is used).
- **Join method:** `scheduled` (`play()` at the end of the lead-in) and `early-muted` (start 1 s early, muted, correct the position with a short rate change, unmute on the beat).
- **Speed:** 1×, 0.7×, 1.3×. **Loading:** an element already loaded at the trim point, or a fresh element made when the lead-in starts.

## Run it

    git fetch origin && git checkout spike/track-lead-in
    cd spike/track-lead-in/lead-in-timing
    python3 -m http.server 8080

Desktop (Chrome, Safari, Firefox, one at a time): open http://localhost:8080, use speakers rather than headphones, allow the microphone, press **Run all**, then **Copy results**.

iPhone (same Wi-Fi): open `http://<your Mac's IP>:8080` (on a Mac, `ipconfig getifaddr en0` prints it). Turn the silent switch off. The microphone needs https, so untick it: only the `routed` rows get numbers there. Then run Test B (playlist with the screen locked) for each route and method, listening for 4 high clicks and then low clicks on the same beat.

The pass mark from the design is within about 20 ms. A steady offset with little spread can be corrected with a fixed number; spread cannot.

`make-tracks.sh` rebuilds the test tracks with ffmpeg.
