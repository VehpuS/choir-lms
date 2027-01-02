---
name: design-audit
description: Audit an app's UI and UX with an approval-gated plan, then implement the approved phases. Use when asked to audit or review the design, improve visual hierarchy, simplify an interface, fix phone portrait, phone landscape or desktop layout, polish empty, loading and error states, or make the app feel more intentional and accessible without changing what it does.
metadata:
  version: "1.1.0"
  source: https://github.com/VehpuS/skills
---

# Design audit

Be exacting about hierarchy, spacing, typography, color, motion and surface discipline. Preserve product behavior unless the user approves a behavior change.

Adapted from the `design-audit` skills of choir-lms, singing-synthesis and the singer jam app. The app-specific parts of those (surfaces, files, frames, code to leave alone) now come from the project's design context.

## Startup: read the context

1. Read the project's design context file (see `design-context`; usually `docs/design-context.md`). If it is missing, create it first with that skill, and ask the user about what only they can say: who the users are and the feel the app should have.
2. Read what it points to: the token and theme files, the app shell, the surfaces' files, the active OpenSpec change that owns the UI work, and the existing mocks.
3. Walk the running app (or the browser tests' screenshots) through the context's **States to check**, at every frame in its **Platforms and frames** table: phone portrait 390 × 844, phone landscape 844 × 390 and desktop 1440 × 900 unless the context says otherwise. Also check the software keyboard over inputs, safe areas on a notched phone in landscape, and 200% text zoom.
4. Summarize what you found, and what context is still missing, before recommending anything.

## Audit protocol

### Step 1: Full audit

Review each surface in the context's **Surfaces** table against the 18 dimensions in [`references/audit-dimensions.md`](references/audit-dimensions.md), reading each by its **Kind** in that table (treat it as task when none is given): a task screen is judged on speed and familiarity, a landing page on its message. Start with the shell and the empty state, then follow the main task's path.

- Do the main task as two or three different people would, with [`references/walkthroughs.md`](references/walkthroughs.md).
- Use [`references/craft-checks.md`](references/craft-checks.md) for what can be measured or has a clear answer.
- Ask whether the screen could belong to any app, with [`references/generic-look.md`](references/generic-look.md).
- Write each finding with its cost, severity and evidence, as in [`references/findings.md`](references/findings.md).

### Step 2: Jobs filter

For every finding, decide whether to remove, simplify or elevate the element, with [`references/jobs-filter.md`](references/jobs-filter.md).

### Step 3: Phased plan, with mocks

Organize findings into phases, the highest severity first within each. Every P0 and P1 belongs in Phase 1, whatever its dimension:

- **Phase 1:** critical hierarchy, usability, consistency, accessibility or responsiveness problems
- **Phase 2:** refinement of spacing, typography, color, alignment and iconography
- **Phase 3:** polish in motion, empty, loading and error states, and dialogs
- **Design-system updates:** tokens, shell rules, component variants, patterns to retire
- **Implementation notes:** the exact file, component and property, with old and new values where practical

For every proposed change that alters layout or hierarchy, draw an HTML mock of the current screen and the proposal with the `ui-mocks` skill, at the frames it affects, and link the mocks from the plan. Follow [`references/design-rules.md`](references/design-rules.md) while writing the plan. Anything larger than one slice becomes an OpenSpec change (`openspec-propose`), with the mocks linked from its `design.md`.

### Step 4: Wait for approval

Design choices are the owner's, so present the phased plan and mocks and wait before broad visual changes. If the user asked for implementation straight away, still show a compact summary and keep the first pass to the approved phase or the surface they named.

Once a phase is approved, build it without further pauses, in incremental commits (see `openspec-incremental-implementation`), to match its mocks.

## Scope discipline

Keep the work visual unless the user asks for behavior changes.

- **Touch:** layout, spacing, typography, color, component styling, motion, accessibility fixes tied to the surface, and copy that clarifies without changing the flow.
- **Do not touch** the code in the context's **Out of scope for design work** list.

[`references/scope-discipline.md`](references/scope-discipline.md) has the decision tree for gray areas.

## After each approved phase

Follow [`references/post-implementation.md`](references/post-implementation.md): validate with `check-changes` and the browser tests, compare before and after with screenshots at the frames the phase touched, record new rules in the design context or the owning spec, and name the phases still waiting for approval.

## Companion skills

Consult the ones the design context lists, and these when they apply:

- `ui-consistency` for parity across screens
- `laws-of-ux` for cognitive load, choice overload and flow friction
- `apple-hig` for iPhone and iPad conventions, native or web
- `music-app-ui` for players, transports, mixers, libraries and music icons
- `modern-web-guidance` (web frontend kit) for current HTML and CSS techniques
- `accessibility` and `performance` (web frontend kit) to audit those two in depth, when a dimension here finds trouble

## Credits

Severity levels, evidence, walkthroughs, craft checks and the generic-look check are adapted from [Impeccable](https://github.com/pbakaus/impeccable) by Paul Bakaus (Apache-2.0). Rewritten and changed.
