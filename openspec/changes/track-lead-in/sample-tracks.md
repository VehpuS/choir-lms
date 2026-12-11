# Sample tracks for spikes 1.2 and 1.3

Real choir material for the tempo spikes, chosen with the user on 2026-12-11. The audio stays in the user's Google Drive and is not committed. Search Drive by the exact file name; the paths say where each file sits. Drive file ids are left out because this repository is public.

Paths start at `Musical Projects` unless they say otherwise. `Radio-Video` is `A Capella Arrangements › Radio-Video - 2022`.

## Spike 1.3: audio for local analysis

Rows marked **known tempo** have a click or a score to measure against.

### With drums or a full band

| #   | File name                                                                                                     | Where                                                                        | Notes                                                         |
| --- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | `Orphaned Land - All Is One (Deluxe Edition) - 01 All Is One.mp3`                                             | `Hellscore › Shows › 2026-12-09 - אור-פנד-לנד › Louis`                       | Album track. Metal with choir. Also a good tags test for 1.2. |
| 2   | `GLORYHAMMER - Starfighters Of Leuchars (Official Video) Napalm Records.mp3`                                  | `Hellscore › … › 261015 - Starfighters of Leuchars › RAW Material`           | Power metal, fast.                                            |
| 3   | `Starfighters chorus choir only.mp3`                                                                          | Same folder as 2                                                             | The choir alone on the same song, so it is checked against 2. |
| 4   | `Original Song - Snow (Hey Oh) - Red Hot Chilli Peppers.mp3`                                                  | `A Capella Arrangements › Snow (Hey Oh) 2022 › V1`                           | Rock.                                                         |
| 5   | `Loser, Baby - Hazbin Hotel.mp3`                                                                              | `Broadway with a Twist`                                                      | Musical theatre with a band.                                  |
| 6   | `Ellington, Duke -  Caravan (Ella Fitzgerald version) - backing track with metronom - Eduard Timershin 2.mp3` | `Voice Development › סמסטר 3 - פיתוח קול קלאסי` (outside `Musical Projects`) | Jazz with a metronome. **Known tempo.**                       |

### Piano only, or rendered from a score

| #   | File name                                    | Where                                                         | Notes                                                                                                 |
| --- | -------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 7   | `Radio_Video_-_A_Capella - V7.0 - Piano.mp3` | `Radio-Video › V7 › Piano Guides`                             | Piano render. **Known tempo** from `Radio_Video_-_A_Capella - V7.0.mid` in `Radio-Video › V7 › MIDI`. |
| 8   | `When I'm Sixty Four - New Musescore.mp3`    | `A Capella Arrangements › When I’m 64 › AI Choir › CantAI`    | MuseScore render. **Known tempo** from `When I'm Sixty Four - New Musescore.mscz` two folders up.     |
| 9   | `משה - Ici-bas! - Fauré - F# minor.mp3`      | `Voice Development › Semester 2` (outside `Musical Projects`) | Classical voice and piano, free in tempo. A hard case.                                                |
| 10  | `Nothing Left to Lose (karaoke).mp3`         | `Broadway with a Twist`                                       | Karaoke backing. Not yet checked whether it is piano or orchestra.                                    |

### A cappella

| #   | File name                                              | Where                                                  | Notes                                                         |
| --- | ------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------- |
| 11  | `All - Recorded.mp3`                                   | `Radio-Video › V7 › Combined Guides › Without Beatbox` | Recorded voices, no beatbox.                                  |
| 12  | `All - Recorded.mp3`                                   | `Radio-Video › V7 › Combined Guides`                   | Recorded voices with beatbox as the only percussion.          |
| 13  | `All voices, no piano (short).m4a`                     | `A Capella Arrangements › Snow (Hey Oh) 2022 › V1`     | Voices only.                                                  |
| 14  | `The Cave Y - A Capella AUDIO-2024-04-11-19-12-48.m4a` | `… › Orphaned Land › The cave`                         | A real choir recording.                                       |
| 15  | `Radio video choir buildup.m4a`                        | `… › 2024-07 - Hellscore final rehearsal 23-24 season` | Live rehearsal recording.                                     |
| 16  | `Moshe_Radio_Video_Click.mp3`                          | `Radio-Video › V7 › Recorded Guides › Previews`        | Recorded guide with a click. **Known tempo.**                 |
| 17  | `L01 - Intro - All.mp3`                                | `Radio-Video › V7 › Practice Loops`                    | A short loop, for analysis that starts at a loop's `startMs`. |

## Spike 1.2: names for the online lookup

Songs the choir works on, as title and original artist. The arrangements' part files are named after the song plus a part label (for example `Christmas Truce Post-Chorus BAR.mp3`, `Radio_Video_-_A_Capella - V7.0-Alto.mp3`), so they also test the file name clean-up in Decision 5.

- Radio/Video (System of a Down)
- Snow (Hey Oh) (Red Hot Chili Peppers)
- Killing in the Name (Rage Against the Machine)
- Du Hast (Rammstein)
- The Hell Song (Sum 41)
- Do the Evolution (Pearl Jam)
- When I'm Sixty-Four (The Beatles)
- Can't Help Falling in Love (Elvis Presley)
- Christmas Truce, To Hell and Back, The Last Stand (Sabaton)
- All Is One, The Cave (Orphaned Land)
- Starfighters of Leuchars (Gloryhammer)
- Loser, Baby and More Than Anything (Hazbin Hotel)
- Stolas Sings (Helluva Boss)
- Nothing Left to Lose (Tangled: The Series)

## Tags in the 1.3 files

Read with `ffprobe` on 2026-12-11. No file has a BPM tag, so every tempo has to come from analysis, a lookup or the user.

| #   | Title tag                                                             | Artist tag            | Other tags                                              | Format, length       |
| --- | --------------------------------------------------------------------- | --------------------- | ------------------------------------------------------- | -------------------- |
| 1   | All Is One                                                            | Orphaned Land         | Album All Is One (Deluxe Edition), track 1, 2013, cover | MP3, 4:30            |
| 2   | none                                                                  | none                  | Encoder only (downloaded video)                         | MP3, 4:57            |
| 3   | none                                                                  | none                  | none                                                    | MP3, 0:33            |
| 4   | Snow ((Hey Oh))                                                       | Red Hot Chili Peppers | Album Stadium Arcadium, track 2, 2006, lyrics, cover    | MP3, 5:35            |
| 5   | none                                                                  | none                  | Encoder only (downloaded video)                         | MP3, 3:03            |
| 6   | Ellington, Duke - Caravan (Ella Fitzgerald version) - backing track … | Eduard Timershin      | The artist is the uploader, not the performer           | MP3, 4:00            |
| 7   | none                                                                  | none                  | none                                                    | MP3, 3:52            |
| 8   | none                                                                  | none                  | none                                                    | MP3, 2:45            |
| 9   | Ici-bas! - Fauré - accompaniment in F# minor                          | Classical Song Tracks | The artist is the uploader, not the composer            | MP3, 1:58            |
| 10  | none                                                                  | none                  | none                                                    | MP3, 3:31            |
| 11  | none                                                                  | none                  | GarageBand export                                       | MP3, 3:49            |
| 12  | none                                                                  | none                  | none                                                    | MP3, 3:44            |
| 13  | none                                                                  | none                  | none; an M4A file even though Drive lists it as MP3     | AAC in M4A, 2:48     |
| 14  | none                                                                  | none                  | Android phone recording, mono                           | AAC in 3GP/M4A, 7:24 |
| 15  | Radio video choir buildup                                             | none                  | iPhone Voice Memos recording, mono                      | AAC in M4A, 2:17     |
| 16  | Moshe_Radio_Video_Click                                               | none                  | Year 2026, track 1                                      | MP3, 3:52            |
| 17  | none                                                                  | none                  | GarageBand export                                       | MP3, 0:14            |

What this means for 1.2: only 2 of the 17 files carry a usable title and artist (1 and 4). Two more name an uploader as the artist (6 and 9), so the lookup should not trust an artist tag on its own. For the rest, the query has to come from the file name or the folder name, so the file-name clean-up in Decision 5 carries most of the matching.
