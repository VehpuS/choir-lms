import type { AgentPermission } from '../permissions/agent-permission-model';
import type { AgentToolContext } from './agent-tool-context';

/** A failure the agent can read and act on, as opposed to a fault in the app. */
export class AgentToolError extends Error {}

export type AgentTool = {
  /** What it does and when to use it; the schema holds the details. */
  description: string;
  inputSchema: Record<string, unknown>;
  name: string;
  permission: AgentPermission;
  /**
   * Checks the input and returns what to do with it. The browser does not
   * check it, and a call that makes no sense should not ask the user anything.
   */
  prepare: (
    input: Record<string, unknown>,
  ) => (context: AgentToolContext) => unknown;
  readOnly: boolean;
};

/** An optional text input: absent, or something once trimmed. */
export const readText = (
  input: Record<string, unknown>,
  key: string,
): string | undefined => {
  const value = input[key];

  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new AgentToolError(`"${key}" must be text.`);
  }

  return value.trim() || undefined;
};

/** An optional input that must be one of a few words. */
export const readChoice = <Choice extends string>(
  input: Record<string, unknown>,
  key: string,
  choices: readonly Choice[],
): Choice | undefined => {
  const value = readText(input, key);

  if (value === undefined) {
    return undefined;
  }

  const choice = choices.find((candidate) => candidate === value);

  if (!choice) {
    throw new AgentToolError(`"${key}" must be one of: ${choices.join(', ')}.`);
  }

  return choice;
};

/** An optional whole number, zero or more. */
export const readCount = (
  input: Record<string, unknown>,
  key: string,
): number | undefined => {
  const value = input[key];

  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AgentToolError(`"${key}" must be a whole number, 0 or more.`);
  }

  return value;
};
