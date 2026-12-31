'use strict';
// RéRé Engine : le moteur RéRéLab, tiré de Bedrock (sanzaru-js) et de Vodka (skuza), licence GPL-3.0 ou ultérieure.
// Un seul dossier, tout compris : le programme, ses shaders, DLSS, FSR, XeSS, les licences et le code source.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const { UserError } = require('./lib'), { NEW } = require('./maison');
const VERSION = '2.1', NOTE = 'MODIFICATIONS.txt', MARK = 'moteur.json', TWO = 'RereLab Engine 2', LIBS = ['dlss', 'fsr', 'xess', 'streamline', 'mfg'];
const SHA = '3b95ee907ec864434c1fbac8702b4cdb03cac501cc20078c6c3b1a33ef14bf07';
const isFile = (p) => fsp.stat(p).then((s) => s.isFile(), () => false), isDir = (p) => fsp.stat(p).then((s) => s.isDirectory(), () => false);
const hash = (f) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('error', no).on('end', () => ok(h.digest('hex'))); });
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
/** Est-ce le moteur RéRéLab, et pas celui d'avant ? */
const isNew = async (dir) => !!dir && await isFile(path.join(dir, NEW.exe)) && await isFile(path.join(dir, MARK));
/** Le moteur complet, prêt à être copié. */
const isPack = async (dir) => await isNew(dir) && await isFile(path.join(dir, NOTE)) && await isDir(path.join(dir, 'shader-bedrock')) && await isDir(path.join(dir, 'dlss'));

/** Cherche le dossier du moteur dans ces endroits, et un peu en dessous : le zip extrait a deux ou trois niveaux. */
async function find(places, depth = 3) {
  for (const p of places.filter(Boolean)) {
    if (await isPack(p)) return p;
    if (depth) for (const e of await fsp.readdir(p, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory() || !/rerelab|fichiers|2e|pc/i.test(e.name)) continue;
      const r = await find([path.join(p, e.name)], depth - 1); if (r) return r;
    }
  }
  return null;
}
async function walk(dir, rel = '', out = []) {
  for (const e of await fsp.readdir(path.join(dir, rel), { withFileTypes: true })) {
    if (/\.(log|dmp)$/i.test(e.name)) continue;
    const r = path.join(rel, e.name);
    if (e.isDirectory()) await walk(dir, r, out); else if (e.isFile()) out.push([r, (await fsp.stat(path.join(dir, r))).size]);
  }
  return out;
}
/** Copie dans un dossier provisoire, vérifie, puis met en place. Les mods du joueur et le moteur d'avant sont gardés. */
async function install(from, root, stamp, progress = () => {}) {
  if (await hash(path.join(from, NEW.exe)) !== SHA) throw new UserError('Ce moteur n’est pas celui que RéRéLab connaît. Rien n’a été copié.');
  const dir = path.join(root, NEW.engine), tmp = `${dir}.tmp`, files = await walk(from), total = files.reduce((a, f) => a + f[1], 0);
  if (!files.some(([f]) => /^licen[cs]e/i.test(f))) throw new UserError('Un fichier du moteur manque. Reprends le dossier en entier.');
  await fsp.mkdir(root, { recursive: true });
  const st = await fsp.statfs(root); if (st.bavail * st.bsize < total + 15e9) throw new UserError('Il faut environ 15 Go libres pour le moteur et ses shaders.');
  await fsp.rm(tmp, { recursive: true, force: true }); let done = 0;
  try {
    for (const [f, size] of files) {
      const to = path.join(tmp, f); await fsp.mkdir(path.dirname(to), { recursive: true });
      await fsp.copyFile(path.join(from, f), to); if ((await fsp.stat(to)).size !== size) throw new UserError('La copie n’est pas complète. Réessaie.');
      progress(done += size, total);
    }
    if (await hash(path.join(tmp, NEW.exe)) !== SHA) throw new UserError('La copie n’est pas complète. Réessaie.');
    for (const n of ['mods', 'plugins']) if (await isDir(path.join(dir, n)) && !await isDir(path.join(tmp, n))) await fsp.cp(path.join(dir, n), path.join(tmp, n), { recursive: true, preserveTimestamps: true });
    await aside(root, [dir], stamp);
    await fsp.rename(tmp, dir);
  } finally { await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
  return dir;
}
/** Met des dossiers de côté, ensemble et datés. Rien n'est effacé. */
async function aside(root, dirs, stamp) {
  const to = path.join(root, `Ancien moteur ${stamp}`), moved = [];
  for (const d of dirs) if (await isDir(d) && path.resolve(d).startsWith(path.resolve(root) + path.sep)) { await fsp.mkdir(to, { recursive: true }); await fsp.rename(d, path.join(to, path.basename(d))); moved.push(d); }
  return moved;
}
/**
 * La 3.8.0 avait deux moteurs côte à côte. Le nouveau reçoit les DLSS, FSR et XeSS, et devient le seul.
 * Son dossier et son cache ne changent pas de place : les shaders déjà préparés restent bons.
 */
async function unify(root, g) {
  const two = path.join(root, TWO); if (!g?.dir || await isNew(g.dir) || !await isNew(two)) return null;
  for (const n of LIBS) {
    const from = path.join(g.dir, n), to = path.join(two, n); if (!await isDir(from) || await isDir(to)) continue;
    await fsp.rm(`${to}.tmp`, { recursive: true, force: true }); await fsp.cp(from, `${to}.tmp`, { recursive: true, preserveTimestamps: true }); await fsp.rename(`${to}.tmp`, to);
  }
  const cacheDir = path.join(root, 'Cache 2'); await fsp.mkdir(cacheDir, { recursive: true });
  const next = { ...g, dir: two, cacheDir, themed: true, logo: 5, exe: NEW.exe }; delete next.oldMenu; return next;
}
/** Range l'ancien moteur, une fois les réglages enregistrés. */
const retire = (root, old, now, stamp) => aside(root, [old.dir, old.cacheDir, path.join(root, 'Reparation')].filter((d) => d && !same(d, now.dir) && !same(d, now.cacheDir)), stamp);
module.exports = { VERSION, SHA, MARK, isNew, isPack, find, install, unify, retire, aside };
