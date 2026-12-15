// Bundles the web app into dist/assets/www (IIFE, minified, ES2018 / Chrome 61 target).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const test = process.argv.includes('--test');
const outDir = path.join(root, test ? 'dist-test/assets/www' : 'dist/assets/www');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
fs.rmSync(path.dirname(path.dirname(outDir)), { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'fonts'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/js/main.js')], outfile: path.join(outDir, 'app.js'),
  bundle: true, format: 'iife', minify: !test, target: ['chrome61'], legalComments: 'none',
  define: { __VERSION__: JSON.stringify(pkg.version), __TEST__: test ? 'true' : 'false' },
  logLevel: 'warning',
});
await build({ entryPoints: [path.join(root, 'src/css/app.css')], outfile: path.join(outDir, 'app.css'), bundle: false, minify: true, target: ['chrome61'], logLevel: 'warning', loader: { '.css': 'css' } });
fs.copyFileSync(path.join(root, 'src/index.html'), path.join(outDir, 'index.html'));
fs.copyFileSync(path.join(root, 'src/boot.js'), path.join(outDir, 'boot.js'));
for (const f of fs.readdirSync(path.join(root, 'src/fonts'))) fs.copyFileSync(path.join(root, 'src/fonts', f), path.join(outDir, 'fonts', f));
const size = fs.statSync(path.join(outDir, 'app.js')).size;
console.log(`web build ok -> ${path.relative(root, outDir)} (app.js ${(size / 1024).toFixed(0)} KB, version ${pkg.version}${test ? ', TEST build' : ''})`);
