'use strict';
// Garde les réglages du jeu d'avant chaque changement fait dans le launcher, pour pouvoir y revenir.
const fsp = require('fs/promises'), path = require('path');
const { UserError } = require('./lib');
const KEEP = 20, box = (root) => path.join(root, 'Reglages'), ini = (dataDir) => path.join(dataDir, '7952987A', 'settings.ini');
const same = (a, b) => a.text === b.text && JSON.stringify(a.launch) === JSON.stringify(b.launch);

async function list(root) {
  const out = [];
  for (const n of (await fsp.readdir(box(root)).catch(() => [])).filter((x) => /^\d{13}\.json$/.test(x)).sort().reverse()) {
    try { out.push({ id: n.slice(0, 13), at: Number(n.slice(0, 13)), ...JSON.parse(await fsp.readFile(path.join(box(root), n), 'utf8')) }); } catch {}
  }
  return out;
}
/** Note l'état actuel avant un changement. Plusieurs petits changements d'affilée ne font qu'une seule ligne. */
async function keep(root, g, why, now = Date.now()) {
  const all = await list(root), last = all[0], cur = { why, text: await fsp.readFile(ini(g.dataDir), 'utf8').catch(() => ''), launch: g.launch };
  if (last && (same(last, cur) || (last.why === why && now - last.at < 120000))) return false;
  await fsp.mkdir(box(root), { recursive: true });
  const f = path.join(box(root), `${now}.json`);
  await fsp.writeFile(`${f}.tmp`, JSON.stringify(cur)); await fsp.rename(`${f}.tmp`, f);
  for (const o of all.slice(KEEP - 1)) await fsp.unlink(path.join(box(root), `${o.id}.json`)).catch(() => {});
  return true;
}
/** Remet un état. Celui en place est noté avant. Renvoie les options de lancement à reprendre. */
async function back(root, g, id) {
  const s = (await list(root)).find((x) => x.id === id);
  if (!s) throw new UserError('Ces réglages ne sont plus gardés.');
  await keep(root, g, 'Avant un retour en arrière');
  await fsp.mkdir(path.dirname(ini(g.dataDir)), { recursive: true });
  await fsp.writeFile(`${ini(g.dataDir)}.tmp`, s.text); await fsp.rename(`${ini(g.dataDir)}.tmp`, ini(g.dataDir));
  return s.launch;
}
module.exports = { list, keep, back };
