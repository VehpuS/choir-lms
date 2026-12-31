## 1. Pinned header

- [x] 1.1 `components/sticky-header/`: a store per screen (`StickyHeaderProvider`), `pinned` optional, the strip covers the gutter, the web offset read from the element
  - Specs: two mounted screens stay apart, a slot pins its own content, a slot without a screen stays in place, the offset rule.
- [x] 1.2 Add: `AddScrollView` hosts it; `DriveDiscoveryPanel` pins the folder row and selection bar
- [x] 1.3 Library: Tracks and YouTube, Loops, Playlists, Recordings, playlist detail and tag detail pin their header row and selection bar

## 2. Verify

- [x] 2.1 Browser scenario `sticky-selection-headers.scenario.ts`: each list above mid scroll, Drive folders opened and left mid scroll, changing tabs, phone and desktop widths
- [x] 2.2 `lint`, `test` and `typecheck` for `mobile-rehearsal-player`
- [ ] 2.3 On a phone (Moshe): Drive and Tracks, scroll down a long list, select, `Select all`, `Cancel`, and go back a folder from the pinned row
