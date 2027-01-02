# Using Choir LMS

Connecting Google Drive is invite-only for now: Google signs in only the accounts the owner has invited. Without an invite you can still use YouTube videos as tracks, with loops, markers and playlists, and no account.

1. Open https://vehpus.github.io/choir-lms/.
2. For a YouTube video, open `Library`, then `Files`, press the add button and choose `Add from YouTube`. Paste the link of one video.
3. For audio on Google Drive, open `Add` and press `Connect Google Drive`. Sign in with Google, find a track and save it to the library.
4. Press a track to play it. Speed, pitch, repeat and shuffle are on the playback screen.
5. Choose `Make loop` in the menu of a track to save the part you want to repeat.
6. Choose `Create playlist` in the add menu of `Files`, then `Add to playlist` in the menu of a track or a loop.
7. `Lyrics`, `Sheet music` and `Markers` are in the menu of every track. For a score with no track, open `Library`, then `Sheet music`, and press `Add sheet music`; `Copy to library` there copies one that is only on a track, and `Add to tracks` puts a library score on tracks. To write on a score, open it and press `Annotate`; the marks show on that score wherever it is opened. `Save a copy with marks`, under `More for marks` or in the options of a library score, makes a PDF or a picture to print or send.
8. The piano, pitch detection and recording are under `Practice tools`. With a score open and nothing playing, the piano and pitch detection are buttons beside it.
9. To move a library to another device or share it, open `Back up and import` in the account menu and use `Back up library` and `Import shared library`. A backup is saved in Google Drive. An import comes from Drive, or with `From this device` from a library file you saved, which needs no account.

## What it can't do

- There is no server, no API and no account of its own: everything happens in the browser tab.
- The library lives in one browser. Another browser, or an agent in a browser of its own, sees an empty one.
- Speed works for YouTube videos in the steps YouTube offers. Pitch, the waveform, recording and offline use do not work for them.
- PDF scores are shown as pages. Parts can be chosen only in MusicXML and MIDI files. Marks on sheet music are not written into the score file (a saved copy with marks is a new file, made of pictures of the pages), and do not sync between devices except through a backup.
- Nothing is downloaded from YouTube or Spotify.
- The iOS and Android apps are not published. The web app can be added to the home screen.
