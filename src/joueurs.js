'use strict';
// Profils de joueur : chacun a sa propre partie. Celle du joueur actif est dans le dossier du jeu, les autres attendent dans « Joueurs ».
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { UserError } = require('./lib');
const TITLE_ID = '7952987A', MAX = 12;
const isDir = (p) => fsp.stat(p).then((s) => s.isDirectory(), () => false);
const base = (root) => path.join(root, 'Joueurs');
const file = (root) => path.join(base(root), 'joueurs.json');
const kept = (root, id) => path.join(base(root), id, 'saves');
const live = (dataDir) => path.join(dataDir, TITLE_ID, 'saves');

async function write(root, d) {
  await fsp.mkdir(base(root), { recursive: true });
  await fsp.writeFile(`${file(root)}.tmp`, JSON.stringify(d, null, 2)); await fsp.rename(`${file(root)}.tmp`, file(root));
  return d;
}
/** Lit la liste. Un changement coupé en plein milieu (panne, PC éteint) est terminé ici. */
async function read(root, dataDir) {
  let d;
  try { d = JSON.parse(await fsp.readFile(file(root), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new UserError('La liste des profils est illisible.'); }
  if (!d) return { current: 'j1', list: [{ id: 'j1', name: 'Joueur 1' }] };
  if (d.next) { await finish(root, dataDir, d); }
  return d;
}
async function finish(root, dataDir, d) {
  const from = kept(root, d.current), to = kept(root, d.next), now = live(dataDir);
  // Tant que la partie suivante attend dans son dossier, celle qui est en place est encore celle du joueur actuel.
  if (await isDir(to)) {
    if (await isDir(now)) { await fsp.mkdir(path.dirname(from), { recursive: true }); await fsp.rename(now, from); }
    await fsp.mkdir(path.dirname(now), { recursive: true });
    try { await fsp.rename(to, now); } catch (e) {
      if (await isDir(from)) await fsp.rename(from, now);
      delete d.next; await write(root, d); throw e;
    }
  }
  d.current = d.next; delete d.next; await write(root, d);
}
const clean = (name, list, self) => {
  const n = String(name ?? '').replace(/[\u0000-\u001f]/g, '').trim();
  if (!n || n.length > 20) throw new UserError('Choisis un nom de 1 à 20 caractères.');
  if (list.some((p) => p.id !== self && p.name.toLowerCase() === n.toLowerCase())) throw new UserError('Ce nom est déjà pris.');
  return n;
};
async function use(root, dataDir, id) {
  const d = await read(root, dataDir);
  if (!d.list.some((p) => p.id === id)) throw new UserError('Ce profil n’existe plus.');
  if (id === d.current) return d;
  await fsp.mkdir(kept(root, id), { recursive: true });
  d.next = id; await write(root, d); await finish(root, dataDir, d);
  return d;
}
/** Nouveau joueur : sa partie est vide, le jeu recommence donc à zéro. */
async function create(root, dataDir, name) {
  const d = await read(root, dataDir);
  if (d.list.length >= MAX) throw new UserError(`Tu as déjà ${MAX} profils.`);
  const id = `j${Date.now()}`;
  d.list.push({ id, name: clean(name, d.list) }); await write(root, d);
  return use(root, dataDir, id);
}
async function rename(root, dataDir, id, name) {
  const d = await read(root, dataDir), p = d.list.find((x) => x.id === id);
  if (!p) throw new UserError('Ce profil n’existe plus.');
  p.name = clean(name, d.list, id); return write(root, d);
}
/** Liste pour l'écran, avec la date de la dernière partie de chacun. */
async function all(root, dataDir, newest) {
  const d = await read(root, dataDir);
  return Promise.all(d.list.map(async (p) => ({ ...p, current: p.id === d.current, at: await newest(p.id === d.current ? live(dataDir) : kept(root, p.id)).catch(() => 0) || 0 })));
}
module.exports = { read, use, create, rename, all };
