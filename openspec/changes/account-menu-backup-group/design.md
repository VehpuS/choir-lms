## Context

The account menu is a card anchored under the header's account button, not a bottom sheet. Mock: [account-menu.html](mockups/account-menu.html).

## Decisions

1. **The card swaps its content; nothing else opens.** The Sheet music and Original recording sheets already go one level deeper this way, and close to their first level before closing. Two alternatives were set aside: expanding the three in place makes the menu longer than it was while it is open, and a bottom sheet opens far from the button on a desktop.
2. **The second level is its own dismiss layer** (`useEscapeToDismiss`), stacked on the menu's. Escape, the browser's Back and Android's back button therefore go up one level at a time with no extra logic.
3. **The level lives in the card's own state**, and the card unmounts when the menu closes, so the menu always opens at its top level.
4. **Focus follows the levels:** to the back button on the way in, and to `Back up and import` on the way back, so keyboard and screen reader users are not dropped on the page behind.
5. **The back button is the square one from the Files folder header**, and the title takes the place of the Drive status, which is not needed while choosing one of the three.

## Risks

- One more tap for backup, restore and import. They are rare, and the group's name holds two of the three verbs.
