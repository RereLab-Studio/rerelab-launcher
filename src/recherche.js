'use strict';
// Recherche du jeu sur ce PC, et vérification du dossier choisi.
const fsp = require('fs').promises;
const path = require('path');
const GAME_EXE = 'game_scarlett_master.exe';
const SKIP = /^(\$.*|windows(\.old)?|system volume information|recovery|perflogs|programdata|node_modules|\.git|temp|tmp|winsxs|windowsapps|proc|sys|dev|installation-en-cours)$/i;

// Programmes qu'on trouve à côté d'un jeu, mais qui ne le lancent pas.
const OTHER = /unins|setup|redist|crash|report|launcher|vodka|rerelab|kerosene|vicex|trainer|inject|^(gta5|gtaiv|playgtav|rdr2|fivem)/i;

/** Un programme Windows 64 bits, d'après son en-tête. */
async function isProgram(file) {
  let f;
  try {
    f = await fsp.open(file, 'r');
    const b = Buffer.alloc(4096), { bytesRead } = await f.read(b, 0, 4096, 0);
    const at = bytesRead > 64 && b.toString('latin1', 0, 2) === 'MZ' ? b.readUInt32LE(0x3c) : -1;
    return at > 0 && at + 6 <= bytesRead && b.toString('latin1', at, at + 4) === 'PE\0\0' && b.readUInt16LE(at + 4) === 0x8664;
  } catch { return false; } finally { await f?.close(); }
}
/** Les données de GTA 6 sont-elles là ? Seuls ces fichiers comptent, le reste du dossier est ignoré. */
async function hasData(dir, list) {
  if (list.some((e) => e.isFile() && e.name.toLowerCase() === 'appdata0.rpf')) return true;
  const pack = list.find((e) => e.isDirectory() && e.name.toLowerCase() === 'pack');
  return !!pack && (await fsp.readdir(path.join(dir, pack.name)).catch(() => [])).some((n) => /\.rpf$/i.test(n));
}
/** Cherche le fichier de lancement. S'il a un autre nom, c'est le plus gros programme posé à côté des données. */
async function check(dir) {
  const r = { dir, found: false, size: 0, file: GAME_EXE, renamed: false, data: false };
  const list = dir ? await fsp.readdir(dir, { withFileTypes: true }).catch(() => []) : [];
  r.data = await hasData(dir, list);
  const sizeOf = async (n) => { const st = await fsp.stat(path.join(dir, n)).catch(() => null); return st?.isFile() ? st.size : -1; };
  const exact = list.find((e) => e.name.toLowerCase() === GAME_EXE), n = exact ? await sizeOf(exact.name) : -1;
  if (n >= 0) return Object.assign(r, { found: true, size: n, file: exact.name });
  if (!r.data) return r;
  for (const e of list) {
    if (!e.isFile() || !/\.exe$/i.test(e.name) || OTHER.test(e.name)) continue;
    const size = await sizeOf(e.name);
    if (size > r.size && await isProgram(path.join(dir, e.name))) Object.assign(r, { found: true, renamed: true, size, file: e.name });
  }
  return r;
}
/** Accepte le fichier du jeu, son dossier, ou le dossier juste au-dessus. */
async function resolve(p) {
  const st = await fsp.stat(p).catch(() => null);
  if (st?.isFile()) {
    const dir = path.dirname(p), file = path.basename(p), c = await check(dir);
    if (file.toLowerCase() === GAME_EXE || (c.found && c.file === file)) return c;
    return c.data && /\.exe$/i.test(file) && await isProgram(p) ? { ...c, found: true, renamed: true, size: st.size, file } : { ...c, found: false };
  }
  for (const d of [p, path.join(p, 'game')]) { const c = await check(d); if (c.found) return c; }
  return check(p);
}
/** Le moteur attend le nom d'origine. On l'ajoute à côté, sans toucher au fichier trouvé ni prendre de place. */
async function adopt(c) {
  if (!c.renamed) return c;
  const from = path.join(c.dir, c.file), to = path.join(c.dir, GAME_EXE);
  await fsp.link(from, to).catch(() => fsp.copyFile(from, to, require('fs').constants.COPYFILE_EXCL));
  return { ...c, renamed: false, was: c.file };
}
/** Parcourt les disques niveau par niveau. `first` : dossiers à regarder d'abord. */
function search({ first = [], roots, maxDepth = 6, limitMs = 90000 }) {
  const s = { state: 'running', seen: 0, at: '', games: [] };
  const visited = new Set(), known = new Set(), end = Date.now() + limitMs;
  let stop = false;
  const add = async (dir) => { const k = path.resolve(dir).toLowerCase(); if (!known.has(k)) { known.add(k); s.games.push(await check(dir)); } };
  async function look(dir, depth, next) {
    const k = path.resolve(dir).toLowerCase();
    if (visited.has(k)) return; visited.add(k);
    s.seen++; s.at = dir;
    const list = await fsp.readdir(dir, { withFileTypes: true }).catch(() => []);
    if (list.some((e) => (e.isFile() && /^(game_scarlett_master\.exe|appdata0\.rpf)$/i.test(e.name)) || (e.isDirectory() && e.name.toLowerCase() === 'pack')) && (await check(dir)).found) { await add(dir); return; }
    if (depth < maxDepth) for (const e of list) if (e.isDirectory() && !SKIP.test(e.name)) next.push(path.join(dir, e.name));
  }
  const done = (async () => {
    for (const d of first) if (d && (await check(d)).found) await add(d);
    let level = roots;
    for (let depth = 0; level.length && depth <= maxDepth; depth++) {
      const next = []; let i = 0;
      await Promise.all(Array.from({ length: 16 }, async () => { while (i < level.length && !stop && Date.now() < end) await look(level[i++], depth, next); }));
      if (stop || Date.now() >= end) break;
      level = next;
    }
    s.state = stop ? 'stopped' : Date.now() >= end ? 'partial' : 'done'; s.at = '';
    return s;
  })();
  return { status: s, done, stop: () => { stop = true; } };
}
module.exports = { GAME_EXE, check, resolve, adopt, search };
