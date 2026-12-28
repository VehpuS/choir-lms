## Status

**Plan settled, waiting for the go-ahead (2026-12-29). Nothing here is built.** Moshe wants all three stages planned, and answered the open questions; they are in [design.md](design.md#settled-questions). Each stage is merged on its own.

## Why

Moshe asked (2026-12-28) to "start exploring and planning an Openspec to address agent experience in the app using the new skill". The `agent-experience` skill looks at a project the way an agent meets it: can it find the app, read about it, use it, and work on its code. The full assessment is in [docs/agent-experience.md](../../../docs/agent-experience.md). In short:

- **An agent that fetches the site learns one sentence.** Without JavaScript, `https://vehpus.github.io/choir-lms/` is a title, a description and "You need to enable JavaScript to run this app". There is no `llms.txt`, markdown page, sitemap, structured data or privacy page.
- **The host's agent files leave the app out.** `vehpus.github.io` already has a robots.txt, an agent catalog, a skills index and an `llms.txt`, built from pieces each site publishes. Only Score Singer publishes any. The host's homepage lists Choir LMS and says every project "can be read without running JavaScript", which is not true of this one.
- **There is already a safe way for an agent to do real work, but it is not documented for agents.** `Import shared library` reads a JSON file from the user's Drive, previews it, and only ever adds to the library. The app also finds such a file by its name alone, so an agent that can write to the user's Drive can prepare folders, loops, markers and playlists for a concert, and the singer decides in the app whether to take them. Today the format is written down only in the code.
- **An agent in the user's browser has only the screen.** The controls are well labelled, so clicking works, but "make a loop of bars 13 to 20 and put it in Thursday's playlist" is dozens of clicks and drags.
- **A coding agent meets a few wrong turns.** `CLAUDE.md` still tells it to stop for review after every subtask, which `AGENTS.md` no longer does. The README links a moved design document, names an archived change in an example command, and says the repository "is still in early setup".

## What Changes

### Stage 1: agents can find and read the app

- `public/index.html` carries a short, real page inside `#root` (what the app does, what it needs, how to start, privacy, links), which React replaces when the app starts, and a schema.org `WebApplication` block.
- `llms.txt`, `about.md`, `use.md`, `agents.md`, `privacy.md` and `sitemap.xml` are served under `/choir-lms/`, with this site's agent catalog.
- All of that text comes from one source file; a test fails when a generated file is stale.
- The site publishes its pieces for the host's root files, and `VehpuS/VehpuS.github.io` lists it now, as limited access: connecting Google Drive is invite-only until the open release. That repository's own text changes too, because it says nothing on the host needs an account.
- Search engines and assistants may read the pages. Crawlers that collect text for AI training are asked not to.
- The repository gets the MIT `LICENSE` file its `package.json` already names.
- The wrong turns for coding agents are fixed.

### Stage 2: agents can prepare a library

- The shared-library file format is documented for agents (`library-file.md`, with a small example), and tests keep the page true to the parser.
- `Import shared library` can also read a file from the device, with or without a Drive session, so any assistant can hand one over.
- The import preview counts markers, lyrics, sheet music links and other details it could not read. Today they vanish without a word.
- An Agent Skill, `choir-lms`, tells an agent how to prepare such a file, how to use the app in the user's own browser, and what to leave to the user.

### Stage 3: tools in the page (WebMCP)

- In a browser that offers WebMCP, the page offers eight tools that do what the controls do: look through the library, see and control playback, play or queue items, make a loop, add markers, and make or extend a playlist.
- The app asks the user before an agent can use them, separately for looking and for adding, with a switch in Settings.
- Nothing that deletes, replaces, shares, uploads, records or signs in is offered.
- Elsewhere nothing changes.

### Not included

- Anything that needs a server: a remote MCP server, an API, agent sign-in or payments. The app is a static site and stays one.
- A local MCP server or command-line tool. The library lives in the browser, so such a program could only write the same file Stage 2 documents, which an agent can do without it.
- A WebMCP origin trial token, agent store listings and a hosted readiness score. Each needs an account or a third-party service, so each is Moshe's choice (Follow-ups).
- The open release itself, which gets its own change.
- Native iOS and Android.

## Capabilities

### New Capabilities

- `agent-discovery`: what an agent or crawler can learn about the app without running it, and where each file is served.
- `agent-library-files`: how an agent prepares tracks, loops, markers and playlists as a file the user imports, and the skill that explains it.
- `agent-tools`: the tools the page offers a browser agent, and what they never do.

### Modified Capabilities

None. `library-bundle-share-backup` is still an active change, so what Stage 2 asks of the import preview is written under `agent-library-files`; whichever change is archived second merges the two.

## Impact

- **App:** `public/index.html` and new files in `public/`; Stage 2 touches the bundle parser (`packages/audio-library-models`) and the import preview; Stage 3 adds a web-only host beside the others in `app-router.tsx`. A person sees the short page only while the app loads.
- **Build:** a generator under `tools/agent-docs/`. The files it writes are committed, so the export and the deploy workflow do not change.
- **Workflows:** a discovery check after each deploy and daily.
- **Other repositories:** in Stage 1, one pull request to `VehpuS/VehpuS.github.io`, and one to `VehpuS/singing-synthesis` for the check both sites share.
- **Dependencies:** none in Stages 1 and 2. Stage 3 adds `use-webmcp-tool` (Apache-2.0), with Moshe's yes.
