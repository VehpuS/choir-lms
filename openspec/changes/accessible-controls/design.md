## Context

Mocks: [accessible-controls.html](mockups/accessible-controls.html).

Contrast was computed from `utils/theme.ts` (the WCAG AA line is 4.5:1 for text and 3:1 for the parts of a control that one must see):

| Color                      | Against the background | Against a card |
| -------------------------- | ---------------------- | -------------- |
| Muted text                 | 6.08                   | 5.25           |
| Faint text                 | 5.71                   | 4.93           |
| Accent                     | 5.45                   | 4.71           |
| Button outline             | 1.55                   |                |
| Chip outline               | 1.46                   |                |
| Divider                    | 1.76                   |                |
| Muted text on a dimmed row | 2.74                   |                |
| Error text on a dimmed row | 3.09                   |                |

react-native-web passes `accessibilityRole="adjustable"` on as a slider but ignores `accessibilityActions`, so on the web each of these needs its own key handling. `components/accessible-slider` has it, and the volume and speed sliders use it.

## Decisions

1. **One slider behavior.** The key handling and the value text of `accessible-slider` move into a hook that the seek bar and every handle use. Left and right move by a small step, Page Up and Page Down by a large one, and Home and End go to the ends. The value is read as a time (`1 minute 20 of 4 minutes`), a size or a level.
2. **The seek bar's steps** are 5 seconds and 30 seconds. Seeking starts when the key is let go, so holding it does not reload the song at every step.
3. **No shortcuts for the whole page yet.** The computer keyboard already plays the piano, and Space on a focused button presses it. Space for play and pause is worth a change of its own.
4. **The player uses the modal surface the sheets use** (`modal-surface-base`), which already holds focus, returns it and closes on Escape. The mini-player and the tabs are inert while it is open. Nothing may cover a playing YouTube video, so the player keeps its own video slot.
5. **Drag handles get `touch-action: none`** through `continuousInteractionGuardStyle`, like the seek bar. When the browser takes the touch away in the middle of a drag, the order shown is saved, as if the finger had been lifted: the rows are already where the person put them.
6. **Outlines.** New tokens for the outline of a control (at least 3:1) and for decoration (as today). Only controls change, so the calm look of the cards stays. A dimmed row dims its icon and its play button, and its text uses the faint text color instead of an opacity.
7. **Text size.** The type scale in `utils/theme.ts` starts at 11 and is written in `rem` on the web, so that the browser's text size works. Fixed heights that hold text become minimum heights; that is the larger part of the work.

## Risks

- Stronger outlines change the look of every screen. Mock two strengths for Moshe to pick before the change.
- Larger text breaks tight rows first: tab labels, pitch labels and the view strip. Check at 200% with the walkthrough from `design-audit`.
