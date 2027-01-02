Numbers in brackets are the findings in [findings.md](../ready-for-testers/findings.md).

## 1. Playback

- [ ] 1.1 [13] Add the review's measuring script as a test tool, with its numbers for 30 and 300 songs
- [ ] 1.2 [13] Move the play position into its own store and read it only where it is shown
- [ ] 1.3 [13] Memoize the library rows and check that a position update draws none of them
- [ ] 1.4 [13] Trial of windowed lists with the sticky headers, then apply the one that works to Files, Tracks, Add and Recordings
- [ ] 1.5 [13] Record the new numbers in `design.md`, and a check in the tests that fails when a position update draws a library row

## 2. First start

- [ ] 2.1 [16] Load rarely opened screens on first use, after `ready-for-testers` 6.2
- [ ] 2.2 [16] Load the piano's sounds when the piano or a score is opened, keeping the unlock step for iPhone
- [ ] 2.3 [16] A size check in CI for the code that loads before the Library shows

## 3. Imports

- [ ] 3.1 [17] Save an import once per batch, in the queue from `ready-for-testers` 5.3, with progress still shown per song

## 4. Starting without a connection

- [ ] 4.1 [18] A service worker for the app's own files, with the update rule in design decision 5
- [ ] 4.2 [18] The signed-out and offline start: the library opens, songs kept offline play, and the banner says that there is no connection
- [ ] 4.3 [18] A switch that removes the service worker, and a try on a test address before the live one
- [ ] 4.4 [18] Browser scenarios: start offline after one visit, and a new release while the app is open

## 5. Dependency updates

- [ ] 5.1 [49] Bring in the five open Dependabot pull requests, one at a time, after Moshe's yes for each or for all
- [ ] 5.2 [49] Move `jest-expo` to the development dependencies
- [ ] 5.3 [49] Go through the alerts that are left: update, replace, or write down why one does not reach a user
- [ ] 5.4 [49] Check that Dependabot groups the small updates, so they do not pile up again

## 6. Verify

- [ ] 6.1 Moshe: play with a few hundred songs on an older phone, and open the Home Screen app in flight mode
- [ ] 6.2 `lint`, `test`, the typechecks, the browser tests, and the full browser matrix for sections 2 and 4
