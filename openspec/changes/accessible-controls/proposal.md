## Why

The review before new testers ([findings.md](../ready-for-testers/findings.md)) checked the app against WCAG 2.2 AA, which `docs/design-context.md` names as its target, with the accessibility and design skills. Text colors, touch targets, sheets and the visible focus ring do well. These parts shut someone out or make a control hard to use:

- The seek bar cannot be moved from a keyboard and says nothing to a screen reader (finding 41). Only the 15-second buttons work.
- The handles for the intro, loop ends, punch in and out, the piano's size and the microphone's minimum volume say they are sliders, but have no value and do not answer to keys (finding 42).
- The full player is not a dialog, so a screen reader still reaches the page behind it, and some buttons and headings have no name (finding 34).
- Dragging a row may scroll the page instead, and a drag that the phone interrupts shows an order that was never saved (finding 40).
- Outlines of buttons, chips and fields are too faint (finding 43), and dimmed rows are too dim to read (finding 44).
- The smallest labels are 9.5 and 10 px, and the app does not follow the phone's text size (finding 45).

## What Changes

- Every slider and handle has a name, a value and arrow keys, built on the slider the app already has (`components/accessible-slider`).
- The full player is a dialog, and the parts without a name get one.
- Drag handles claim the touch, and an interrupted drag is saved or put back.
- Outlines reach 3:1 and dimmed text 4.5:1 against the background.
- No text under 11 px, and sizes that follow the browser's text size.
- `docs/design-context.md` says what is true today: the app is dark only, and it gets the sections that the updated design skills read (finding 50).

## Capabilities

### Modified Capabilities

- `mobile-rehearsal-player-usability`: sliders and handles, the player as a dialog, and dragging.
- `mobile-rehearsal-player-ui`: contrast and text size.

## Impact

- `packages/mobile-rehearsal-player/src/app/`: `components/accessible-slider/`, `components/playback-waveform/`, `components/drag-handle.tsx`, `components/reorderable-list/`, `library/loops/components/loop-editor/`, `library/piano/components/piano-overlay/`, `library/pitch/components/pitch-view/`, `routing/playback/`, `routing/queue/`, `screens/settings/`, `utils/theme.ts`.
- `docs/design-context.md`.
- The theme changes touch every screen, so they need the full browser matrix.
