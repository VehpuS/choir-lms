# Tasks: agent access

Each stage is one or more pull requests. A stage starts when Moshe has approved it.

## 0. Decisions before building

- [ ] 0.1 Moshe approves Stages 1 and 2, and says whether Stage 3 is wanted now, later or not at all (design, Decision 9)
- [ ] 0.2 Moshe says whether Google sign-in is open to everyone or to invited accounts (Decision 4); the public text is written from the answer
- [ ] 0.3 Moshe confirms the crawler rule: all allowed, as for Score Singer, or no AI training crawlers (Decision 5)
- [ ] 0.4 Record the answers, in his words, in `docs/agent-experience.md`

## 1. Stage 1: find and read

- [ ] 1.1 Fix what misleads coding agents: `CLAUDE.md`'s "one-subtask-at-a-time … with review checkpoints"; the README's moved link to `save-blocked-sheet-music-links-to-drive/design.md`, its `add-mobile-rehearsal-player` example, "does not include offline playback" and the `Status` section; say in `AGENTS.md` which Node version CI uses and how to install the `openspec` command
- [ ] 1.2 `tools/agent-docs/content.ts` with the app's facts, and specs tying them to the code they repeat (Decision 2)
- [ ] 1.3 `tools/agent-docs/generate.ts` writes `llms.txt`, `about.md`, `use.md`, `agents.md`, `privacy.md` and `sitemap.xml` into `public/`; an Nx target runs it; a spec fails when a file is stale or a link does not resolve
- [ ] 1.4 Moshe reads `privacy.md` before it is published, since it speaks for him: what stays on the device, what goes to Google Drive, LRCLIB, YouTube and Spotify and when, the hour-long Drive token, GitHub's logs
- [ ] 1.5 Browser scenario first, failing: with JavaScript off, the page says what the app does, at 390 × 844, 844 × 390 and 1440 × 900, with no sideways scroll
- [ ] 1.6 The generated block in `public/index.html`: the page in `#root`, its styles from the theme, `WebApplication` structured data, links to the sitemap, catalog, `llms.txt` and markdown pages; extend `web-entry-html.spec.ts` and `web-document-metadata`; check the block is gone once the app runs and no policy violation is reported
- [ ] 1.7 `ai-catalog.json` and `agent-root/` (robots block, catalog entry); check the field names against the current ARD release when writing them
- [ ] 1.8 `AGENTS.md`, `CLAUDE.md` and the README: the source file, the command, which files are generated, and that a user-visible feature updates `content.ts`
- [ ] 1.9 After deploy: fetch each file from the live site and check its status and content type

## 2. Stage 2: prepare a library

- [ ] 2.1 With Moshe signed in: put a hand-written `choir-lms-share-…json` in his Drive and open `Import shared library`. This also settles task 10.00 of `library-bundle-share-backup`; if the file is not listed, do that fix first
- [ ] 2.2 The bundle parser counts details dropped inside a kept entry (markers, lyrics, sheet music, links, intros), and the import preview shows them; specs first, then extend `restore-import.scenario.ts`
- [ ] 2.3 `library-file.md` and its example, generated with the other pages; a spec parses the example with nothing dropped and proves each field listed as required
- [ ] 2.4 Browser scenario: a file written from the page's example alone, with no app property, is listed, previewed and imported from the mock Drive
- [ ] 2.5 The skill `skills/choir-lms/SKILL.md` (Decisions 6 to 8), generated, with its versioned copy, its index entry and the version spec
- [ ] 2.6 Try the skill: give an agent the skill and a made-up repertoire list, and check the file it writes parses with nothing dropped
- [ ] 2.7 Pull request to `VehpuS/VehpuS.github.io`: add the site to `sites.json` and correct the "no account" text there; merge after this site's pieces are live
- [ ] 2.8 The discovery check after each deploy and daily, at a pinned commit of Score Singer's script (Decision 11)

## 3. Stage 3: tools in the page (only if approved in 0.1)

- [ ] 3.1 Recheck WebMCP: which API browsers ship, who calls page tools, whether `use-webmcp-tool` follows it and how it reports errors. Update Decisions 9 and 10 and ask Moshe about the dependency
- [ ] 3.2 A stub for specs and scenarios; `find_items` and `get_playback`; nothing registers or logs where the browser has no WebMCP
- [ ] 3.3 `play_items` and `control_playback`, including a blocked start and no Drive session
- [ ] 3.4 `create_loop`, `add_markers`, `create_playlist` and `add_to_playlist`, each entry checked before anything changes
- [ ] 3.5 Browser scenario: an agent finds a track, makes a loop, adds it to a playlist and plays it, with each step visible on screen
- [ ] 3.6 List the tools in `agents.md` and the skill from their definitions, as a new skill version

## 4. Checks for Moshe

- [ ] 4.1 Ask an assistant that has not seen the app what Choir LMS does, giving it only the address
- [ ] 4.2 Reload the app on a phone with a slow connection: the short page reads well and gives way without a jump
- [ ] 4.3 Ask an agent with your Drive connected to prepare a real concert folder, and import it
- [ ] 4.4 If Stage 3 is built: ask a browser agent for a loop and a playlist, and watch the app follow

## 5. Follow-ups

Ideas found while planning. None is needed for the stages above.

- [ ] 5.1 Move `skills-lock.json` to the next VehpuS/skills version once its PR 7 merges. Two Copilot findings on PR 180 are fixed only there: `check-scenarios.mjs` counts tests in comments and misses `skip` and `todo` options, and `openspec-incremental-implementation` commits before the checkpoint asks. Its `web-runtime-debugging` and `ci-workflow-maintenance` can then replace this repository's copies
- [ ] 5.2 Import a library file straight from the device, for agents and people without Drive access to each other
- [ ] 5.3 A link that opens `Import shared library`, so an agent can hand over one address
- [ ] 5.4 A small demo library with audio that needs no sign-in, so a visitor or an agent can try the app
- [ ] 5.5 A JSON Schema for the library file, if a validator is ever a dependency
- [ ] 5.6 A `LICENSE` file. `package.json` says MIT, but the repository has no licence text, so others cannot be sure they may reuse the skill (Moshe's choice)
- [ ] 5.7 A WebMCP origin trial token, agent store listings, and a hosted readiness score (each needs an account or a third party; Moshe's choice)
