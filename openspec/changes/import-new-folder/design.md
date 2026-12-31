## Context

Mock: [import-new-folder.html](mockups/import-new-folder.html), with three designs for the Drive review. The user chose **A, the fixed summary**; B (a popup from an icon) and C (a short review that opens the folder picker) are kept there as the alternatives.

## Decisions

1. **The folder browser is the screen, not a section of it.** The destination is the one thing the review always needs a decision on, and only a full-height list gives the same picture as the Move sheet. The other parts are a check on that decision, so they sit behind the summary bar.
2. **The details take the folders' place; they do not push them.** A bar that expands in place would move `New folder` and `Import here` under the finger. The bar and everything under it keep their position, and the folder browser keeps its folder and search while covered. Escape and the browser's Back close the details first.
3. **`New folder` closes the details**, because the card that names the folder says which folder it goes in and the list shows it.
4. **Two layouts, chosen in `review-layout-model.ts`.** The shell has no class for a wide desktop window (`compact` covers it), and adding one would change every screen. The review reads the shell's class for a phone on its side and the window's width (900 and up) for the rest, in one tested function.
5. **On a phone on its side the naming card scrolls with the rows**, because the window is too short for both. It depends on the layout class and not on the window's height: a soft keyboard changes the height, and moving the card then would take the focus from the field being typed in.
6. **The last counts stay, dimmed, while a change is planned.** `Preserve structure` / `Flatten` sit right under them and would otherwise jump each time they are pressed.
7. **Bundle imports create the folder through the repository**, not through the Files screen's state, which they do not have. The naming rules and messages are shared with Files. The screens reload afterwards, and a failed reload does not undo a saved folder.
8. **The note names the import's own folder.** `A new folder is created here.` right above a `New folder` button would read as a description of that button. The name comes from the planner, for the folder shown, so it matches what the import makes (`… Copy` included).

## Risks

- The selected items are one press away on a phone instead of at the top. The bar says how many there are, and they were just chosen on the screen before.
