// Refreshes site/js/stats.js with current numbers from Roblox. Run: node update-stats.mjs
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('./site/js/games.js', import.meta.url);
const ids = [...(await readFile(file, 'utf8')).matchAll(/universe: '(\d+)'/g)].map(m => m[1]);
const get = async path => {
  const res = await fetch(`https://games.roblox.com/v1/games${path}?universeIds=${ids}`);
  if (!res.ok) throw new Error(`Roblox answered ${res.status} for ${path || '/'}`);
  return (await res.json()).data;
};
const [info, votes] = await Promise.all([get(''), get('/votes')]);
if (info.length !== ids.length) throw new Error(`Asked for ${ids.length} games, got ${info.length}. Nothing was written.`);

// Keep the last reading from an earlier day, so the site can show which game grew most since then.
const out_file = new URL('./site/js/stats.js', import.meta.url), today = new Date().toLocaleDateString('en-CA');
let old = null;
try { old = JSON.parse((await readFile(out_file, 'utf8')).match(/=\s*(\{[\s\S]*\});/)[1]); } catch {}
const fresh = old && old.updated !== today, since = fresh ? old.updated : old?.since ?? today;
const games = Object.fromEntries(ids.map(id => {
  const g = info.find(x => String(x.id) === id), v = votes.find(x => String(x.id) === id), was = old?.games?.[id];
  const gain = fresh ? g.visits - was.visits : was?.gain ?? 0;
  return [id, { visits: g.visits, favourites: g.favoritedCount, likes: v.upVotes, gain: Math.max(0, gain) }];
}));
const out = JSON.stringify({ updated: today, since, games }, null, 2);
await writeFile(out_file,
  `/* Written by update-stats.mjs. Run \`node update-stats.mjs\` to refresh it from Roblox. */\nwindow.ASTRON_STATS = ${out};\n`);
console.log('Updated. Total visits:', Object.values(games).reduce((n, g) => n + g.visits, 0).toLocaleString('en-GB'));
