import { build } from 'esbuild'; import fs from 'node:fs'; import { materials } from '../data/new/materials.js';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' } });
fs.mkdirSync('dist', { recursive: true });
// pictures, shapes and light of the new state travel inside the page, so it still opens with a double-click
const data = (id, file) => `<script type="text/plain" id="${id}">${fs.readFileSync(file).toString('base64')}</script>`, T = 'data/new/textures/', N = 'data/new/built/', used = new Set(['view', 'grass']);
for (const m of Object.values(materials)) { if (m.map) used.add(m.map); const n = m.relief ?? (m.bump && m.map ? m.map + '_n' : null); if (n && fs.existsSync(`${T}${n}.webp`)) used.add(n); }
const blobs = [data('d-geometry', N + 'geometry.bin.gz'), data('d-day', N + 'light-day.webp'), data('d-evening', N + 'light-evening.webp'), ...[...used].map((t) => data('t-' + t, `${T}${t}.webp`))].join('\n');
fs.writeFileSync('dist/house-tour.html', fs.readFileSync('src/page.html', 'utf8').replace('<!--DATA-->', () => blobs).replace('/*BUNDLE*/', () => r.outputFiles[0].text.replaceAll('</script', '<\\/script')));
fs.mkdirSync('public', { recursive: true }); fs.copyFileSync('dist/house-tour.html', 'public/index.html'); // the page that Cloudflare serves
console.log('dist/house-tour.html', (fs.statSync('dist/house-tour.html').size / 1048576).toFixed(1) + ' MB');
