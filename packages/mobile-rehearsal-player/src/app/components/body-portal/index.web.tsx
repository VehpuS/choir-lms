import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// The app's TypeScript config carries no DOM library, so the slice of it used
// here is described structurally.
type PageElement = {
  appendChild: (child: PageElement) => void;
  remove: () => void;
  style: Record<string, string>;
};
type Page = {
  body?: PageElement;
  createElement?: (tag: string) => PageElement;
};

type BodyPortalProps = {
  children: ReactNode;
  /** The stacking layer of everything in it, in the page. */
  layer: number;
};

const createContainer = (layer: number): PageElement | null => {
  const page = (globalThis as { document?: Page }).document;

  // Outside a full browser (tests) there is no page to put it in.
  if (!page?.body || !page.createElement) {
    return null;
  }

  const container = page.createElement('div');

  // Covers the window without taking its touches: children opt in.
  Object.assign(container.style, {
    display: 'flex',
    flexDirection: 'column',
    inset: '0',
    pointerEvents: 'none',
    position: 'fixed',
    zIndex: String(layer),
  });

  return container;
};

/**
 * Draws its children at the end of the page, over the app's modals.
 * react-native-web puts a `Modal` in the page too, but always with a focus trap
 * that would take the focus from the sheet below.
 */
export const BodyPortal = ({ children, layer }: BodyPortalProps) => {
  const [container] = useState(() => createContainer(layer));

  // Before the children's effects run, so they can measure themselves.
  useLayoutEffect(() => {
    const body = (globalThis as { document?: Page }).document?.body;

    if (!container || !body) {
      return undefined;
    }

    body.appendChild(container);

    return () => container.remove();
  }, [container]);

  return container ? createPortal(children, container) : null;
};
