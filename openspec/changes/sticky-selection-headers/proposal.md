## Why

Since `sticky-files-selection-controls`, the Library's `Files` view keeps its folder row (back, folder name, select control) and selection bar at the top while its list scrolls. Every other scrolling list with a select control lets them scroll away: browsing Google Drive in Add, and the Library's Tracks, YouTube, Loops, Playlists and Recordings views, an open playlist and an open tag. Moving between them, the same controls stay in one place and vanish in the next.

The user asked (2026-12-31): "There is a ui inconsistency between library and drive navigation - folder navigation and selection toggles don't 'stick'", and "I meant in Drive - library files view works. Other views (ie tracks) don't either".

## What Changes

- **Drive (Add):** the folder row (back, folder name, `Search results`, select control) and, while selecting, the selection bar pin under the Add header once the list scrolls past them, as in `Files`.
- **Library:** the heading row with the select control and, while selecting, the selection bar pin under the Library header in Tracks, YouTube, Loops, Playlists, Recordings (with its sort chips), an open playlist and an open tag.
- In Drive the selection bar moves up to sit right under the folder row and breadcrumb, where `Files` has it, instead of under the status card and the search summary. Pinned, it leaves out its standing hint ("Selected folders include everything inside them…") to keep the strip short; the hint stays at the top of the list.

## Capabilities

### Modified Capabilities

- `multi-selection`: the select control and selection bar stay in reach while scrolling in every list, not only `Files`.

## Impact

- `components/sticky-header/`: a store per screen, given by `StickyHeaderProvider`, in place of one for the whole app; a slot pins its own content when no other form is given.
- `screens/add/add-scroll-view.tsx` (new) hosts the pinned header for Add; the lists above wrap their header row in `StickyHeaderSlot`.
- No new dependency and no change to stored data. Folder and item pickers, and the offline files view, already keep these controls outside their scrolling list.
