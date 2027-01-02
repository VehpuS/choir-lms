# About Choir LMS

Choir LMS is a rehearsal player for choir singers. It turns the practice tracks a choir already shares on Google Drive, and videos on YouTube, into a personal library: loop the hard bars, slow them down, line tracks up in playlists, and read the score or the lyrics while you sing.

It is a free web app for phones and computers. Your library is kept in your browser, and the audio stays where it is: on your choir's Drive or on YouTube.

## Who can use it

Connecting Google Drive is invite-only for now: Google signs in only the accounts the owner has invited. Without an invite you can still use YouTube videos as tracks, with loops, markers and playlists, and no account.

## What it does

- Plays audio files (MP3, M4A, WAV, FLAC, OGG) from Google Drive, and YouTube videos in YouTube's own player.
- Saves named loops between two points of a track, and named markers to jump to.
- Plays tracks and loops in playlists and a queue, with repeat and shuffle.
- Changes speed without changing pitch, and pitch without changing speed (Drive audio).
- Shows lyrics and sheet music (PDF, MusicXML, MIDI) while a track plays.
- Takes marks on sheet music: highlights, drawing, lines, hairpins, breath marks, accents, text notes and comments, kept on the device beside the score.
- Keeps scores in the library on their own, and opens them with the piano and pitch detection and no track.
- Combines one track per voice into a mix where each voice can be muted or made louder.
- Has a piano, pitch detection and recording over a track, for practising.
- Keeps Drive audio offline on the device, and backs up or shares a library as a file on Drive.

## What it can't do

- There is no server, no API and no account of its own: everything happens in the browser tab.
- The library lives in one browser. Another browser, or an agent in a browser of its own, sees an empty one.
- Speed works for YouTube videos in the steps YouTube offers. Pitch, the waveform, recording and offline use do not work for them.
- PDF scores are shown as pages. Parts can be chosen only in MusicXML and MIDI files. Marks on sheet music are not written into the score file (a saved copy with marks is a new file, made of pictures of the pages), and do not sync between devices except through a backup.
- Nothing is downloaded from YouTube or Spotify.
- The iOS and Android apps are not published. The web app can be added to the home screen.

## Privacy

Your library, lyrics and recordings are kept in your browser. The app has no server, no analytics and no cookies of its own; it talks to Google Drive, YouTube, Spotify or a lyrics service only when you use them. [More about privacy](https://vehpus.github.io/choir-lms/privacy.md).

## What it needs

A recent browser with JavaScript and Web Audio.

## Source

[Source code](https://github.com/VehpuS/choir-lms) on GitHub, under the [MIT License](https://github.com/VehpuS/choir-lms/blob/main/LICENSE).
