## Context

`sticky-files-selection-controls` built `StickyHeaderSlot` (in the list), `StickyHeaderHost` (over the `ScrollView`'s top edge) and `useStickyHeaderTracking`, sharing one module-level store because `Files` was the only user. The Library and Add screens stay mounted together, so a second screen needs its own store.

## Decisions

1. **A store per scrolling screen.** `useStickyHeaderTracking` makes the store and the screen passes it down with `StickyHeaderProvider`. A slot with no provider above it stays in its list, so a list can also be shown on a screen that does not pin.
2. **One slot per screen at a time.** The Library shows one list with a select control at a time (a view, an open playlist, an open tag, a track's loops), so the lists wrap their own header rather than the screen choosing.
3. **Pin the row as it is.** `pinned` is optional: these rows are short, so they pin unchanged. `Files` and Drive leave their breadcrumb in the list; Drive also leaves its standing hint. `Play all` and `Shuffle` scroll away.
4. **Drive's selection bar joins the folder row.** It sat under the status card and search summary, which must not pin. Moving it up lets one slot hold both, in the order `Files` has.
5. **Add's list is its own component.** The import review replaces Add's list, which then comes back at the top. Keeping the tracking with the list makes it start again at the top too.
6. **The offset is read from the element on web.** Drive swaps a long folder for a short one in place, and the browser moves the scroll before its scroll event arrives. A measurement taken in between would place the slot wrongly and pin it late. `resolveCurrentScrollOffsetY` asks the scroll element where there is one; native keeps the last event's offset.
7. **The pinned strip is as wide as the list.** It covers the scroll gutter too, so a selected row's accent mark does not show beside it.
