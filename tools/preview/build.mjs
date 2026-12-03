import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const r = await build({ entryPoints: [path.join(root, 'tools/preview/schwalbe-preview.js')], bundle: true, format: 'esm', write: false, target: 'es2022', loader: { '.glb': 'base64', '.json': 'json' }, logLevel: 'warning' });
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/schwalbe-preview.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0"><script type="module">${r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
console.log('OK');
