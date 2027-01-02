# Craft checks

Checks with a clear answer, for the dimensions where judgment alone tends to drift. The design context's agreed rules win where they differ. Use the sections that match what you are auditing.

## Type

- Running text is about 45 to 75 characters wide. Lists, tables and controls may be denser or wider.
- Body text on the web is 16 px or more; 14 px only for secondary text. iOS Safari zooms the page when an input's text is under 16 px.
- Each role (title, body, label, metadata) has one size and weight on every screen, and neighbouring roles are far enough apart to tell at a glance.
- App screens use fixed type sizes; text that scales with the window suits pages that persuade.
- Light text on a dark background needs a little more line height, and sometimes a heavier weight.
- Headings wrap evenly (`text-wrap: balance`); no manual line break that only works at one width.
- Numbers that change in place or line up in columns use tabular figures.

## Space and grouping

- Space inside a group is clearly smaller than space between groups, and a heading sits closer to what it introduces than to what came before.
- Spacing groups things first; a border or card comes only when space is not enough. No cards inside cards.
- Values come from the project's scale. Icons and text that are mathematically centered but look off get a small optical correction, after looking at the render.
- Menus and popovers are not clipped by a scrolling or `overflow: hidden` parent.

## Color

- Contrast is measured for text (4.5:1), large text (3:1), and icons, control borders and focus rings (3:1), in every state and both themes.
- Accent color marks actions, selection and state. If it also decorates, it stops meaning anything.
- On a colored surface, secondary text is a shade of that surface or its text color, not plain gray.
- Dark mode is designed: raised surfaces are lighter, and contrast is checked again. It is not the light theme inverted.

## Motion

- Every animation answers an action, shows a change of state, or shows where something went. Otherwise it is a candidate for removal.
- About 100 to 150 ms for feedback, 150 to 300 ms for a state change, up to 500 ms for a sheet or screen. Leaving is faster than arriving.
- People can act before an animation ends, and a second tap midway does the right thing.
- A hover effect does not move the element out from under the pointer or push its neighbours; move something inside it.
- Content is visible without its entrance animation, so a failed script does not leave a blank screen.
- With reduced motion, large movement goes away but the feedback stays, as a fade or color change. Switching all animation off can hide that something happened.

## Dragging and touch

For sliders, faders, splitters, reorder handles and sideways scrolling strips, on a touch screen:

- The drag completes, and does not scroll the page on the way.
- A swipe along the page that happens to start on the control scrolls the page and changes nothing.
- After an interruption (a second finger, a system gesture, leaving the window, release outside the control), nothing stays stuck and the next drag works. In code, look for `pointercancel` and `lostpointercapture` handling and a `touch-action` value on the drag surface.
- There is another way to do it: a tap, buttons, arrow keys or a number field.

## Content extremes

Use the design context's **Content ranges**.

- Long names wrap or truncate on purpose, and the full text is reachable. One long word does not widen the page.
- Zero, one and very many items all look intended. Long lists stay fast.
- Text has room to grow by a third or more in translation; no fixed widths on buttons and labels.
- In right-to-left text the layout mirrors, directional icons flip, and media transport controls and numbers do not. Mixed-direction names (a Latin title in a Hebrew list) keep their punctuation in place; `dir="auto"` or `<bdi>` handles user content.
- Dates, numbers and plurals come from the locale, not from string building.
- A failed or slow request keeps what the user typed, and a double tap does not submit twice.

## Words

- A button says what happens ("Delete recording"), not "OK" or "Submit". A confirmation repeats that verb on its button.
- One term per concept, from the design context's **Words** table.
- An error says what failed, why if it is known, and what to do next. No bare codes, no blame, no jokes about lost work.
- Empty states differ by cause: nothing yet, nothing matches the filter, no permission, failed to load. Each offers its own next step.
- While loading, say what is being done ("Saving the recording"), and show a percentage only when it is real.
- Labels stay visible while typing; a placeholder is an example, not a label.
- If the heading already says it, the sentence under it says something new or goes.
