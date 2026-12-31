## 1. Folder picker in a screen

- [x] 1.1 Share the making of a folder between the picker sheet and the embedded picker (`use-new-folder-actions.ts`); a failure of any kind keeps the typed name and says why
- [x] 1.2 `EmbeddedFolderPicker` fills its container, offers `New folder`, and takes a bar under the rows and a cover over them, with specs

## 2. Drive import review

- [x] 2.1 Summary bar and details, with specs for the one-line summary and the layouts
- [x] 2.2 The folder browser as the screen, `New folder`, and `Import here`

## 3. Shared library, device file and backup imports

- [x] 3.1 `createLibraryFolder`, shared by Files and the bundle imports
- [x] 3.2 `New folder` in the destination step, with specs
- [x] 3.3 The note names the import's own folder, from the planner

## 4. Verify

- [x] 4.1 Browser scenarios: `drive-import` (bar, details, New folder, desktop, phone on its side), `drive-import-staged-folder`, `restore-import` (New folder), and the others that use `Import here`
- [x] 4.2 `lint`, `test` and the typechecks locally
- [ ] 4.3 The browser tests in CI
- [ ] 4.4 Moshe tries both on his phone after the deploy, with the keyboard open while naming a folder

## Follow-ups

- [ ] F.1 A new composite's `Save in` is its own flat list of folders with no `New folder` (`library/composite/create/save-in-model.ts`). Use the shared picker there.
- [ ] F.2 When a folder cannot be made for another reason than its name, the message says `could not be created in the current library files location`, which reads oddly in a picker.
- [ ] F.3 Turning the phone rebuilds every screen, because the shell wraps its column only on its side (`mobile-shell/index.tsx`). The Drive import review then opens at the staged or last import folder again, with the folder structure back at its default, as it did before this change. Keep the wrapper in both layouts so nothing is rebuilt, and check the layers above the content.
