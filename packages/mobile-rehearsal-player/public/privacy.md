# Privacy

This page is about Choir LMS, the web app at https://vehpus.github.io/choir-lms/. Connecting Google Drive is invite-only for now.

Your library, lyrics and recordings are kept in your browser. The app has no server, no analytics and no cookies of its own; it talks to Google Drive, YouTube, Spotify or a lyrics service only when you use them.

## What stays on your device

- Your library: tracks, loops, markers, playlists, tags, lyrics and settings, in the browser's own storage.
- Your marks on sheet music: drawings, highlights, text notes and comments. They are never written into the score file.
- Audio you keep offline, and your recordings. The microphone is used only while you detect pitch or record, and the sound is processed on the device.
- The key Google gives the app when you sign in. It works for about an hour. `Forget session` in the account menu deletes it.
- A debug log, if you turn it on. It holds no audio and no track names, and leaves the device only when you copy or download it.
- Clearing the site's data in your browser deletes all of this.

## Google Drive

- The app asks Google for two permissions: to read the files in your Drive, and to create files and manage the ones it created.
- The first covers all of your Drive, because browsing folders and files shared with you needs it. The app uses it to list and search the folders you browse, to load the audio, scores and library files you choose, and to check that the files in your library can still be opened.
- Requests go straight from your browser to Google. Nothing passes through a server of this app.
- It writes to your Drive only for things you start or turn on: backups, shares, exported recordings and mixes, sheet music you save, and tracks you add from the device.
- A backup or a share file holds the names, loops, markers, playlists, lyrics and links in it, and your Google name and email address, so that whoever imports it knows who it is from. A backup also holds your marks on sheet music; a share holds them only if you choose that. Recordings are added only if you choose them. You decide in Drive who can open the file.
- You can take the permissions back at any time at https://myaccount.google.com/permissions.

## Other services, only when you use them

- LRCLIB (lrclib.net): `Look up` in the lyrics editor sends the title, the artist and the track length you see there.
- YouTube: adding a video sends its link to YouTube to read the title. Playing it loads YouTube's own player, from youtube.com and youtube-nocookie.com, under YouTube's terms (https://www.youtube.com/t/terms) and Google's privacy policy (https://policies.google.com/privacy).
- Spotify: `Listen` on a Spotify link to an original recording loads Spotify's own player.
- Links to scores and audio that you add yourself are loaded from the address you gave.
- AI agents: some browsers have one that can use the page you have open. It can use Choir LMS only after you allow it in the app, and then its maker receives what it asks for: names, folders, tags and times in your library, and what is playing. Lyrics, audio and your Google account are left out. `Agent tools` in Settings turns it off again.
- A search for lyrics or scores opens the search site you picked in a new tab, with the title and the artist.

## The site itself

- GitHub Pages serves the app and keeps its own server logs, such as visitors' IP addresses, under GitHub's privacy statement.
- Questions: open an issue at https://github.com/VehpuS/choir-lms/issues. Issues are public.
