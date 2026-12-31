# Tasks: agent access

Each stage is one or more pull requests. A stage starts when Moshe has approved it.

## 0. Settle the plan before building

- [x] 0.1 All three stages are planned (Moshe, 2026-12-29)
- [x] 0.2 Google sign-in is invite-only now and will open once the app is ready (Moshe, 2026-12-29); written into Decision 4
- [x] 0.3 Moshe answered the open questions (2026-12-29); see "Settled questions" in `design.md`
- [x] 0.4 The answers are in the design, specs and tasks, and his words in `docs/agent-experience.md`
- [x] 0.5 Moshe approves the plan and says which stages to build: "Merge and build stage 1" (2026-12-29)

## 1. Stage 1: find and read

- [x] 1.1 Fix what misleads coding agents: `CLAUDE.md`'s "one-subtask-at-a-time … with review checkpoints"; the README's moved link to `save-blocked-sheet-music-links-to-drive/design.md`, its `add-mobile-rehearsal-player` example, "does not include offline playback" and the `Status` section; say in `AGENTS.md` which Node version CI uses and how to install the `openspec` command
- [x] 1.2 An MIT `LICENSE` file, matching `package.json`. The copyright line carries the name on his commits; he confirms it in the pull request
- [x] 1.3 `src/config/agent-docs/content.ts` with the app's facts, the site's address as one constant and `DRIVE_ACCESS = 'invite-only'`; specs tie the facts to the code they repeat (Decisions 2 and 4)
- [x] 1.4 `tools/agent-docs/generate.ts` writes `llms.txt`, `about.md`, `use.md`, `agents.md`, `privacy.md` and `sitemap.xml` into `public/`; an Nx target runs it; a spec fails when a file is stale, a link does not resolve, or a file that names the app leaves out the limited access
- [x] 1.5 Moshe reads the privacy page (`privacy.html`, the same words as `privacy.md`) before it is published, since it speaks for him: what stays on the device, what goes to Google Drive, LRCLIB, YouTube and Spotify and when, the hour-long Drive token, GitHub's logs. Shown to him on 2026-12-29, before "Merge all three"
- [x] 1.6 Browser scenario first, failing: with JavaScript off, the page says what the app does, at 390 × 844, 844 × 390 and 1440 × 900, with no sideways scroll
- [x] 1.7 The generated block in `public/index.html`: the page in `#root`, its styles from the theme, `WebApplication` structured data, links to the sitemap, catalog, `llms.txt` and markdown pages; extend `web-entry-html.spec.ts`; check the block is gone once the app runs and no policy violation is reported
- [x] 1.8 `ai-catalog.json` and `agent-root/`: the catalog entry with the limited access, and the robots block that closes `/choir-lms/` to training crawlers (Decision 5a); check each crawler on its owner's page and the catalog's fields against the current ARD release when writing them
- [x] 1.9 `AGENTS.md`, `CLAUDE.md` and the README: the source file, the command, which files are generated, and that a user-visible feature updates `content.ts`
- [x] 1.10 After deploy: fetch each file from the live site and check its status and content type
- [x] 1.11 Pull request to `VehpuS/singing-synthesis`: `check-discovery.mjs` takes the crawlers a site closes, and accepts a site with no skill yet; its fixtures cover both
- [x] 1.12 Pull request to `VehpuS/VehpuS.github.io`, after 1.10 and 1.11: add the site to `sites.json`, say "invite-only for now" and correct the "no account" text, and pin the new check. The live page needed one more fix to the check, for link tags split over several lines (singing-synthesis PR 162)
- [x] 1.13 The discovery check after each deploy and daily, at the same pinned commit (Decision 11)
- [x] 1.14 Moshe's changes after seeing mocks of the pull request ("Make both"): the calm first screen while the app loads, and `privacy.html` as a formatted page; the browser scenario covers both at the three sizes (Decision 3)
- [x] 1.15 `Privacy` in the account menu, under `Settings` (Moshe, 2026-12-29: "Do both"), with the menu scrolling above the dock on short phones; Google's data policy asks for the policy to be prominent in the app itself. The page links YouTube's terms and Google's privacy policy, which YouTube's developer rules ask for

## 2. Stage 2: prepare a library

- [x] 2.1 With Moshe signed in: put a hand-written `choir-lms-share-…json` in his Drive and open `Import shared library`. This also settles task 10.00 of `library-bundle-share-backup`; if the file is not listed, do that fix first (done 2026-12-29: Moshe imported a file from his Drive that another app put there)
- [x] 2.2 The bundle parser counts details dropped inside a kept entry (markers, lyrics, sheet music, links, intros), and the import preview shows them; specs first, then a browser scenario (`library-file-import.scenario.ts`, with 2.4)
- [x] 2.3 `library-file.md` and its example, generated with the other pages; a spec parses the example with nothing dropped and proves each field listed as required
- [x] 2.4 Browser scenario: a file written from the page's example alone, with no app property, is listed, previewed and imported from the mock Drive
- [x] 2.5 `From this device` on the `Import shared library` sheet, also with no Drive session: the file is read on the device, previewed and added like one from Drive, never offered as a replacement. Web first; the native build leaves the choice out. Mock the sheet's two states for Moshe before building. Specs, and a browser scenario with a file of YouTube tracks while signed out
- [x] 2.6 The skill `skills/choir-lms/SKILL.md` (Decisions 6 to 8), generated, saying invite-only in its description, with its versioned copy, its index entry and the version spec; the host picks the entry up on its next build
- [x] 2.7 Try the skill: give an agent the skill and a made-up repertoire list, and check the file it writes parses with nothing dropped. Tried twice on 2026-12-29 with a made-up set of three songs: both files parsed with nothing dropped, and what the first trial had to guess (what a YouTube track takes, ids in links, adding something later) is now in the text

## 3. Stage 3: tools in the page

- [x] 3.1 Recheck WebMCP: which API browsers ship, who calls page tools, whether `use-webmcp-tool` follows it and how it reports errors. Update Decisions 9 and 10 and ask Moshe about the dependency
- [x] 3.2 A stub for specs and scenarios; the two permissions with their sheet and the `Agent tools` page in Settings (mock first); `find_items` and `get_playback`; nothing registers or logs where the browser has no WebMCP
- [x] 3.3 `play_items` and `control_playback`, including a blocked start and no Drive session
- [x] 3.4 `create_loop`, `add_markers`, `create_playlist` and `add_to_playlist`, each entry checked before anything changes
- [x] 3.5 Browser scenario: an agent finds a track, makes a loop, adds it to a playlist and plays it, with each permission asked once and each step visible on screen; refusing changes leaves looking allowed
- [x] 3.6 List the tools in `agents.md` and the skill from their definitions, as a new skill version

## 4. Checks for Moshe

- [ ] 4.1 Ask an assistant that has not seen the app what Choir LMS does, giving it only the address
- [ ] 4.2 Reload the app on a phone with a slow connection: the short page reads well and gives way without a jump
- [ ] 4.3 Ask an agent with your Drive connected to prepare a real concert folder, and import it
- [ ] 4.4 After Stage 3: ask a browser agent for a loop and a playlist, and watch the app follow

## 5. Follow-ups

Ideas found while planning. None is needed for the stages above.

- [x] 5.1 Move `skills-lock.json` to the next VehpuS/skills version once its PR 7 merges. Two Copilot findings on PR 180 are fixed only there: `check-scenarios.mjs` counts tests in comments and misses `skip` and `todo` options, and `openspec-incremental-implementation` commits before the checkpoint asks. Its `web-runtime-debugging` and `ci-workflow-maintenance` can then replace this repository's copies
- [ ] 5.2 The general "no AI training" preference in robots.txt, once the IETF draft settles (Decision 5a)
- [ ] 5.3 A link that opens `Import shared library`, so an agent can hand over one address
- [ ] 5.4 A small demo library with audio that needs no sign-in, so a visitor or an agent can try the app
- [ ] 5.5 A JSON Schema for the library file, if a validator is ever a dependency
- [ ] 5.6 A WebMCP origin trial token, agent store listings, and a hosted readiness score (each needs an account or a third party; Moshe's choice)
- [ ] 5.7 An OpenSpec change for the open release: which Drive access to ask for, Google's review, and whether an own domain is needed (Moshe said yes to planning it separately; not part of this change)
- [ ] 5.8 Say how to ask for an invite, or that it isn't possible: both trials of the skill (2.7) ended there. Moshe's choice
- [ ] 5.9 Count the voices a mix loses in an import. The parser drops one whose track is missing without counting it when two others are left
- [ ] 5.10 A `playlist` filter for `find_items`, so an agent can read what a playlist holds, and the markers of a track in its answers
