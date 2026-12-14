// pdf.js 4+ ships only ES module builds, which read `import.meta.url`. Metro's
// web bundle is a classic script, where `import.meta` is a syntax error, so
// this reuses Expo's own transform to point it at Expo's import.meta registry.
// `babel.config.json` applies it to pdf.js's files only; on the web those
// reads sit in Node-only branches or are wrapped in a try.
const {
  expoImportMetaTransformPluginFactory,
} = require('babel-preset-expo/build/import-meta-transform-plugin');

module.exports = expoImportMetaTransformPluginFactory(true);
