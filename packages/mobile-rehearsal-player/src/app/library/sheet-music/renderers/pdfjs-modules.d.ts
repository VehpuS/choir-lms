// `pdfjs-dist` ships no types for its worker entry point. Its main entry has
// types, but they need the DOM library, which the app's TypeScript config
// does not carry, so both are declared opaquely and the slice used is
// described structurally in `pdf-web-types.ts`.
declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  const pdfjs: unknown;
  export = pdfjs;
}

declare module 'pdfjs-dist/legacy/build/pdf.worker.mjs' {
  const worker: unknown;
  export = worker;
}
