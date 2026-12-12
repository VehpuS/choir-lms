# Spike 1.3: beat trackers on the choir's tracks

Throwaway harness for `openspec/changes/track-lead-in` task 1.3. Not part of the build.

Setup, in a scratch folder outside the repo:

    npm i realtime-bpm-analyzer@6.3.1 web-audio-beat-detector@8.2.39 music-tempo@1.0.3
    cp -r node_modules/web-audio-beat-detector-worker/build/es2019/helpers wabd
    sed -i -E "s#(from '\./[a-z-]+)'#\1.js'#" wabd/*.js && echo '{"type":"module"}' > wabd/package.json

Copy these scripts next to `wabd/`, put the 17 tracks from `sample-tracks.md` in a folder as `01.mp3` … `17.mp3` (13 to 15 are `.m4a`), and run (needs `ffmpeg`):

    node run.mjs <tracks folder> 30   # writes results-30s.json
    node phase.mjs <tracks folder>    # phase error against the first onset

`truth.json` holds the reference tempos (from the choir's MIDI and MuseScore files). `results-30s.json` is the run from 2026-12-12, without the onset envelopes.
