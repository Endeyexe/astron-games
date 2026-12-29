// Packs the site into one file, astron-games.html, that opens with a double-click and needs nothing
// beside it: the stylesheet, the scripts and every picture are written into the page.
// Run it again after changing anything in site/:  node build-single.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const site = new URL('./site/', import.meta.url);
const read = path => readFileSync(new URL(path, site));
const types = { webp: 'image/webp', png: 'image/png' };
const packed = path => `data:${types[path.split('.').pop()]};base64,${read(path).toString('base64')}`;

let page = read('index.html').toString(), swapped = 0;
const own = page.match(/(?:src|href)="(?!https:|#)[^"]*"/g).length; // every separate file the page asks for
const swap = (pattern, to) => { page = page.replace(pattern, (...found) => { swapped++; return to(...found); }); };

swap(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, path) => `<style>\n${read(path)}</style>`);

// The game screenshots are asked for by name from js/main.js, so they travel as a list it looks up.
const shots = readdirSync(new URL('assets/', site)).filter(name => /-\d\.webp$/.test(name)).map(name => `assets/${name}`);
const list = `<script>\nwindow.ASTRON_FILES = {\n${shots.map(path => `  '${path}': '${packed(path)}'`).join(',\n')}\n};\n</script>\n`;
let first = true;
swap(/<script src="(js\/[^"]+)" defer><\/script>/g, (_, path) => {
  const code = read(path).toString();
  if (/<\/script/i.test(code)) throw new Error(`${path} contains a closing script tag and cannot be written into the page.`);
  const out = `${first ? list : ''}<script>\n${code}</script>`;
  first = false;
  return out;
});

swap(/(src|href)="(assets\/[^"]+)"/g, (_, attr, path) => `${attr}="${packed(path)}"`);

if (swapped !== own) throw new Error(`The page asks for ${own} separate files but ${swapped} were packed in. Nothing was written.`);

const out = new URL('./astron-games.html', import.meta.url);
writeFileSync(out, page);
console.log(`astron-games.html written: ${swapped} files packed in, ${(page.length / 1048576).toFixed(1)} MB`);
