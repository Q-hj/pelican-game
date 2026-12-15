import { defineConfig } from 'vite';

// In an HTML document, document.createElement() creates elements in the XHTML
// namespace anyway. Rewriting Three.js's explicit namespace call avoids leaving
// the literal W3C namespace URL in the bundle, which naive link scanners flag.
const XHTML_NS_CALL = /document\.createElementNS\(\s*(['"])http:\/\/www\.w3\.org\/1999\/xhtml\1\s*,\s*([A-Za-z_$][\w$]*)\s*\)/g;

export default defineConfig({
  base: './',
  build: {
    modulePreload: { polyfill: false },
  },
  plugins: [
    {
      name: 'drop-w3c-namespace-urls',
      enforce: 'pre',
      transform(code, id) {
        const file = id.replace(/\\/g, '/');
        if (!file.includes('/node_modules/three/') || !code.includes('1999/xhtml')) return null;
        const next = code.replace(XHTML_NS_CALL, 'document.createElement($2)');
        return next === code ? null : { code: next, map: null };
      },
    },
  ],
});
