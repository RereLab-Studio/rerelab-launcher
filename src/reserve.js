'use strict';
// Copies de sécurité : les parties avant chaque lancement, et une réserve pour réparer le moteur.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { UserError } = require('./lib');
const TITLE_ID = '7952987A', KEEP = 10;
const isDir = (p) => fsp.stat(p).then((s) => s.isDirectory(), () => false);

async function walk(dir, rel = '', out = []) {
  for (const e of await fsp.readdir(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) await walk(dir, r, out);
    else if (e.isFile()) out.push(r);
  }
  return out;
}
const hash = (file) => new Promise((ok, ko) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('error', ko).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))); });
async function copy(from, to) { await fsp.mkdir(path.dirname(to), { recursive: true }); await fsp.copyFile(from, `${to}.tmp`); await fsp.rename(`${to}.tmp`, to); }

// ---------- Parties ----------
const backupsDir = (root) => path.join(root, 'Sauvegardes');
/** Empreinte rapide : noms, tailles et dates. */
async function stamp(dir) {
  const h = crypto.createHash('sha256');
  for (const f of (await walk(dir)).sort()) { const s = await fsp.stat(path.join(dir, f)); h.update(`${f}|${s.size}|${Math.round(s.mtimeMs)}\n`); }
  return h.digest('hex');
}
/** Copies d'un joueur. Celles d'avant les profils n'ont pas de nom : elles sont au premier joueur. */
async function listBackups(root, player = 'j1') {
  const names = (await fsp.readdir(backupsDir(root)).catch(() => [])).filter((n) => /^\d{13}$/.test(n)).sort().reverse();
  const owner = await Promise.all(names.map((n) => fsp.readFile(path.join(backupsDir(root), n, 'joueur.txt'), 'utf8').catch(() => 'j1')));
  return names.filter((_, i) => owner[i] === player).map((n) => ({ id: n, at: Number(n) }));
}
/** Copie la partie si elle a changé depuis la dernière copie. Garde les dix plus récentes. */
async function backup(root, dataDir, player = 'j1', now = Date.now()) {
  const src = path.join(dataDir, TITLE_ID, 'saves');
  if (!await isDir(src) || !(await walk(src)).length) return null;
  const mark = await stamp(src), old = await listBackups(root, player);
  if (old.length && await fsp.readFile(path.join(backupsDir(root), old[0].id, 'empreinte.txt'), 'utf8').catch(() => '') === mark) return old[0].id;
  const id = String(now), tmp = path.join(backupsDir(root), `${id}.tmp`);
  await fsp.rm(tmp, { recursive: true, force: true });
  await fsp.cp(src, path.join(tmp, 'saves'), { recursive: true, preserveTimestamps: true });
  await fsp.writeFile(path.join(tmp, 'empreinte.txt'), mark);
  await fsp.writeFile(path.join(tmp, 'joueur.txt'), player);
  await fsp.rename(tmp, path.join(backupsDir(root), id));
  for (const b of (await listBackups(root, player)).slice(KEEP)) await fsp.rm(path.join(backupsDir(root), b.id), { recursive: true, force: true });
  return id;
}
/** Remet une copie. La partie actuelle est d'abord copiée elle aussi. */
async function restore(root, dataDir, id, player = 'j1') {
  if (!(await listBackups(root, player)).some((b) => b.id === id) || !await isDir(path.join(backupsDir(root), id, 'saves'))) throw new UserError('Cette copie n’existe plus.');
  const dst = path.join(dataDir, TITLE_ID, 'saves'), next = `${dst}.nouveau`, old = `${dst}.ancien`;
  await fsp.rm(next, { recursive: true, force: true });
  await fsp.cp(path.join(backupsDir(root), id, 'saves'), next, { recursive: true, preserveTimestamps: true });
  await backup(root, dataDir, player);
  await fsp.rm(old, { recursive: true, force: true });
  if (await isDir(dst)) await fsp.rename(dst, old);
  await fsp.rename(next, dst);
  await fsp.rm(old, { recursive: true, force: true });
}

// ---------- Moteur ----------
const reserveDir = (root) => path.join(root, 'Reparation');
const listFile = (root) => path.join(reserveDir(root), 'liste.json');
const hasReserve = (root) => fsp.stat(listFile(root)).then((s) => s.isFile(), () => false);
/** Range une copie saine du moteur. La liste est écrite en dernier : sans elle, la réserve ne compte pas. */
async function createReserve(root, engineDir, progress = () => {}) {
  const files = await walk(engineDir), sizes = await Promise.all(files.map(async (f) => (await fsp.stat(path.join(engineDir, f))).size));
  const total = sizes.reduce((a, b) => a + b, 0), st = await fsp.statfs(root);
  if (st.bavail * st.bsize < total + 5e9) throw new UserError('Il n’y a pas assez de place pour garder une copie de réparation.');
  const tmp = `${reserveDir(root)}.tmp`, list = {}; let done = 0;
  await fsp.rm(tmp, { recursive: true, force: true });
  for (const [i, f] of files.entries()) {
    const to = path.join(tmp, 'fichiers', f);
    await fsp.mkdir(path.dirname(to), { recursive: true });
    await fsp.copyFile(path.join(engineDir, f), to);
    list[f] = await hash(to); progress(done += sizes[i], total);
  }
  await fsp.writeFile(path.join(tmp, 'liste.json'), JSON.stringify(list));
  await fsp.rm(reserveDir(root), { recursive: true, force: true });
  await fsp.rename(tmp, reserveDir(root));
}
// Les fichiers de réglages peuvent changer normalement : on les remet seulement s'ils manquent.
const EDITABLE = /\.(ini|json|cfg|conf|txt|toml|xml|log|ya?ml)$/i;
async function repair(root, engineDir, progress = () => {}, all = false) {
  const list = JSON.parse(await fsp.readFile(listFile(root), 'utf8')), names = Object.keys(list), fixed = [], lost = [];
  for (const [i, f] of names.entries()) {
    const dst = path.join(engineDir, f), src = path.join(reserveDir(root), 'fichiers', f);
    const now = await hash(dst).catch((e) => { if (e.code === 'ENOENT') return null; throw e; });
    if (now === null && await hash(`${dst}.pause`).then(() => true, () => false)) { progress(i + 1, names.length); continue; } // mod mis en pause : il ne manque pas
    if (now === null || (now !== list[f] && (all || !EDITABLE.test(f)))) {
      if (await hash(src).catch(() => null) === list[f]) { await copy(src, dst); fixed.push(f); } else lost.push(f);
    }
    progress(i + 1, names.length);
  }
  return { checked: names.length, fixed: fixed.length, lost: lost.length };
}
/** Remplace un fichier dans la réserve, s'il y est encore dans la version attendue. */
async function updateReserve(root, name, oldHash, data) {
  const list = await fsp.readFile(listFile(root), 'utf8').then(JSON.parse, () => null);
  if (!list || list[name] !== oldHash) return;
  const to = path.join(reserveDir(root), 'fichiers', name);
  await fsp.writeFile(`${to}.tmp`, data); await fsp.rename(`${to}.tmp`, to);
  list[name] = crypto.createHash('sha256').update(data).digest('hex');
  await fsp.writeFile(`${listFile(root)}.tmp`, JSON.stringify(list)); await fsp.rename(`${listFile(root)}.tmp`, listFile(root));
}
/** Suit le changement de nom d'un fichier du moteur. */
async function renameInReserve(root, from, to) {
  const list = await fsp.readFile(listFile(root), 'utf8').then(JSON.parse, () => null);
  if (!list || !list[from]) return;
  await fsp.copyFile(path.join(reserveDir(root), 'fichiers', from), path.join(reserveDir(root), 'fichiers', to));
  list[to] = list[from]; delete list[from];
  await fsp.writeFile(`${listFile(root)}.tmp`, JSON.stringify(list)); await fsp.rename(`${listFile(root)}.tmp`, listFile(root));
  await fsp.unlink(path.join(reserveDir(root), 'fichiers', from)).catch(() => {});
}
module.exports = { renameInReserve, updateReserve, backup, listBackups, restore, hasReserve, createReserve, repair };
