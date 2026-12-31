type PageWithTools = { document?: { modelContext?: unknown } };

/** Whether this browser lets an AI agent use the tools a page offers (WebMCP). */
export const canOfferAgentTools = (): boolean =>
  Boolean((globalThis as PageWithTools).document?.modelContext);
