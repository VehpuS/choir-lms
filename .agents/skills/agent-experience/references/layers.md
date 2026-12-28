# Layers of agent experience

Each row is one way agents meet a project. Maturity was checked in December 2026; recheck anything marked early or speculative before recommending it, since names, fields and support change month to month.

- **Established:** a standard or long-settled convention that major agents or crawlers read.
- **Early:** a draft or preview with real implementations, still changing.
- **Speculative:** one vendor's or a new group's proposal, with few readers yet.

"Static" says whether a static site with no server of its own can do it.

| Row | Item | Maturity | Static | Notes |
|---|---|---|---|---|
| Find me | `robots.txt` | established (RFC 9309) | only at the host root | See [Root-only files](#root-only-files) |
| Find me | `/.well-known/ai-catalog.json`, `/.well-known/ard.json` | early | only at the host root | A catalog entry can point to another catalog, so a subpath site can serve its own and be listed from the root |
| Find me | `/.well-known/agent-skills/index.json` | early (discovery draft 0.2.0) | yes; the host root reaches every client | Each entry has `name`, `type`, `description`, `url` and a `sha256` `digest`; clients refuse a file whose digest doesn't match. Some clients (the `skills` CLI) also look under the URL's own path, so a subpath site can serve its own index; others look only at the root |
| Find me | MCP Registry | early | only for a published package or a remote server | |
| Find me | Agent stores | established | yes, for skills-only plugins | Usually need a privacy page; submitting is the user's step and may need a paid plan or identity checks |
| Find me | `poppy.json` | speculative | yes, website-only | Speaks for the whole host |
| Read me | HTML readable without JavaScript | established | yes, generated at build | A real page in the app's mount point, replaced on start |
| Read me | schema.org JSON-LD | established | yes | |
| Read me | Markdown pages | established practice | yes | Some agents try the page's address with `.md` added |
| Read me | `llms.txt` | widely copied, rarely read | yes | Cheap; scorers look for it at the host root too |
| Use me | Agent Skill for the product | established (skills); discovery early | yes | Folder, `npx skills add`, marketplace file, URL index |
| Use me | WebMCP (tools in the page) | early, API reshaped across browser releases | yes, client-side | Feature-detect; an origin trial token exposes it to more visitors and is the user's choice |
| Use me | Local MCP server or CLI | established | runs on the user's machine, no server of ours | Can run from a checkout or a standalone binary; publishing a package and a registry entry is optional, and makes it easier to find. Either way it is a second program to maintain |
| Use me | Remote MCP server, OpenAPI, NLWeb, A2A | established or early | no | Need endpoints |
| Trust me | Bot authentication, OAuth for agents | early or speculative | no | Only with accounts |
| Pay me | Agent payment protocols | early or speculative | no | Only with something to sell |
| Show me | Host-drawn UI (MCP Apps and similar) | early | no | Need an MCP server or agent backend |
| Fix it | Hosted readiness scorer | speculative | n/a | Report only, never a gate |
| Fix it | Own tests and discovery check | n/a | yes | The gate |

## Projects without a site

A CLI, a browser extension or a library reaches agents through what they install or call, not through a host. Mark the site-only rows not applicable: `robots.txt`, the AI Catalog and ARD catalogs, the Agent Skills index, `poppy.json`, the HTML readable without JavaScript, JSON-LD, markdown pages, `llms.txt`, the sitemap and WebMCP, and look at these instead:

- **Its listing:** the package registry page, extension store listing or release page an agent reads before installing. Its summary should say what it does and what it doesn't in plain words.
- **Its README and docs,** shipped with the package as well as on the repo, with the install command and a short example an agent can copy.
- **For a CLI:** `--help` for each command that says what it does and shows an example, machine-readable output (`--json` or similar), stable exit codes, and no prompt that blocks a non-interactive run without a flag to skip it.
- **For a library:** type definitions or docstrings that ship with it, and errors that say what to change.
- **For an extension:** what an agent driving the browser can do without the extension, and a product skill if the extension's job can be done by hand (for example by editing a URL).
- **A product skill** applies to all of them, published as [Product skills](../SKILL.md#product-skills) says. The URL index needs a host; without one, the folder, `npx skills add` and a marketplace file still work.

## Root-only files

- `robots.txt` counts only at `https://host/robots.txt`, and well-known files are defined only under `https://host/.well-known/` (RFC 8615). A copy under a subpath is ignored by crawlers and most agents, though a few clients look there too (see the Agent Skills row).
- On a host shared by several sites (a GitHub Pages user site, for example), keep the root files in one repo that builds them from pieces each site publishes under its own path. Each site owns its block; the build refuses a block whose rules reach outside the site's path or set host-wide lines.
- Robots groups for the same crawler are merged across blocks, but once any block names a crawler, that crawler ignores every `User-agent: *` group. A site whose `*` rules should bind a crawler that another site names must repeat them under its name. Have the build warn about it.
- A scorer that reads the host treats the host root as the homepage. Without a page there, many of its checks can't run at all.
- The root repo needs to rebuild when a site changes its pieces: on a schedule, and on a dispatch from the site if the user adds a token for it.

## Known traps

- `<noscript>` content is dropped by many fetchers, and text hidden from people reads as cloaking.
- Tools registered only after an action are invisible to a scanner that loads the page once.
- A tool definition assembled from data at runtime can't be read by a static scanner.
- An unversioned skill URL breaks every digest check the moment the skill changes.
- A hosted page used as part of an agent's method can be taken over; a name that isn't a real address may be turned into a search by the browser.
