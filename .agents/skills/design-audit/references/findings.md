# Writing findings

A finding is something you saw, on a named screen, that costs the user something. One defect per finding, so each can be approved, fixed and checked alone.

## Format

- **What and where:** surface, state and frame, then the component or file and line
- **Cost:** what the user cannot do, misreads or has to work around
- **Severity:** P0 to P3, below
- **Evidence:** the screenshot, measured value or steps that show it
- **Change:** the smallest edit that fixes the cause, with its mock if layout changes
- **Standard:** the WCAG criterion, platform guideline or agreed rule it breaks, if any

## Severity

| Level | Meaning | Usual phase |
|---|---|---|
| P0 | a main task cannot be finished, work is lost, or the screen misleads | 1 |
| P1 | a main task is hard, a group of users is shut out, or WCAG AA fails | 1 |
| P2 | an annoyance with a way around it | 2 |
| P3 | polish; nobody is held up | 3 |

Order by severity, then by how often people meet the problem. Keep the P3 list short, since a long tail hides what matters. There is no overall score: a number would invite chasing points instead of fixing the worst finding.

When the same defect shows up on many screens, write it once as a pattern, list the places, and fix the shared cause (a token, a component) instead of each copy.

Also name two or three things that work well, so the plan keeps them.

## Evidence

- Say how each result was produced: reading code, a resized window, emulated touch (and in which browser engine), or a real device. A resized desktop window shows layout, never touch, and Chromium is not Safari.
- Measure what can be measured (contrast, target size, overflow) instead of judging by eye.
- Follow each control's failure path in the code too. A screenshot does not show what happens when saving fails.
- If the app cannot run, use the browser tests' screenshots or the mocks, check that they are current, and say so.
- Check every automated finding in context before reporting it.
- List what stayed unchecked. An honest gap is part of the result.
