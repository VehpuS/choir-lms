import type { Page } from 'playwright';

import { waitUntil } from './page-helpers';

/**
 * A browser that lets an AI agent use a page's tools (WebMCP), which no test
 * browser does by default. It keeps what the page registers and lets a
 * scenario call a tool as an agent would. Plain script text: it runs in the
 * page, where the test tooling's helpers do not exist.
 */
const AGENT_BROWSER = `
  (() => {
    const tools = new Map();
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: {
        registerTool: async (tool, options) => {
          tools.set(tool.name, tool);
          options?.signal?.addEventListener('abort', () => {
            if (tools.get(tool.name) === tool) tools.delete(tool.name);
          });
        },
      },
    });
    window.__agentToolNames = () => [...tools.keys()];
    window.__agentCalls = [];
    window.__callAgentTool = (name, input) => {
      const call = { answer: null };
      window.__agentCalls.push(call);
      tools
        .get(name)
        .execute(input, { signal: new AbortController().signal })
        .then((result) => {
          call.answer = {
            isError: result.isError === true,
            text: result.content.map((part) => part.text).join(''),
          };
        });
      return window.__agentCalls.length - 1;
    };
  })();
`;

export type AgentAnswer = { isError: boolean; text: string };

/** Takes effect at the next page load. */
export const offerAgentTools = (page: Page) =>
  page.addInitScript(AGENT_BROWSER);

export const listAgentTools = (page: Page) =>
  page.evaluate<string[]>(
    'window.__agentToolNames ? window.__agentToolNames() : []',
  );

/** Starts a call and returns at once: the app may first ask the user. */
export const startAgentCall = async (
  page: Page,
  name: string,
  input: Record<string, unknown> = {},
) => {
  const index = await page.evaluate<number>(
    `window.__callAgentTool(${JSON.stringify(name)}, ${JSON.stringify(input)})`,
  );
  const readAnswer = () =>
    page.evaluate<AgentAnswer | null>(`window.__agentCalls[${index}].answer`);

  return {
    /** The answer so far; null while the call waits. */
    readAnswer,
    /** Waits for the answer. */
    answer: async (timeoutMs = 5000): Promise<AgentAnswer> => {
      // Asked from here: the app's own policy forbids a check that runs as
      // text in the page.
      await waitUntil(
        async () => (await readAnswer()) !== null,
        `${name} did not answer`,
        timeoutMs,
      );

      return (await readAnswer()) as AgentAnswer;
    },
  };
};
