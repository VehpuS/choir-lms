import type { LeadInCapture, LeadInReference } from '@org/audio-mixing';

/**
 * Native has no Web Audio graph, so no tap; the closed loop is a Chromium
 * (web) feature. The web tap is in `lead-in-tap.web.ts`.
 */
export type LeadInTap = {
  capture: () => Promise<LeadInCapture | null>;
  dispose: () => void;
};

export type LeadInTapContext = never;

export const createLeadInTap: (
  context: unknown,
  source: unknown,
) => Promise<LeadInTap | null> = async () => null;

export const loadLeadInReference: (
  context: unknown,
  src: string,
  startSeconds: number,
) => Promise<LeadInReference> = () =>
  Promise.reject(new Error('No lead-in reference on this platform.'));
