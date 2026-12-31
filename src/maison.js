'use strict';
// Passage de l'ancien nom au nouveau sur le disque. Chaque étape est un simple changement de nom :
// si Windows refuse, tout reste comme avant et le launcher réessaie à la prochaine ouverture.
const fs = require('fs'), fsp = fs.promises, path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { NOM, COURT } = require('./ancien');
const OLD = { root: NOM, engine: `${COURT} Engine`, exe: `${NOM} GTA6.exe`, user: `${NOM} Launcher`, app: `${NOM} Launcher.exe` };
// « RereLab » tout court existe déjà chez certains, avec d'autres données : on n'y touche jamais, sauf si la 3.1 y a rangé le jeu.
const MID = 'RereLab', NEW = { root: 'RereLab Launcher', engine: 'RereLab Engine', exe: 'RereLab GTA6.exe', user: 'RereLab Launcher', app: 'RereLab Launcher.exe' };
const has = (p) => fs.existsSync(p);

/** Dossier des réglages du launcher. À appeler avant toute autre chose, pendant que rien n'y est ouvert. */
function userData(appData) {
  const old = path.join(appData, OLD.user), next = path.join(appData, NEW.user);
  if (has(path.join(old, 'settings.json')) && !has(path.join(next, 'settings.json'))) {
    // Un dossier vide au nouveau nom ne doit pas bloquer le changement. rmdir refuse un dossier qui contient quelque chose.
    try { if (has(next)) fs.rmdirSync(next); fs.renameSync(old, next); } catch { return old; }
  }
  return next;
}
/** Le dossier qui contient vraiment le moteur et les parties. */
function root(base) {
  const at = (n) => path.join(base, n), used = (d) => [path.join('Profil', '7952987A'), OLD.engine, NEW.engine].some((n) => has(path.join(d, n)));
  return [NEW.root, MID, OLD.root].map(at).find(used) || (has(path.join(at(OLD.root), 'Profil')) ? at(OLD.root) : at(NEW.root));
}
const inside = (p, dir) => { const a = path.resolve(p).toLowerCase(), b = path.resolve(dir).toLowerCase(); return a === b || a.startsWith(b + path.sep); };
/** Remplace le début de tous les chemins rangés sous « from », où qu'ils soient dans les réglages. */
function repoint(v, from, to) {
  if (typeof v === 'string') return path.isAbsolute(v) && inside(v, from) ? path.join(to, path.relative(from, v)) : v;
  if (Array.isArray(v)) return v.map((x) => repoint(x, from, to));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, repoint(x, from, to)]));
  return v;
}
/** Renomme les dossiers du moteur. Renvoie les réglages du moteur, corrigés selon ce qui est vraiment sur le disque. */
async function settle(base, engine) {
  const old = path.join(base, OLD.root), next = path.join(base, NEW.root);
  if (root(base) === old) {
    try { if (has(next)) await fsp.rmdir(next); await fsp.rename(old, next); } catch (e) { console.error('dossier gardé :', e.code); }
  }
  const now = root(base), eOld = path.join(now, OLD.engine), eNew = path.join(now, NEW.engine);
  if (has(eOld) && !has(eNew)) await fsp.rename(eOld, eNew).catch((e) => console.error('moteur gardé :', e.code));
  if (!engine) return engine;
  let g = now === old ? engine : repoint(engine, old, now);
  if (has(eNew)) g = repoint(g, eOld, eNew);
  return g;
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
/** Lit la liste des changements : en-tête, puis icône et nom affiché du nouveau programme. */
async function readPatch(file) {
  const p = zlib.inflateSync(await fsp.readFile(file)), n = p.readUInt32LE(0), h = JSON.parse(p.subarray(4, 4 + n));
  return { h, head: p.subarray(4 + n, 4 + n + h.head), res: p.subarray(4 + n + h.head) };
}
/** Le fichier porte-t-il déjà le bon logo et le bon nom ? On ne lit que la partie qui change. */
async function dressed(file, { h, head, res }) {
  let f; try { f = await fsp.open(file, 'r'); } catch { return false; }
  try {
    if ((await f.stat()).size !== h.size) return false;
    const a = Buffer.alloc(head.length), b = Buffer.alloc(res.length); await f.read(a, 0, a.length, 0); await f.read(b, 0, b.length, h.at);
    return a.equals(head) && b.equals(res);
  } finally { await f.close(); }
}
/** Met « make » à la place d'un fichier, même si Windows est en train de s'en servir : l'ancien est mis de côté. */
async function swap(to, make) {
  const aside = `${to}.${Date.now()}.ancien`, there = has(to);
  if (there) await fsp.rename(to, aside);
  try { await make(); } catch (e) { if (there) await fsp.rename(aside, to); throw e; }
}
/**
 * Prépare « RereLab Launcher.exe » avec le R et le nom RéRéLab. Seuls l'icône et le nom affiché changent.
 * L'ancien programme devient le même fichier : une icône encore épinglée dessus montre le bon logo.
 * Renvoie vrai quand le nouveau programme est prêt.
 */
async function program(dir, patchFile) {
  const old = path.join(dir, OLD.app), to = path.join(dir, NEW.app), patch = await readPatch(patchFile), { h, head, res } = patch;
  if (!await dressed(to, patch)) {
    let done = false;
    for (const from of [old, to]) {
      if (!has(from)) continue;
      const src = await fsp.readFile(from), cut = h.sources[sha(src)];
      if (cut === undefined) continue;
      const out = Buffer.concat([head, src.subarray(h.head, h.at), res, src.subarray(h.at + cut)]);
      if (sha(out) !== h.to) continue;
      await fsp.writeFile(`${to}.tmp`, out); await swap(to, () => fsp.rename(`${to}.tmp`, to)); done = true; break;
    }
    if (!done) return false;
  }
  if (has(old) && !await dressed(old, patch)) await swap(old, () => fsp.link(to, old).catch(() => fsp.copyFile(to, old))).catch((e) => console.error('ancien programme gardé :', e.code));
  return true;
}
/** Efface les programmes mis de côté. Ceux qui servent encore partiront la prochaine fois. */
async function tidy(dir) {
  for (const f of await fsp.readdir(dir).catch(() => [])) if ([OLD.app, NEW.app].some((n) => f.startsWith(`${n}.`)) && /\.exe\.\d+\.ancien$/.test(f)) await fsp.unlink(path.join(dir, f)).catch(() => {});
}
module.exports = { OLD, NEW, userData, root, repoint, settle, program, tidy };
