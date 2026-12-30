import type { ReactNode } from 'react';

type BodyPortalProps = {
  children: ReactNode;
  /** The stacking layer of everything in it, in the page. */
  layer: number;
};

/** Only the web page has something above the app's modals. */
export const BodyPortal: (props: BodyPortalProps) => ReactNode = () => null;
