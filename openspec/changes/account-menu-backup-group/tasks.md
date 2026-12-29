## 1. Menu

- [x] 1.1 `Back up and import` in place of the three buttons, and the second level in the same card, with a component spec
  - `drive-session-menu-bundle-group.tsx`; `OutlinedActionButton` gets `trailingIcon`.
- [x] 1.2 Escape and Back go up one level at a time; focus follows the levels
- [x] 1.3 Help text (`agent-docs/content.ts`, regenerated) and README

## 2. Verify

- [x] 2.1 Browser scenarios: `account-menu.scenario.ts` on a short phone; backup, restore and import scenarios open the group first (`openBackUpAndImport`)
- [x] 2.2 `lint`, `test` and the typechecks locally, and the browser tests in CI
- [ ] 2.3 Moshe tries it on his phone after the deploy: in, back, the phone's Back gesture, and one of the actions
