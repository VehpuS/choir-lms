## Choir LMS Agent Guidance

This repository is an Nx monorepo for a broader choir learning platform. See the [README](README.md) for vision, direction, and development notes.

## Workflow Expectations

- For product or implementation changes, read the relevant OpenSpec proposal, design, specs, and tasks before editing code.
- If a request materially changes scope or behavior, update or create the corresponding OpenSpec artifacts before implementation.
- When creating apps or libraries, keep package boundaries reusable so future choir LMS apps can share domain, auth, media, and storage logic.
- Keep the [README](README.md) updated with any changes to the development focus, repository structure, or workflow expectations.
- When a change adds, removes or renames something a user sees, or starts sending data to a new service, update `packages/mobile-rehearsal-player/src/config/agent-docs/content.ts` in the same change and run `npm exec -- nx run mobile-rehearsal-player:agent-docs`. Never edit the generated files in `public/` by hand. The privacy page (`privacy.md`, `privacy.html`) speaks for the owner, so point out a change to it for him to read.
- For cross-platform playback changes in the mobile app, review `docs/mobile-cross-platform-audio-playback.md` first.
- For workspace manifests, lockfiles, Nx target wiring, and CI-facing target behavior, follow `.github/instructions/workspace-install-and-target-policy.instructions.md`.
- For TypeScript and TSX work, follow the repo coding style guidance in `.github/instructions/typescript-coding-style-policy.instructions.md`.
- For TypeScript and TSX work in `packages/mobile-rehearsal-player/src/`, also follow `.github/instructions/mobile-rehearsal-folder-structure.instructions.md`.
- For automated test work, follow the repo testing guidance in `.github/instructions/testing-policy.instructions.md`.
- For cross-screen UI consistency updates in the mobile rehearsal player, invoke the `ui-consistency` skill. The design skills (`design-audit`, `ui-consistency`, `laws-of-ux`, `ui-mocks`, `apple-hig`, `music-app-ui`) read this app's screens, tokens and agreed rules from `docs/design-context.md`; record new design rules there.
- For mobile rehearsal player naming, test naming, file moves, and folder-organization work, invoke the `mobile-folder-structure` skill in `.github/skills/mobile-folder-structure/SKILL.md`.
- For code relocation tasks that need file-embedded progress markers and user checkpoints (instead of chat-context tracking), invoke the `code-move-checkpointed` skill.
- For browser-only bugs or web playback failures in the mobile rehearsal player, invoke the `web-runtime-debugging` skill. This app's facts for it are in the `Web runtime debugging` section of `CLAUDE.md`.
- For user-visible web behavior in the mobile rehearsal player (new features, changed flows, or a browser bug report), add or extend an automated browser scenario in the same change, and reproduce a browser bug as a failing scenario before fixing it. Invoke the `browser-tests` skill and read `tools/browser-session/README.md`.
- For web-facing HTML/CSS/DOM/browser-API work in the mobile rehearsal player (new features, bug fixes, or retroactive reviews of the web export), invoke the `modern-web-guidance` skill (installed under `.agents/skills/modern-web-guidance`, symlinked into `.claude/skills/`) before writing ad-hoc solutions. Refresh it with `npx modern-web-guidance@latest install`.
- When writing or reviewing React code for speed, invoke `vercel-react-best-practices` (re-renders, bundle size) and `vercel-react-native-skills` (long lists). Their Next.js and server rules do not apply here, and their native components and extra packages are suggestions to weigh, not to adopt by default: this app ships as a web export first.
- To review the web export's loading speed or accessibility, invoke the `performance` and `accessibility` skills. Where they disagree with `modern-web-guidance` or `docs/design-context.md`, follow those.
- To assess or improve how AI agents find, read, use and work on this app and its GitHub Pages site (llms.txt, structured data, a published skill, WebMCP tools), invoke the `agent-experience` skill; the assessment and the choices made are in `docs/agent-experience.md`.
- For debugging flows that require app authentication, checkpoint with the user and ask them to authenticate in the app before proceeding.
- When adding or materially expanding code in a language or framework without comparable repo coding style guidance, first draft a suggested policy in `.github/instructions/` and confirm it with the user before proceeding with broader implementation in that language or framework.
- Before suggesting or creating a commit, clear VS Code Problems in every touched file. If Vscode is out of sync with repo configuration, help the user address this. Alternatively, if a touched file is outside the current lint or typecheck surface, extend project validation so `nx lint` or a lint dependency fails until that file is clean.

## Deliberate OpenSpec Implementation

- For OpenSpec execution, follow `.github/instructions/openspec-deliberate-execution.instructions.md`.
- Use `openspec-incremental-implementation` for the execution loop: batches of related subtasks, each validated and committed, without pausing between them.
- Checkpoints are opt-in: use `implementation-checkpoint` for a pause, feedback, manual verification and commit handoff only when the user asks for checkpoints. It may be suggested when a batch needs a person to verify it.
- Ask before merging a pull request unless the user granted merge permission for this work (`merge-permission` skill).
- Skills listed in `skills-lock.json` are shared with other projects: don't edit the copies here. CI fails when one no longer matches the lock; use the `sync-shared-skills` skill to send an edit to its source repo and to keep this app's part in `CLAUDE.md`.
- When Copilot has reviewed a pull request, work through its comments with the `copilot-review` skill: fix what belongs to the change, record the rest as a follow-up, reply on each thread.

## Workspace Tooling

- Use Node 22, as CI does. The `openspec` command is not a dependency: `npm install -g @fission-ai/openspec`.
- This workspace uses npm workspaces with the committed root `package-lock.json`.
- When repo-specific guidance conflicts with generic Nx examples, prefer `npm exec -- nx ...` for workspace tasks and `npm ci` for install validation.

## Testing Baseline

- The currently implemented automated tests use Node's built-in test runner via `tsx --test` behind Nx `test` targets.
- Test files use `node:test` and `node:assert/strict` (not Jest or Vitest globals).
- Prefer `npm exec -- nx run <project>:test` to run tests for a project.
- For targeted mobile runs, use `npm exec -- nx run mobile-rehearsal-player:test-file -- --file=src/path/to/file.spec.ts` or `npm exec -- nx run mobile-rehearsal-player:test-pattern -- --pattern='src/**/*.spec.ts'`.
- Browser scenarios (`tools/browser-session/*.scenario.ts`) run through `npm exec -- nx run mobile-rehearsal-player:browser-test` (default lane, what CI runs) and `browser-test-matrix` (slow, opt-in lane). Run one with `npx tsx tools/browser-session/run-scenarios.ts browser-session-output --scenario=<text>` after `build-browser-test`. They use the mock library, mock Drive, generated audio and a fake microphone, and fail on any undeclared network host.
- Do not introduce Jest or Vitest config/targets unless a change explicitly asks for a runner migration.
- Mobile component specs render with `@testing-library/react-native/pure` through the `src/test-support/` shim described in `.github/instructions/testing-policy.instructions.md`; the runner is still `tsx --test`.
- Some dependencies (for example `jest-expo`) may exist for ecosystem compatibility, but they are not the active test harness in this workspace.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (in this repo, `npm exec -- nx ...`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
