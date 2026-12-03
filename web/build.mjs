// Builds the Volapace UI into the Android app's assets (app/src/main/assets/www).
// Everything the UI needs ships inside the APK: the bundled UI (with React), pdf.js and its worker, and the fonts.
// Run: npm install && npm run build   (CI does this before Gradle)
import { build } from 'esbuild';
import { writeFileSync, mkdirSync, rmSync, copyFileSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'app', 'src', 'main', 'assets', 'www');
const nm = (p) => join(here, 'node_modules', p);
const dev = process.argv.includes('--dev');

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'vendor'), { recursive: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

// The UI: ES modules under src/, bundled from main.jsx (React included) into one app.js.
// DEV: dev builds add test books for the browser preview (open ?seed); production builds drop that code.
await build({
  entryPoints: [join(here, 'src', 'main.jsx')],
  outfile: join(out, 'app.js'),
  bundle: true,
  format: 'iife',
  target: 'chrome90',
  loader: { '.js': 'jsx' },
  jsx: 'transform',
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  define: { DEV: String(dev), 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
  logLevel: 'warning',
});

copyFileSync(nm('pdfjs-dist/build/pdf.min.js'), join(out, 'vendor', 'pdf.min.js'));
copyFileSync(nm('pdfjs-dist/build/pdf.worker.min.js'), join(out, 'vendor', 'pdf.worker.min.js'));
// Character maps and the 14 standard fonts: without them, PDFs that don't embed their fonts render badly.
cpSync(nm('pdfjs-dist/cmaps'), join(out, 'vendor', 'cmaps'), { recursive: true });
cpSync(nm('pdfjs-dist/standard_fonts'), join(out, 'vendor', 'standard_fonts'), { recursive: true });

const FONTS = [
  ['Geist', 'geist-sans', 'geist-sans-latin', [400, 500, 600, 700]],
  ['Bricolage Grotesque', 'bricolage-grotesque', 'bricolage-grotesque-latin', [700, 800]],
  ['Newsreader', 'newsreader', 'newsreader-latin', [400, 500, 600]],
];
let css = '';
for (const [family, pkg, base, weights] of FONTS) {
  for (const w of weights) {
    const file = `${base}-${w}-normal.woff2`;
    copyFileSync(nm(`@fontsource/${pkg}/files/${file}`), join(out, 'fonts', file));
    css += `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(fonts/${file}) format("woff2")}\n`;
  }
}
writeFileSync(join(out, 'fonts.css'), css);
copyFileSync(join(here, 'index.html'), join(out, 'index.html'));
console.log('Built Volapace UI into', out);
