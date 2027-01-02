# After an approved phase

## Close it

1. Run `check-changes` and the browser tests for the touched surfaces.
2. Check each approved finding against its evidence again, and mark it fixed, partly fixed or open.
3. Summarize the visible changes by surface, with before and after screenshots at the frames the phase touched.
4. Name the rough edges left and the phases still waiting for approval.
5. Record any reusable rule in the design context, or in the owning OpenSpec spec with a link from the context.
6. Update the mocks if the build differs from them.

## Update other docs only when needed

- `README.md` only if the workflow or structure changed.
- Point out OpenSpec updates when the design shifts documented behavior.

## Comparison template

- Before: what felt unclear, dense, inconsistent or weak
- After: what is now easier to scan or understand
- Validation: the checks that confirm the slice is sound
