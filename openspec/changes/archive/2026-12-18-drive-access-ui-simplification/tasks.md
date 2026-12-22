## 1. Mock

- [x] 1.1 Mock of the session banner and the row labels (`mock.html`, rendered as `mock.png` at 390pt)
- [x] 1.2 Mock approved

## 2. Build (issue #40, commit c95c7997)

- [x] 2.1 `getDriveSessionBannerCopy` and `getSourceAccessChip` in `library/drive/utils/drive-access-copy.ts`, with specs
- [x] 2.2 `DriveSessionBanner` in place of the summary card while the session is disconnected, with specs
- [x] 2.3 Dimmed Tracks rows with a cloud-slash icon; a tap starts reconnecting
- [x] 2.4 `AccessChip` on rows with a file-level reason, with specs. The needs-access label uses the warning glyph instead of the mock's lock, because the repo bans lock icons
- [x] 2.5 Browser scenarios `drive-access-banner` (expired session) and `drive-access-chips` (connected session)

## 3. Later refinement

- [x] 3.1 PR #87: a saved track whose audio is stored on the device stays playable and is not dimmed while the session is disconnected (`drive-expired-session-offline-playback` scenario). The mock still dims every row; the spec follows the app
