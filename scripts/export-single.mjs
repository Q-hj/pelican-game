import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const assets = path.join(dist, 'assets');

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

// Inline the module script.
const scriptMatch = html.match(/<script\b[^>]*\bsrc="\.\/assets\/([^"]+\.js)"[^>]*><\/script>/i);
if (!scriptMatch) throw new Error('Could not find the built module script in dist/index.html');
const js = fs.readFileSync(path.join(assets, scriptMatch[1]), 'utf8');
html = html.replace(scriptMatch[0], () => `<script type="module">${js}</script>`);

// Inline the stylesheet and its font as a data URI.
const cssMatch = html.match(/<link\b[^>]*\bhref="\.\/assets\/([^"]+\.css)"[^>]*>/i);
if (!cssMatch) throw new Error('Could not find the built stylesheet in dist/index.html');
let css = fs.readFileSync(path.join(assets, cssMatch[1]), 'utf8');
css = css.replace(/url\(\.\/([^)]+\.woff2)\)/g, (whole, file) => {
  const fontPath = path.join(assets, file);
  if (!fs.existsSync(fontPath)) return whole;
  return `url(data:font/woff2;base64,${fs.readFileSync(fontPath).toString('base64')})`;
});
html = html.replace(cssMatch[0], () => `<style>${css}</style>`);

const out = path.join(root, '鹈鹕骑行记.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${Buffer.byteLength(html)} bytes)`);
