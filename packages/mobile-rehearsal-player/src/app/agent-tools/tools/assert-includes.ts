import assert from 'node:assert/strict';

/** Test helper: an answer has these fields, whatever else it says. */
export const assertIncludes = (
  answer: unknown,
  expected: Record<string, unknown>,
) => {
  const fields = Object.entries((answer ?? {}) as Record<string, unknown>);

  assert.deepEqual(
    Object.fromEntries(fields.filter(([key]) => key in expected)),
    expected,
  );
};
