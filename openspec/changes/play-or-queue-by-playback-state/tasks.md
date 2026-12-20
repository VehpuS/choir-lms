## 1. Row menus

- [ ] 1.1 Recents: leave out `Play next`, `Add to queue` and `Queue playlist` while nothing plays (`overflow-actions.ts`, playlist menu), with specs
- [ ] 1.2 Recording row menu: leave out `Play next` and `Add to queue` while nothing plays, with specs
- [ ] 1.3 Confirm the Library row menus (track, loop, composite, Files links) already leave them out, with a spec per resolver

## 2. Bulk Play

- [ ] 2.1 Bulk resolution and assembly: `Play` in place of the pair while nothing plays, with specs
- [ ] 2.2 `useBulkPlaybackActions` and the selection services: run `Play` (choices, expansion, new queue, confirmation), wired in every Library selection surface
- [ ] 2.3 Recordings bulk model and selection: `Play` while nothing plays, with specs

## 3. Verify

- [ ] 3.1 Browser scenarios: bulk `Play` from the Tracks view while nothing plays, then the pair while playing; Recents menu without the pair while nothing plays
- [ ] 3.2 Run `lint`, `test`, `typecheck` for `mobile-rehearsal-player` and the browser tests
