---
name: ci-workflow-maintenance
description: Keep a GitHub Actions CI workflow reliable - reproduce a failed run locally, read its logs, make sure every job's targets exist, and keep actions and runtimes current. Use when a CI run fails, when installs fail in CI but not locally, when a task or target is not found, when GitHub warns about deprecated actions or runtimes, when adding or hardening a workflow, or in an Nx or Expo repo whose CI should not depend on Nx Cloud or simulators.
metadata:
  version: "1.0.0"
  source: https://github.com/VehpuS/skills
---

# CI workflow maintenance

For `.github/workflows/*.yml`. Read the project's check commands from its `CLAUDE.md` or `AGENTS.md`: CI should run the same commands a person runs before committing, so a failure reproduces locally.

## Triage a failed run

1. Read the run: `gh run view <run-id>`, then `gh run view <run-id> --log-failed`. Where log commands are unavailable, use the run's annotations, or the REST API (`gh api repos/<owner>/<repo>/actions/runs/<run-id>/jobs`, then the job's logs).
2. Find the first failing step, not the last error. A later failure is often caused by the first.
3. Reproduce that exact command locally from the repo root, after a clean install with the lockfile (`npm ci`, `pnpm install --frozen-lockfile`, `uv sync --locked`, and so on).
4. Compare versions with the workflow (`node --version`, the package manager's version, Python). Pin them in the workflow from the project's own files (`.nvmrc`, `engines`, `packageManager`, `.python-version`) rather than repeating a number.
5. Fix the cause in the code or the workflow. Never skip, disable or quarantine a test, or add retries, to get green.

## Targets that exist

Before a workflow runs a task across packages, confirm each package has it. A generic "run X everywhere" step fails, or silently does nothing, when a target is missing. Remove the target from the generic step or add it to the packages.

## Workflow patterns

- **Pull requests:** check only what changed against the base branch where the tools support it (format check, lint, types, tests), plus the browser lane the project names.
- **Push to the default branch:** run everything, so a change that slipped past the affected-only check is caught.
- **Pin actions** to a full commit SHA with the version in a comment (`actions/checkout@<sha> # v5.0.0`), and set `permissions:` to the least the job needs.
- **Keep runtimes current:** when GitHub warns that an action's runtime is deprecated, move to the action's current major version and rerun.
- **Non-interactive:** CI sets `CI=true`; any step that prompts will hang.
- **Cache** the package manager's store keyed on the lockfile, through `actions/setup-node`'s `cache:` or the equivalent.

## Nx workspaces

When the repo has `nx.json`:

- Run Nx through the package manager (`npm exec -- nx ...`), so the workspace's version runs.
- List what has a target: `npm exec -- nx show projects --withTarget=<target>`.
- Pull requests: `nx format:check --base=origin/<default> --head=HEAD` and `nx affected -t lint test typecheck --base=origin/<default> --head=HEAD --outputStyle=static`. Fetch enough history for the base (`fetch-depth: 0`).
- Default branch: `nx run-many -t lint test typecheck --all --outputStyle=static`.
- On workspace drift, run `nx sync:check`. On `Output file ... has not been built from source file ...`, fix the first TypeScript errors in the libraries others depend on, then rerun the narrow target before the full run.
- Use `nx start-ci-run`, `nx record` and `nx fix-ci` only when Nx Cloud is configured in `nx.json`; otherwise remove those steps.

## Expo and React Native

- Do not run `expo run:ios`, `expo run:android` or anything needing a simulator on Linux runners. Use static checks, unit tests, web export and the build targets the project already has.
- Native builds belong to the project's build service or a macOS runner job the project sets up on purpose.
