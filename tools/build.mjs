import { build } from 'esbuild'; import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { materials } from '../data/new/materials.js';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' } });
fs.mkdirSync('dist', { recursive: true });
// pictures, shapes and light of the new state travel inside the page, so it still opens with a double-click
const T = 'data/new/textures/', N = 'data/new/built/', used = new Set(['view', 'grass', 'outside']);
for (const m of Object.values(materials)) { if (m.map) used.add(m.map); const n = m.relief ?? (m.bump && m.map ? m.map + '_n' : null); if (n && fs.existsSync(`${T}${n}.webp`)) used.add(n); }
const files = [['d-geometry', N + 'geometry.bin.gz'], ['d-day', N + 'light-day.webp'], ['d-evening', N + 'light-evening.webp'], ...[...used].map((t) => ['t-' + t, `${T}${t}.webp`])];
const page = (blobs) => fs.readFileSync('src/page.html', 'utf8').replace('<!--DATA-->', () => blobs.join('\n')).replace('/*BUNDLE*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script'));
fs.writeFileSync('dist/house-tour.html', page(files.map(([id, file]) => `<script type="text/plain" id="${id}">${fs.readFileSync(file).toString('base64')}</script>`)));
// The website gets a small page with the same data in files next to it. Their names change with their content, so a browser keeps what it already has.
fs.rmSync('public', { recursive: true, force: true }); fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync('public/index.html', page(files.map(([id, file]) => { const b = fs.readFileSync(file), to = `data/${id}-${createHash('sha256').update(b).digest('hex').slice(0, 10)}${file.endsWith('.gz') ? '.bin' : '.webp'}`; fs.writeFileSync('public/' + to, b); return `<script type="text/plain" id="${id}" data-file="${to}"></script>`; })));
fs.writeFileSync('public/_headers', '/data/*\n  Cache-Control: public, max-age=31536000, immutable\n');
console.log('dist/house-tour.html', (fs.statSync('dist/house-tour.html').size / 1048576).toFixed(1) + ' MB');
