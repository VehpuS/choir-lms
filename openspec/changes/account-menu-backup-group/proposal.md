## Why

With Google Drive connected the account menu has eight buttons at one level, and three of them (`Back up library`, `Restore from backup`, `Import shared library`) are used rarely. On a short phone the last two buttons, `Settings` and `Privacy`, are out of view until the menu is scrolled.

The user asked (2026-12-29) for a submenu for the backup, import and export options, to reduce the number of top level items, and approved the mock.

## What Changes

- One `Back up and import` button takes the place of the three in the account menu. A chevron at its trailing edge says it opens a further level.
- Pressing it shows the three actions in the same card, under a back button and the title `Back up and import`. Their names, order and behavior do not change.
- The back button, Escape and the browser's or phone's Back return to the menu; from there they close it, as today. The menu always opens at its top level.
- The help text and the README say where the actions are now.

## Capabilities

### New Capabilities

- `account-menu`: how the account menu groups the library's backup and import actions.

## Impact

- `src/app/auth/google-drive/components/drive-session-menu/` (the card and its second level).
- `OutlinedActionButton` gets an optional trailing icon; it and `SurfaceIconButton` accept a `ref`, and `useFocusOnMount` can be turned off, so focus follows the levels.
- `src/config/agent-docs/content.ts` and the files generated from it.
- Browser scenarios that start a backup, restore or import, and a new one for the menu.
