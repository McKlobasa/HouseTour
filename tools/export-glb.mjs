import fs from 'node:fs'; import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildSolids } from '../src/house.js'; import { buildScene } from '../src/meshes.js';
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
import { states } from '../src/states.js'; import { useFinishes } from '../src/meshes.js';
const H = states.current.house; useFinishes(states.current.finishes);
const buf = await new GLTFExporter().parseAsync(buildScene(H, buildSolids(H)), { binary: true });
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/house-existing.glb', Buffer.from(buf)); console.log('dist/house-existing.glb', (buf.byteLength / 1024).toFixed(0) + ' KB');
