---
name: agent-experience
description: Assess and improve a project's agent experience - how AI agents find it, read it without running it, use it through tools or a skill, and work on its code - then plan the fixes that fit how it is deployed. Use when the user asks to make a project agent-ready or agent-friendly, to audit or score its agent experience (AX), to add llms.txt, markdown pages, structured data, robots or catalog files, an Agent Skill, WebMCP tools, an MCP server or a store listing, when a readiness scorer flags something, or when an agent struggled to use or change the project.
metadata:
  version: "1.1.0"
  source: https://github.com/VehpuS/skills
---

# Agent experience

Agent experience is what an agent gets when it reaches a project: a crawler fetching the page, an assistant reading the docs, a browsing agent driving the UI, a coding agent changing the repo. Assess it the way an agent meets it, decide with the user what fits the project, then build the pieces with checks that keep them true.

The project facts come from the project, not from this skill: its `CLAUDE.md` or `AGENTS.md`, its deploy workflow and its code. The choices made along the way go in the project's agent experience context file (below), so the next session doesn't ask again.

## The context file

Look for `agent-experience.md` at the repo root or under `docs/`, and read it first. It holds what an earlier session found and what the user chose. If there is none, start one from [`templates/agent-experience.md`](templates/agent-experience.md) during the assessment, and link it from the project's `CLAUDE.md` or `AGENTS.md`, whichever it uses. Record each decision with the user's words and the date. Never record a choice the user didn't make.

## 1. Assess

Start from what an agent actually receives, not from the source tree.

1. **Shape of the project.** What it is, who its agents are (crawlers, assistants answering questions about it, agents operating it, coding agents), and how it is served: a static build, a server, an extension, a CLI, a library. Note the host and path. A site under a subpath (`host/app/`) can't serve root-only files itself.
2. **Fetch it like an agent.** For a project with a site, fetch the live page without running JavaScript and read what is left. Then fetch `/robots.txt` and `/.well-known/` at the host root, `llms.txt`, the sitemap and any markdown pages, and look for structured data, a published skill, tools in the page, an MCP server or an API description. A project without a site (a CLI, an extension, a library) has none of these: look instead at what an agent installing or calling it gets, as [Projects without a site](references/layers.md#projects-without-a-site) lists, and mark the site-only items not applicable rather than missing. A project with both, such as an extension with a homepage, gets both looks.
3. **Go row by row** through the layers in [`references/layers.md`](references/layers.md): Find me, Read me, Use me, Trust me, Pay me, Show me, Fix it. For each item write its maturity (established, early or speculative), whether it fits how the project is served (or not applicable), and what exists today, in the context file's table. These protocols change month to month, so recheck the maturity of anything early or speculative on the web before recommending it, and date what you found.
4. **A hosted score is a second opinion.** A readiness scorer (for example `npx ax audit`) is useful for spotting gaps, but it scores the whole host, runs on a third party's service with rate limits, and can't see what isn't on its one page. Run it only with the user's yes, since it sends the URL to that service. Read why it failed a check before acting on it: a missing homepage at the host root, tools that only appear after a click, or a tool definition built from spread data can each cost points without any real problem for agents.
5. **The repo side.** Can a coding agent find the commands, run the checks and tell generated files from hand-written ones? Check that `CLAUDE.md` matches the code as it is now. An instruction file written ahead of the code, or copied from another project, misleads more than a missing one.

Report the assessment as a short table of what exists, what's missing and what fits, then your suggested order. Each item names its cost: a file, a build step, a dependency, a second repo, a package to publish, an account, a server.

## 2. Decide with the user

These are the user's choices. Ask, with a recommendation, and record the answer in the context file:

- **Scope.** Whether to stay within the current deploy (no backend, no package) or take on something new. A local MCP server or CLI needs no server of ours and can run from a checkout or a standalone binary, but it is still a second program to maintain; publishing it as a package or in a registry is a further, optional step. Say so before planning one.
- **Crawler policy.** Whether AI training crawlers are allowed or only search and agent fetchers.
- **Root files.** Where robots and `/.well-known/` files live for a subpath site: nowhere, a host-root repo shared with other sites, or a custom domain.
- **New dependencies, accounts, tokens and secrets,** such as a WebMCP origin trial token, a store listing, an npm or registry account, or a token that lets one repo trigger another's build.
- **Anything that publishes:** a release, a store submission, a registry entry. Submitting to a store is the user's step; prepare everything up to it.

Leave out what needs something the project doesn't have (accounts, payments, a server), with one line on why, rather than half-building it.

## 3. Improve

Work in this order, since each step makes the next cheaper. Build each in its own commit or pull request.

1. **One source for agent-facing text.** The page's description, markdown pages, `llms.txt`, structured data, catalogs, the product skill and its plugin say overlapping things. Keep the facts in one source file and generate the rest. Check the generated files in, so diffs show them, and add a test that fails when they are stale.
2. **Read me.** Text an agent can read without running the app: a short real page in the app's mount point that the app replaces on start (not `<noscript>`, which many fetchers drop, and not hidden text, which reads as cloaking), schema.org JSON-LD, markdown pages with an `llms.txt` that links them, and a sitemap. Style the pre-JavaScript page as a calm loading page, since people see it on slow loads.
3. **Find me.** Robots rules per the user's policy, catalog files (ARD, AI Catalog) and an Agent Skills index, each at the place the spec reads it, which for well-known files is the host root. A shared host root gets one block per site, built from pieces each site owns; see [`references/layers.md`](references/layers.md) for the traps.
4. **A product skill.** An Agent Skill that tells an agent how to use the product: what it does, how to do the main tasks, what it can't do, and what to check before an action that loses the user's work. See [Product skills](#product-skills).
5. **Use me.** Tools where the product runs, matching what a person can do. For a web app, WebMCP tools in the page; install the `web-agent-access` kit from this repo first and follow its skills. See [Tools](#tools).
6. **Stores.** A skills-only plugin can be listed in agent stores without a server. Stores usually require a privacy page; write an honest short one.

### Product skills

- **Its own version,** separate from the app's. Raise it whenever the text changes, and release each version at its own immutable path or tag (`skill-vX.Y.Z`), so an index entry that names a digest never goes stale.
- **Published the ways agents install skills:** a folder in the repo (`skills/<name>/SKILL.md`, which `npx skills add owner/repo` reads), a plugin marketplace file, and a URL in the host's `/.well-known/agent-skills/index.json` with its `sha256` digest. Check that `npx skills add <repo> --list` doesn't also offer the repo's development skills.
- **Safe instructions.** Every step an agent follows should still be safe when copied by a less careful agent. Prefer methods that need nothing installed and can't be taken over: a reserved or unroutable address rather than a hosted page someone could hijack, and nothing a browser would turn into a search. Say plainly where the method won't work (for example, cloud browsers that refuse localhost), and tell the agent not to improvise another way.
- **Mark untrusted content.** Text that comes from users' files (titles, names) reaches the agent through the product; the skill and tools should say so.

### Tools

- One set of state: a tool calls what the UI calls, and returns only after the UI shows the change. There is no separate agent mode, and the user can always see and undo what the agent did.
- Few, typed tools that match how people ask: take a list where people change several things at once, use enums for known values, accept values as a user says them, and return a summary so the agent needs fewer follow-up reads.
- Offer a tool only while it makes sense, mark read-only and untrusted-content tools, return errors the agent can read, and refuse to replace unsaved user work until the agent passes an explicit flag after asking.
- Give tools that depend on state a way to reach that state from a link (for example a query parameter that opens a sample), so scanners and agents can see the whole set.
- Write each registration so a static reader can parse it: the name, description and schema as literals, not spread from data.

## 4. Verify

- **Unit tests** for every generated file: it parses, its links resolve inside the build, and the copies agree.
- **A discovery check** that walks the trail from the host root as an agent would: robots rules allow the pages, the sitemap and `llms.txt` links answer with the right content types, catalogs and nested catalogs resolve, the skill's digest matches. Run it before deploy (against the build), after deploy and on a schedule (against the live host), so a change elsewhere on the host that breaks the trail is caught. Fixtures should prove each kind of break fails with a clear message.
- **Tool tests** against a fake or polyfilled tool API in unit and browser tests, and evals that check an agent picks the right tool for a request. Evals need a model API key; that's the user's to provide, so leave them runnable by hand if there's none.
- **Hosted scores report, never gate.** If the user wants a score tracked, run it in CI as a report-only job that writes a summary and can't fail the run.
- **What emulation can't verify** goes in the context file as checks for a person: a real agent in a real browser, real fetchers on the live page, slow phones.

## 5. The repo side

- `CLAUDE.md` or `AGENTS.md` lists the real commands, including how to regenerate the agent files and run the discovery check, and says which files are generated from which source.
- Third-party skills are installed with a lock file pinned by commit and hash, not copied in by hand.
- Write or change agent instructions from the code as it is, after looking at the repo, not before.

## Report

End with what changed, what each check showed, a short table of the layers with their state now, and the follow-ups: what was left out and why, and what waits on the user (accounts, tokens, store submissions, manual checks). Record the same in the context file.
