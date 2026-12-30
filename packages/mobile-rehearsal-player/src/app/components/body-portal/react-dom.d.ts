// The app uses this one call of react-dom, and the workspace does not install
// its types.
declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react';

  export const createPortal: (
    children: ReactNode,
    container: unknown,
  ) => ReactPortal;
}
