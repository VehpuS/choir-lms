Numbers in brackets are the findings in [findings.md](../ready-for-testers/findings.md).

## 1. Sliders and handles

- [ ] 1.1 [41] Move the key handling and value text of `accessible-slider` into a hook, and use it on the seek bar (`components/playback-waveform/index.tsx`), with specs for the steps and the value text
- [ ] 1.2 [42] The same for the intro and punch handles (`waveform-handle.tsx`), the loop editor's waveform, the piano's size and the microphone's minimum volume (`pitch-level-meter.tsx`)
- [ ] 1.3 Browser scenario: seek, move a loop end and change the piano's size with the keyboard only

## 2. The player and names

- [ ] 2.1 [34] The full player as a dialog: focus goes in and comes back, the page behind is out of reach, Escape closes it
- [ ] 2.2 [34] Names for the unnamed buttons, and headings for the screen and sheet titles
- [ ] 2.3 [34] Spoken labels read well: the pitch button's label ends with two full stops today (`shaping-surface-model.ts`, line 339)

## 3. Dragging

- [ ] 3.1 [40] `touch-action: none` on `components/drag-handle.tsx` and `waveform-handle.tsx`
- [ ] 3.2 [40] Save the order when a drag is interrupted (`use-drag-reorder.ts`), with specs for the playlist, the queue, `My parts` and the search sources
- [ ] 3.3 [40] Stop the two Settings lists from scrolling during a drag, as the playlist and the queue do

## 4. Contrast and text size

- [x] 4.1 [43] Mock two outline strengths
- [ ] 4.6 [43] Moshe picks one, before 4.2
- [ ] 4.2 [43] Outline tokens for controls at 3:1 or more, with a spec that computes the contrast of the theme's pairs
- [ ] 4.3 [44] Dimmed rows without opacity on their text (`files-explorer-list.tsx`, line 212, and the rows that copy it), after `ready-for-testers` section 3
- [ ] 4.4 [45] A type scale that starts at 11 and follows the browser's text size, and the rows that must grow with it
- [ ] 4.5 [45] Walk through the main tasks at 200% text and at 200% zoom, and add what breaks here

## 5. Design notes

- [ ] 5.1 [50] `docs/design-context.md`: dark only (a light theme would be a change of its own), and the new sections that the design skills read: kinds of text, ranges of content, and words (the words come from `clearer-library`)
- [ ] 5.2 [50] Moshe: who uses the app and how it should feel, the two TODOs at the top of that file

## 6. Verify

- [ ] 6.1 Moshe, on his iPhone: VoiceOver through play, seek, loop and a playlist; drag rows in a long playlist; the phone's text size at its largest
- [ ] 6.2 `lint`, `test`, the typechecks, and the full browser matrix
