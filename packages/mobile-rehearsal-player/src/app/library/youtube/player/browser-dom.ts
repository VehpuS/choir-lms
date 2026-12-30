/**
 * The parts of the DOM the YouTube player uses. The app's TypeScript config
 * has no DOM lib, so these name only what is called; each is read from
 * `globalThis` and is absent outside a browser.
 */

export type BrowserStyle = Record<string, string>;

export type BrowserElement = {
  id: string;
  style: BrowserStyle;
  ownerDocument: BrowserDocument;
  setAttribute(name: string, value: string): void;
  replaceChildren(...children: BrowserElement[]): void;
  appendChild(child: BrowserElement): void;
  remove(): void;
  getBoundingClientRect(): {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  /** Present on page elements; the scrolling ancestors clip the player. */
  parentElement?: BrowserElement | null;
  scrollHeight?: number;
  clientHeight?: number;
  scrollWidth?: number;
  clientWidth?: number;
};

export type BrowserScript = BrowserElement & {
  src: string;
  async: boolean;
  onerror: (() => void) | null;
};

export type BrowserDocument = {
  body: BrowserElement;
  head: BrowserElement;
  visibilityState: string;
  getElementById(id: string): BrowserElement | null;
  createElement(tag: 'div'): BrowserElement;
  createElement(tag: 'script'): BrowserScript;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
};

export type BrowserWindow = {
  location: { origin: string };
  innerWidth?: number;
  innerHeight?: number;
  getComputedStyle?(element: BrowserElement): {
    overflowX: string;
    overflowY: string;
  };
  matchMedia?(query: string): { matches: boolean };
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(handle: number): void;
};

type BrowserGlobals = { document?: BrowserDocument; window?: BrowserWindow };

export const getBrowserDocument = (): BrowserDocument | null =>
  (globalThis as BrowserGlobals).document ?? null;

export const getBrowserWindow = (): BrowserWindow | null =>
  (globalThis as BrowserGlobals).window ?? null;
