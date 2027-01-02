## Why

Moshe asked (2027-01-02) for a thorough review of the app before sending it to more testers, and for every finding to be planned in OpenSpec. The review read the code, measured slow parts, walked the live app on phone and desktop sizes, and tried it with real Google Drive files. It found 50 problems. [findings.md](findings.md) lists all of them, how each was confirmed, and which change and task plans it.

This change holds the 13 that a new tester is likely to meet in the first days, or that can cost them work: getting connected, finding shared songs, coming back after an hour, and trusting that what they made is kept.

The app is solid once someone is signed in and has songs saved. Browsing, saving and playing real Drive songs was quick, and the score viewer, marks, piano and full player held up. This change keeps those as they are.

## What Changes

- **Connecting:** `Add` and an empty library offer `Connect`. A sign-in that fails, is not invited, or leaves the Drive box unticked says so and offers the next step.
- **Shared songs:** searching `Shared with you` looks inside shared folders, and searching `My Drive` includes files that other people own in the user's folders.
- **After the hour:** Files, composites and loops treat an ended Drive session the way Tracks does: one banner, quiet rows, and a tap that signs in and plays.
- **Names and details stay:** a renamed song keeps its name, intro and original recording links while its Drive folder is open.
- **Library search** matches the words in any order and ignores accents.
- **Messages** float above the dock, never push the list, name the real reason, and can be closed.
- **The Tracks view** says something when only YouTube songs are saved.
- **Nothing is lost quietly:** recordings and score marks recover from a closed storage connection, edits made during an import are kept, and the app warns that the browser may delete the library.
- **New versions:** an app left open while a new version is released still opens sheet music, or asks for a reload, instead of calling the file unreadable.
- **Reporting a problem:** a crash screen with `Reload`, a version line, and `Report a problem` in Settings.

## Capabilities

### New Capabilities

- `app-reliability`: what the web app does when its storage connection closes, a screen crashes, a new version replaces the one that is open, or the browser may delete the library.

### Modified Capabilities

- `mobile-practice-library`: where `Connect` is offered, how a sign-in that did not finish is explained, what a shared search covers, and how every Library view treats an ended session.
- `mobile-library-organization`: a song's own details survive a Drive refresh, library search matches words in any order, the Tracks view's empty state, and edits made during an import.
- `mobile-rehearsal-player-usability`: where the message after a save shows.

## Impact

- `packages/google-drive/src/lib/`: `drive-file-queries.ts`, `google-drive-core.ts`.
- `packages/mobile-rehearsal-player/src/app/`: `auth/google-drive/`, `library/drive/`, `library/saved-rehearsal-library/`, `library/search/`, `library/components/saved-rehearsal-library-section/`, `library/composite/list/`, `library/storage/` and the four stores that should use it, `library/sheet-music/viewer/`, `screens/settings/`, `screens/add/`, and the app's top level.
- No change to the stored library format. No new dependency expected.
- Google Cloud: the name on Google's consent page is set there, by Moshe (task 1.5).
- Related changes: [protect-saved-library](../protect-saved-library/proposal.md), [faster-app](../faster-app/proposal.md), [clearer-library](../clearer-library/proposal.md), [accessible-controls](../accessible-controls/proposal.md).
