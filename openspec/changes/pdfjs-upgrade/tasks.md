## 1. Plan

- [x] 1.1 Spike `pdfjs-dist@6.5.438` under Metro: where `import.meta` is read, Expo's transform and why the package `.babelrc.js` does not reach `node_modules`, the legacy build, removed APIs, WebAssembly decoders, sizes, Node. **Result (2026-12-14):** design "Spike findings" 1 to 10.

## 2. Bundler

- [x] 2.1 Add `tools/babel/pdfjs-import-meta.cjs` (Expo's import-meta transform, enabled) and the `pdfjs-dist` override in the root `babel.config.json` (Decision 2). Check: the web export's `pdf` chunks contain no `import.meta`, and no other chunk changes. **Result:** no `import.meta` in any web chunk; `build`, `build-browser-test` and `test` list `babel.config.json` and `tools/babel/` as inputs so a cached build cannot miss the override.
- [x] 2.2 Add `wasm` to `assetExts` in `metro.config.js` (Decision 5).

## 3. Loader

- [x] 3.1 Bump `pdfjs-dist` to `6.5.438` (exact) and move the loader to the legacy `.mjs` builds; update `pdfjs-modules.d.ts` and the loader comments (Decisions 1, 3).
- [x] 3.2 Close documents through the loading task (Decision 4); `pdf-web-types.ts` follows. Check: `pdfjs-loader.spec.ts` passes unchanged. **Result:** 5 of 5 pass; on 3.11 the viewer's `dispose` would have thrown on 6.x.
- [x] 3.3 Add `pdfjs-binary-data.web.ts` / `pdfjs-binary-data.ts` and pass their options to `getDocument` (Decision 5), with a spec for the name-to-asset lookup. **Result:** the lookup lives in `pdfjs-binary-files.ts`; its spec also checks that the installed `pdfjs-dist` still ships and asks for both file names. The custom-factory path was checked in Node: pdf.js asks the factory for `openjpeg.wasm` and draws the image.

## 4. Tests and docs

- [x] 4.1 Add a fixture PDF with a JPEG 2000 image and extend `sheet-music-pdf.scenario.ts` to check the image draws (dark pixels where it sits) and the OpenJPEG module is fetched from the app's own origin. **Result:** a scenario of its own, `sheet-music-pdf-jpeg2000.scenario.ts`, with `fixtures/jpeg2000-image.pdf` (one page, a black block in a JPEG 2000 image). In Node, pdf.js 6.5.438 draws the block black with the decoder and leaves the page white without it.
- [x] 4.2 `THIRD_PARTY_NOTICES.md`: pdf.js 6.5.438 and the OpenJPEG and jbig2 licences shipped in `pdfjs-dist/wasm/`.
- [ ] 4.3 Run `lint`, `test`, `typecheck` and `build` for the touched projects and the `browser` lane on CI; record the chunk sizes.

## 5. Verify

- [ ] 5.1 Manual check (the user): open a PDF score on the phone (Safari) and on a desktop browser from the deployed site: pages draw, zoom, layouts and Go to page work, and a scanned score shows its notes.

## Follow-ups
