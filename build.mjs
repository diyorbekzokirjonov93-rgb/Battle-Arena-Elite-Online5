// Production build: one self-contained dist/index.html.
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const esbuild = createRequire(import.meta.url)('esbuild');
const out = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8' });
const css = await readFile('src/ui/styles.css', 'utf8');
let html = await readFile('index.html', 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script>${out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`)
  // the bundle runs as a classic script, after the markup above it
  ;
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
console.log(`dist/index.html — ${(html.length/1024).toFixed(0)} KB`);
