## Why

The web viewer draws PDF scores with `pdfjs-dist@3.11.174`, pinned since spike 9.2 of `lyrics-lookup-and-saving` because every later pdf.js ships only ES module builds that read `import.meta`, and Metro's web bundle (a classic script) could not run them. 3.11 is two major versions and more than two years behind (the latest is 6.5.438). It gets no fixes, Dependabot keeps proposing majors that cannot merge (#25, #26, closed on 2026-12-14), and the only reason to stay is a bundler limit that Expo 54 can now work around.

## What Changes

- **Dependency:** `pdfjs-dist` 3.11.174 → 6.5.438 (pinned exactly, as before), in `packages/mobile-rehearsal-player`.
- **Bundler:** pdf.js's files have `import.meta` rewritten at bundle time with Expo's own transform (the one behind `babel-preset-expo`'s `unstable_transformImportMeta`), scoped to `pdfjs-dist` through the root `babel.config.json`. No other module's code changes.
- **Loader:** `pdfjs-loader.ts` imports pdf.js's `legacy` build (the modern build needs `Promise.try`, missing from Safari before 18.2 and from Node 22), keeps the main-thread fake worker, and closes documents through the loading task, because pdf.js 4+ removed `destroy()` from the document.
- **Image decoders:** pdf.js 5+ decodes JPEG 2000 and JBIG2 images with WebAssembly modules that it asks for by name. The web build serves them as Metro assets and gives pdf.js a small data factory that maps each name to its asset, so scanned scores (often JBIG2) and JPEG 2000 images still draw.
- **Tests:** the real-score loader spec keeps guarding the upgrade; a browser scenario adds a PDF with a JPEG 2000 image and checks it draws.
- **Docs:** the loader comments and `THIRD_PARTY_NOTICES.md` (the WebAssembly decoders' licences). The design records why the 3.11 pin from spike 9.2 no longer holds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `track-sheet-music`: adds a requirement that PDF scores open in the browsers the app supports, draw their scanned and JPEG 2000 images, and never run code from the file.

## Impact

- `packages/mobile-rehearsal-player`: `package.json`, `metro.config.js` (`wasm` assets), `src/app/library/sheet-music/renderers/` (`pdfjs-loader.ts`, `pdfjs-modules.d.ts`, `pdf-web-types.ts`, a new binary-data module with a web sibling).
- Root: `babel.config.json` and a three-line plugin under `tools/babel/`; `package-lock.json` (pdf.js 6 adds `@napi-rs/canvas` as an optional dependency, used only when pdf.js runs in Node, as the loader spec does).
- Lazy chunks grow from about 381 kB to about 562 kB gzip (pdf.js plus its worker); the two WebAssembly decoders (about 325 kB) load only for a PDF that needs them. Nothing joins the startup bundle.
- Native builds are unaffected: the PDF renderer is web-only until `native-playback-follow-ups` 1.6.
