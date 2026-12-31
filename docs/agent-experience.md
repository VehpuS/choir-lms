# Agent experience

How AI agents find, read, use and work on this project, and what was decided. Kept by the `agent-experience` skill; edit it by hand too. The plan is [openspec/changes/agent-access](../openspec/changes/agent-access/proposal.md).

## The project

- **What it is:** a rehearsal player for choir singers: practice tracks from Google Drive and YouTube, with loops, markers, playlists, speed and pitch, lyrics and sheet music.
- **Served as:** a static web export on GitHub Pages at `https://vehpus.github.io/choir-lms/`, under a host shared with other projects. The native iOS and Android builds are not published.
- **Its agents:** crawlers and assistants asked about it; assistants with access to a singer's Drive; agents working in a singer's own browser; coding agents in this repository.
- **What makes it different:** Drive audio needs the user's own Google sign-in, and the library lives in the user's browser. An agent in a browser of its own sees an empty library.
- **Source of agent-facing text:** `packages/mobile-rehearsal-player/src/config/agent-docs/content.ts`, written out by `npm exec -- nx run mobile-rehearsal-player:agent-docs`.

## Decisions

One line each: the decision, the user's words, the date.

- Start: "start exploring and planning an Openspec to address agent experience in the app using the new skill" (Moshe, 2026-12-28).
- Scope: "I want to plan for all three support phases" (Moshe, 2026-12-29): pages agents can read, a library file and a skill, and tools in the page. Stage 1: "Merge and build stage 1" (Moshe, 2026-12-29); stages 2 and 3 wait for his word.
- Who can sign in with Google: "while the app is currently invite-only (test mode in Google Cloud), I do intend to release it openly once ready" (Moshe, 2026-12-29). The public pages say invite-only until then.
- Settle first: "Let’s discuss any open questions and document them in the plan before committing to it" (Moshe, 2026-12-29). All are answered; see the plan's [design](../openspec/changes/agent-access/design.md#settled-questions).
- Crawler policy: "No AI training. I don’t see the point. Especially if I have to rehost at some point." (Moshe, 2026-12-29). Search engines, AI search and assistants fetching for a user stay allowed.
- Root files: the existing `VehpuS/VehpuS.github.io` repository. "List now (make sure the docs indicates limited access at this stage)" (Moshe, 2026-12-29).
- Address: stays on `vehpus.github.io/choir-lms` for now; the open release may need an own domain (Moshe agreed, 2026-12-29).
- Library files can also be imported from the device (Moshe agreed, 2026-12-29).
- Tools in the page: the app asks on first use, once for looking and once for changing, with a switch in Settings (Moshe agreed, 2026-12-29).
- Licence: add an MIT `LICENSE` file (Moshe agreed, 2026-12-29).
- The open release gets its own OpenSpec change (Moshe agreed, 2026-12-29).
- Dependencies, accounts and tokens: none needed for the first two stages.
- Publishing (releases, store submissions, registry entries): nothing planned beyond the skill.

## Layers

Checked on: 2026-12-28. Maturity is from the skill's `references/layers.md`, with WebMCP, ARD and the skills index looked up again that day.

| Row            | Item                                          | Maturity                      | Fits                            | State                                                         | Notes                                                                                        |
| -------------- | --------------------------------------------- | ----------------------------- | ------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Find me        | robots.txt                                    | established                   | yes, at the host root           | in the repo, not listed yet                                   | The host adds the block once the site is in its `sites.json`                                 |
| Find me        | AI Catalog and ARD catalogs                   | early (ARD 1.0, Dec 17, 2026) | yes, listed from the host root  | in the repo, not listed yet                                   | The host's catalogs list only Score Singer                                                   |
| Find me        | Agent Skills index                            | early (draft 0.2.0)           | yes, at the host root           | planned                                                       | Needs the product skill first                                                                |
| Find me        | MCP Registry                                  | early                         | no: no package or remote server | left out                                                      |                                                                                              |
| Find me        | Agent stores                                  | established                   | yes, for a skill                | left out for now                                              | Submitting is Moshe's step                                                                   |
| Find me        | poppy.json                                    | speculative                   | yes, at the host root           | done by the host                                              | Covers every site on the host                                                                |
| Read me        | HTML readable without JavaScript              | established                   | yes                             | done                                                          | Shown while the app loads, below a calm first screen                                         |
| Read me        | schema.org JSON-LD                            | established                   | yes                             | done                                                          | `WebApplication`                                                                             |
| Read me        | Markdown pages                                | established practice          | yes                             | done                                                          | about, use, agents, privacy (also as a page for people)                                      |
| Read me        | llms.txt                                      | widely copied, rarely read    | yes                             | done                                                          |                                                                                              |
| Use me         | Library file written by an agent              | this app's own format         | yes                             | works in the code, undocumented, not proven on the real Drive | `Import shared library` previews it and only adds                                            |
| Use me         | Product skill                                 | established                   | yes                             | planned                                                       |                                                                                              |
| Use me         | Driving the screen                            | n/a                           | yes                             | works                                                         | Controls are named (`Play <track>`, `<track> options`); loops and markers take many steps    |
| Use me         | WebMCP tools                                  | early, API changing           | yes, not on iPhone              | built                                                         | Chrome origin trial; the draft is reported to have moved to `window.toolManager` in December |
| Use me         | Local MCP server or CLI                       | established                   | no: the library is in a browser | left out                                                      | It could only write the library file                                                         |
| Use me         | Remote MCP server, OpenAPI, NLWeb, A2A        | established or early          | no: no server                   | left out                                                      |                                                                                              |
| Trust me       | Bot authentication, OAuth for agents          | early or speculative          | no: no accounts of its own      | left out                                                      | The user signs in to Google themselves                                                       |
| Pay me         | Agent payment protocols                       | early or speculative          | no: nothing is sold             | left out                                                      |                                                                                              |
| Show me        | Host-drawn UI                                 | early                         | no: needs an MCP server         | left out                                                      |                                                                                              |
| Without a site | Registry, listing, CLI, library and extension | n/a                           | not applicable                  |                                                               | The project has a site and nothing to install                                                |
| Fix it         | Hosted readiness scorer                       | speculative                   | report only                     | not run                                                       | Sends the address to a third party, so only with Moshe's yes                                 |
| Fix it         | Own tests and discovery check                 | n/a                           | yes                             | done                                                          | Reuses the check in `VehpuS/singing-synthesis`, after each deploy and daily                  |

## The repository, for coding agents

Good: `AGENTS.md` and `CLAUDE.md` list real commands, single-test commands and the package map; browser scenarios run without a Google account; shared skills are pinned in `skills-lock.json`.

Fixed in stage 1: `CLAUDE.md` described a review loop that `AGENTS.md` had dropped, the README linked an archived design and said the app was in early setup, and nothing named the Node version, how to install `openspec`, or a licence file.

## Checks

- Commands: `npm exec -- nx run mobile-rehearsal-player:test-pattern -- --pattern='src/config/agent-docs/*.spec.ts'` (stale files, links, limited access, crawlers, facts against the code) and the `agent-page` browser scenario (the page without JavaScript).
- Hosted score: not run.
- Checks for a person: section 4 of the plan's tasks.
