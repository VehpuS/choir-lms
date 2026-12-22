## Context

`lyrics-lookup-and-saving` spike 9.2 (2026-10-15) found that `pdfjs-dist` 6.x would not load under Metro: its `pdf.mjs` and worker read `import.meta`, and Metro's web bundle is a classic script, where `import.meta` is a syntax error (`Cannot use 'import.meta' outside a module`). It pinned `pdfjs-dist@3.11.174`, the last release with a non-module build, "to revisit when a release works under Metro". The loader (`renderers/pdfjs-loader.ts`) lazy-imports `pdfjs-dist/build/pdf` and `pdfjs-dist/build/pdf.worker`, runs the worker on the main thread (pdf.js's fake worker, `globalThis.pdfjsWorker`), and opens documents with `isEvalSupported: false` (CVE-2024-4367). `pdfjs-loader.spec.ts` opens a real four-page score in Node and was written to guard this upgrade.

A spike on 2026-12-14 (branch `spike/pdfjs-6`, local) tried `pdfjs-dist@6.5.438`, the latest release, under the repo's Expo 54 / Metro 0.83 setup. Its findings are below; each decision rests on one.

### Spike findings

1. **Where `import.meta` is read.** `build/pdf.mjs` reads `import.meta.url` once and the legacy build twice, all inside Node-only branches (`process.getBuiltinModule("module").createRequire(import.meta.url)`, for `@napi-rs/canvas`). The worker reads it twice, as Emscripten's `_scriptName` for the OpenJPEG and JBIG2 decoders, inside a `try` around `new URL(".", _scriptName)`. On the web, none of these values is used for anything that works; the syntax is the only problem.
2. **Expo has a transform.** `babel-preset-expo` 54.0.10 ships `expoImportMetaTransformPluginFactory`, enabled by its `unstable_transformImportMeta` option: it rewrites `import.meta` to `globalThis.__ExpoImportMetaRegistry`, which `expo/src/winter/runtime.ts` defines on web (`url` is the bundle URL).
3. **The option in `.babelrc.js` does nothing for pdf.js.** `withNxMetro` sets Metro's `projectRoot` to the workspace root, so Expo's transformer loads the root config (`babel.config.json`, only `babelrcRoots`) plus its default preset for `node_modules`; the package's `.babelrc.js` is file-relative and stops at `pdfjs-dist`'s own `package.json`. With the option set there, the exported `pdf` chunks still contained `import.meta`.
4. **A root override does.** An `overrides` entry in `babel.config.json` with `test: "**/node_modules/pdfjs-dist/**"` and a plugin that is Expo's factory called with `true` left no `import.meta` in either exported chunk, and Expo's own `ImportMetaRegistry.ts` (and every other file) was untouched.
5. **The modern build needs `Promise.try`.** In Node 22 (CI's version) `build/pdf.mjs` failed with `Promise.try is not a function`. Browsers have it from Chrome 128, Firefox 134 and Safari 18.2. The `legacy` build polyfills it and passed.
6. **`PDFDocumentProxy.destroy()` is gone** (removed in pdf.js 4). The document is closed with `PDFDocumentLoadingTask.destroy()`. The renderer's `dispose()` calls `doc.destroy()`, so on 6.x it would throw on every viewer close.
7. **What still works unchanged.** The fake worker (`globalThis.pdfjsWorker.WorkerMessageHandler`), `getDocument({ data, isEvalSupported })`, `getPage`, `getViewport`, `render({ canvasContext, viewport })` (the docs now prefer `canvas`, and keep `canvasContext` "for backwards compatibility"), `getTextContent`, and the `PasswordException` name. The off-thread renderer that 6.x adds (`RendererWorker`) stays off unless `GlobalWorkerOptions.rendererSrc` is set.
8. **Image decoders moved to WebAssembly.** 3.x decoded JPEG 2000 (`JPXDecode`) and JBIG2 in JavaScript. 5.x moved JPEG 2000 and 6.x JBIG2 to OpenJPEG and jbig2 WebAssembly modules, which the worker asks for by file name: from `wasmUrl` itself when `useWorkerFetch` is on, otherwise through the main thread's `BinaryDataFactory` (`FetchBinaryData`). With neither, those images fail to decode (pdf.js warns and draws the page without them). Scanned scores are commonly JBIG2. ICC colour (qcms) is different: the worker loads it only by a synchronous request to `wasmUrl`, so only with `useWorkerFetch`, which pdf.js turns on only when `cMapUrl`, `standardFontDataUrl` and `wasmUrl` are all plain URLs. Without it, ICC colours use the profile's alternate colour space, as 3.11 did.
9. **Sizes.** The web export's lazy chunks are `pdf` 629 kB (169 kB gzip) and the worker 1.29 MB (393 kB gzip), against 3.11's 1.06 MB / 288 kB and 360 kB / 93 kB. The legacy build is about 5% larger than the modern one. The decoders are `openjpeg.wasm` 221 kB and `jbig2.wasm` 104 kB.
10. **Node.** `pdfjs-loader.spec.ts` passes on 6.5.438's legacy build (5 of 5). pdf.js 6 lists `@napi-rs/canvas` as an optional dependency, which npm installs and adds to the lockfile (all platforms); pdf.js loads it only in Node.

## Goals / Non-Goals

**Goals:**

- Run the latest pdf.js on the web build, with PDFs opening, drawing, zooming and paging as they do today.
- Keep scanned (JBIG2) and JPEG 2000 images drawing, as 3.11 did.
- Keep the change to the bundler as narrow as possible: only pdf.js's files are transformed differently.

**Non-Goals:**

- A real worker thread or pdf.js 6's off-thread renderer (the fake worker was fast enough in spike 9.2; revisit only if long PDFs jank).
- CMaps, the standard font data and ICC colour (`cMapUrl`, `standardFontDataUrl`, qcms): 3.11 ran without them too; pages fall back to system fonts and to the alternate colour space. Serving all three as plain URLs would also turn on ICC (finding 8). Listed as a follow-up.
- Native PDF rendering (`native-playback-follow-ups` 1.6).

## Decisions

### Decision 1: Go straight to the latest release, 6.5.438, pinned exactly

4.x and 5.x have the same `import.meta` problem, so stopping there gains nothing and leaves two more majors to do later. The pin stays exact, as with 3.11, because a pdf.js minor can change the bundling surface.

### Decision 2: Rewrite `import.meta` for pdf.js only, with Expo's own transform

`babel.config.json` gains one override, `test: "**/node_modules/pdfjs-dist/**"`, whose only plugin is `tools/babel/pdfjs-import-meta.cjs`: Expo's `expoImportMetaTransformPluginFactory(true)`, re-exported (findings 2 to 4). Reusing Expo's plugin keeps the replacement the one Expo maintains and defines a runtime for; requiring it by its `build/` path means an Expo upgrade that moves it fails the build loudly rather than silently.

Alternatives considered:

- **`unstable_transformImportMeta` for the whole bundle** (a root `babel.config.js` with the preset option). Expo marks it unstable, and it would rewrite `import.meta` in every module, including any that Metro handles specially (`new Worker(new URL(..., import.meta.url))`). Too broad for one dependency.
- **Patching pdf.js** (`patch-package`) to delete the reads. A patch to a 1 MB generated file has to be redone on every bump.
- **Serving pdf.js as static files** from `public/` and loading it with a native `import()`. This avoids Metro, but the main module would then load outside the bundle, the CSP and the asset pipeline, and the base path on GitHub Pages would have to be handled by hand.

### Decision 3: Use pdf.js's `legacy` build

The modern build needs `Promise.try` (finding 5): Safari before 18.2 would fail to open any PDF, and so would the Node spec on CI's Node 22. The legacy build costs about 5% more (finding 9) and is what pdf.js recommends for older browsers. The loader imports `pdfjs-dist/legacy/build/pdf.mjs` and `pdfjs-dist/legacy/build/pdf.worker.mjs`. `pdfjs-modules.d.ts` keeps declaring them opaquely: pdf.js now ships types, but they need the DOM library, which the app's TypeScript config does not carry, so the slice used stays described structurally in `pdf-web-types.ts`.

### Decision 4: The loader closes documents through the loading task

`openPdf` keeps its shape (`{ doc, pages }`), and `doc.destroy()` now calls the loading task's `destroy()` (finding 6). `PdfJs.getDocument` in `pdf-web-types.ts` returns `{ promise, destroy }`, and what the promise resolves to has no `destroy`. The renderer and the spec need no change.

### Decision 5: Serve the WebAssembly decoders as Metro assets through a data factory

pdf.js asks for the image decoders by name (`openjpeg.wasm`, `jbig2.wasm`). Metro gives assets hashed names under `/assets/…`, so a plain `wasmUrl` prefix cannot point at them. pdf.js accepts a `BinaryDataFactory` option: with a custom factory `useWorkerFetch` is off, and the worker asks the main thread, which calls the factory's `fetch({ kind, filename })` (finding 8). A new `pdfjs-binary-data.web.ts` requires the two `.wasm` files from `pdfjs-dist/wasm/` as assets (`metro.config.js` adds `wasm` to `assetExts`) and gives pdf.js a factory that answers `wasmUrl` requests from that map with `fetch(Asset.fromModule(...).uri)` and refuses anything else (CMaps and standard fonts were never served, so those requests fail as they did on 3.11). A `pdfjs-binary-data.ts` sibling (Node, the spec) returns no options, so Node keeps pdf.js's own defaults. The name-to-asset lookup is a pure function with a spec.

This follows the repo's pattern for the SoundTouch worklet and the beat tracker (Metro assets read with `Asset.fromModule`), so the files are hashed, cached and placed under the GitHub Pages base path like other assets. The CSP already allows same-origin fetches and `wasm-unsafe-eval`.

Alternatives considered: copying the files into `public/` (binary copies in git that must be refreshed by hand on every bump, and a base-path prefix computed at run time), or leaving them out (scanned scores would lose their notes, finding 8).

### Decision 6: Keep the fake worker and `canvasContext`

Both still work (finding 7). Moving `render` to the `canvas` parameter is a follow-up, so that this change only does what the upgrade needs.

## Risks / Trade-offs

- **Bigger lazy chunks** (about +180 kB gzip, finding 9) → they load only when a PDF opens, and the browser caches them like any other hashed chunk.
- **Expo's transform is internal API** (`babel-preset-expo/build/import-meta-transform-plugin`) → a moved file fails `require` at bundle time, so CI's `build` and `browser` jobs catch it; the design and the plugin's comment say where it came from.
- **`@napi-rs/canvas` in the lockfile** → an optional, Node-only native package; it adds install time but nothing to the web or native bundles (pdf.js loads it through `createRequire`, which Metro does not follow).
- **JBIG2 has no automated fixture** (no encoder is available to make one) → the JPEG 2000 scenario covers the shared decoder path; a scanned score is in the manual check.
- **Browsers not checked by CI** (only Chromium runs there) → the manual check covers Safari on the phone and a desktop browser.

## Migration Plan

One implementation pull request after this one: the dependency, the Babel override, the loader, the asset factory, the scenario and the docs land together, because none of them is useful alone. Rollback is reverting that pull request.

## Open Questions

None blocking. Whether to add CMaps and standard fonts is a follow-up for after the upgrade.
