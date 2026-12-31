'use strict';
// Menu de jeu RéRéLab : une DLL à part, chargée par RéRé Engine seulement quand il est activé.
const fs = require('fs'), lib = require('./lib'), fsp = require('fs/promises'), path = require('path'), crypto = require('crypto');
const DLL = 'RereLab-Menu.dll', OWN = path.join(__dirname, '..', 'assets'), DEFAULT_KEY = 116, NOCLIP = 117;
// Touches que le jeu et RéRé Engine n’utilisent pas déjà (F4, F9, F10 et F12 sont prises).
const KEYS = { 45: 'Inser', 36: 'Début', 35: 'Fin', 46: 'Suppr', 33: 'Page haut', 34: 'Page bas', 106: 'Pavé *', 107: 'Pavé +', 109: 'Pavé -', 110: 'Pavé .', 111: 'Pavé /',
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [96 + i, `Pavé ${i}`])), ...Object.fromEntries([1, 2, 3, 5, 6, 7, 8, 11].map((n) => [111 + n, `F${n}`])) };
const dirs = (root) => { const d = path.join(root, 'Mod Menu'); return { d, bin: path.join(d, 'dll'), ini: path.join(d, 'config.ini'), log: path.join(d, 'menu.log') }; };
// La version publiée n'a ni la DLL du menu ni celle des trophées : leurs pages se cachent. Sur un PC qui les avait déjà, elles sont gardées à côté des réglages.
const PARTS = [['menu', DLL], ['trophees', 'RereLab-Trophees.dll']];
let kept = null;
const full = (d) => !!d && PARTS.every((p) => fs.existsSync(path.join(d, ...p)));
const base = () => (full(OWN) ? OWN : full(kept) ? kept : null);
const here = () => !!base();
const keepIn = (d) => { kept = d; };
/** Avant de passer à une version publiée : met de côté le menu et les trophées livrés avec celle-ci. */
async function keep() {
  if (!kept || !full(OWN)) return false;
  const copy = async (a, b) => { await fsp.mkdir(path.dirname(b), { recursive: true }); await fsp.writeFile(`${b}.tmp`, await fsp.readFile(a)); await fsp.rename(`${b}.tmp`, b); };
  const lic = path.join('menu', 'licences'), files = [...PARTS.map((p) => path.join(...p)), ...(await fsp.readdir(path.join(OWN, lic))).map((f) => path.join(lic, f)), ...(await fsp.readdir(path.join(OWN, 'menu'))).filter((f) => f.endsWith('.bin')).map((f) => path.join('menu', f))];
  for (const f of files) await copy(path.join(OWN, f), path.join(kept, f));
  return full(kept);
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/** Copie le menu à côté du moteur s’il manque ou s’il a changé. Renvoie le dossier à donner au moteur. */
async function install(root) {
  const SRC = path.join(base(), 'menu');
  const { d, bin } = dirs(root), next = await fsp.readFile(path.join(SRC, DLL)), to = path.join(bin, DLL);
  await fsp.mkdir(bin, { recursive: true });
  const now = await fsp.readFile(to).catch(() => null);
  if (!now || sha(now) !== sha(next)) { await fsp.writeFile(`${to}.tmp`, next); await fsp.rename(`${to}.tmp`, to); }
  // La DLL d'avant le changement de nom ferait un deuxième menu.
  await fsp.unlink(path.join(bin, `${require('./ancien').NOM}-Menu.dll`)).catch((e) => { if (e.code !== 'ENOENT') throw e; });
  await fsp.mkdir(path.join(d, 'licences'), { recursive: true });
  for (const f of await fsp.readdir(path.join(SRC, 'licences'))) await fsp.writeFile(path.join(d, 'licences', f), await fsp.readFile(path.join(SRC, 'licences', f)));
  await write(root, await read(root));
  return bin;
}
/** Depuis la 3.2, F5 ouvre le menu et F6 sert au noclip. Une touche choisie par le joueur est gardée. */
function modern(t) {
  const v = Number(t.match(/^version=(\d+)/m)?.[1]); if (v >= 5) return /^touche=\d+/m.test(t) ? t : t.replace(/^version=.*$/m, `$&\ntouche=${DEFAULT_KEY}`);
  if (v === 4) {  // 3.6 : R1 + flèche gauche remplace L2 + R2, et la protection des FPS attend que le joueur l'allume
    t = t.replace(/^version=.*$/m, 'version=5').replace(/^manette=0\r?$/m, 'manette=4'); if (!t.endsWith('\n')) t += '\n';
    for (const [k, x] of [['fps_auto', 0], ['fps_cible', 30]]) if (!new RegExp(`^valeur=${k}:`, 'm').test(t)) t += `valeur=${k}:${x}\n`;
    return t;
  }
  const fresh = !/^version=/m.test(t), old = Number(t.match(/^touche=(\d+)/m)?.[1]) || 45, k = old === 45 ? DEFAULT_KEY : old;
  t = t.replace(/^(version|touche)=.*\r?\n?/gm, '').replace(/^raccourci=noclip:116$/m, k === 116 && !t.includes(`:${NOCLIP}`) ? `raccourci=noclip:${NOCLIP}` : '$&');
  if (fresh && k !== NOCLIP && !/^raccourci=noclip:/m.test(t)) t += `${t && !t.endsWith('\n') ? '\n' : ''}raccourci=noclip:${NOCLIP}\n`;
  return modern(`version=4\ntouche=${k}\n${t}`);
}
const read = async (root) => modern(await fsp.readFile(dirs(root).ini, 'utf8').catch((e) => { if (e.code === 'ENOENT') return ''; throw e; }));
async function write(root, t) { const { d, ini } = dirs(root); await fsp.mkdir(d, { recursive: true }); await fsp.writeFile(`${ini}.tmp`, t); await fsp.rename(`${ini}.tmp`, ini); }
async function key(root) {
  const k = Number((await read(root).catch(() => '')).match(/^touche=(\d+)/m)?.[1]) || DEFAULT_KEY;
  return { code: k, name: KEYS[k] || `Touche ${k}` };
}
async function setKey(root, code) {
  if (!KEYS[code]) return false;
  const t = await read(root); if (new RegExp(`^raccourci=.*:${code}$`, 'm').test(t)) return false;
  await write(root, t.replace(/^touche=.*$/m, `touche=${code}`)); return true;
}
/** Les autres mods installés dans le moteur, actifs ou mis en pause. */
async function others(engineDir) {
  const out = [];
  for (const e of await fsp.readdir(path.join(engineDir, 'mods'), { withFileTypes: true }).catch(() => [])) {
    const m = e.isFile() && e.name.match(/^(.+)\.(dll|asi)(\.pause)?$/i);
    if (m) out.push({ name: m[1], file: e.name, on: !m[3] });
  }
  return out;
}
/** Ajoute des mods du jeu (.dll, .asi ou .zip) dans le dossier « mods ». Un fichier déjà là n'est jamais remplacé. */
async function add(engineDir, src, tmpRoot, unzip) {
  const dir = path.join(engineDir, 'mods'), have = new Set((await fsp.readdir(dir).catch(() => [])).map((n) => n.toLowerCase()));
  const put = async (files) => {
    const main = files.filter((f) => /\.(dll|asi)$/i.test(f.name)); if (!main.length) throw new lib.UserError('Aucun mod trouvé. Un mod du jeu est un fichier .dll ou .asi.');
    const near = new Set(main.map((f) => path.dirname(f.path))), all = [...main, ...files.filter((f) => /\.(ini|toml|json)$/i.test(f.name) && near.has(path.dirname(f.path)))];
    if (new Set(all.map((f) => f.name.toLowerCase())).size !== all.length) throw new lib.UserError('Ce mod contient plusieurs versions du même fichier. Extrais-le et dépose seulement celle que tu veux.');
    for (const f of all) if (have.has(f.name.toLowerCase()) || have.has(`${f.name.toLowerCase()}.pause`)) throw new lib.UserError(`« ${f.name} » est déjà installé.`);
    await fsp.mkdir(dir, { recursive: true });
    for (const f of all) await fsp.copyFile(f.path, path.join(dir, f.name), fs.constants.COPYFILE_EXCL);
    return main.map((f) => f.name.replace(/\.\w+$/, ''));
  };
  if (/\.(dll|asi)$/i.test(src)) return put([{ path: src, name: path.basename(src) }]);
  return lib.withSource(src, tmpRoot, unzip, async (d) => put(await lib.walk(d)));
}
/** Met un mod en pause ou le relance : seul le nom du fichier change, rien n'est supprimé. */
async function toggle(engineDir, file, on) {
  const m = (await others(engineDir)).find((x) => x.file === file);
  if (!m || m.on === on) return false;
  const dir = path.join(engineDir, 'mods'), to = on ? file.replace(/\.pause$/i, '') : `${file}.pause`;
  if (await fsp.stat(path.join(dir, to)).then(() => true, () => false)) return false;
  await fsp.rename(path.join(dir, file), path.join(dir, to)); return true;
}
/** Version (petit ou grand), côté, grandeur et boutons de manette : les mêmes lignes que dans les réglages du menu, en jeu. */
const LOOK = { petit: [1, 0, 1], droite: [0, 0, 1], taille: [100, 70, 150], manette: [4, 0, 4], direct: [0, 0, 1], langue: [0, 0, 3] };
async function look(root) {
  const t = await read(root).catch(() => '');
  return Object.fromEntries(Object.entries(LOOK).map(([k, [def, lo, hi]]) => { const m = t.match(new RegExp(`^${k}=(-?\\d+)`, 'm')); return [k, m ? Math.max(lo, Math.min(hi, Number(m[1]))) : def]; }));
}
async function setLook(root, values) {
  let t = await read(root);
  for (const [k, v] of Object.entries(values || {})) {
    if (!LOOK[k] || !Number.isInteger(v) || v < LOOK[k][1] || v > LOOK[k][2]) continue;
    t = t.replace(new RegExp(`^${k}=.*\\r?\\n?`, 'gm'), '').replace(/^(touche=.*)$/m, `$1\n${k}=${v}`);
  }
  await write(root, t);
}
// Ce que le joueur a fait dans le menu : ses options, ses modes, ses véhicules et ses endroits. Du texte simple, une ligne chacun.
const CARRY = { 'config.ini': /^[a-z_]{2,20}=[^\u0000-\u001f]{0,200}$/, 'modes.txt': /^[^\u0000-\u001f]{1,600}$/, 'vehicules.txt': /^[^\u0000-\u001f]{1,900}$/, 'lieux.txt': /^[^\u0000-\u001f]{1,300}$/ };
const lines = (t, ok) => String(t ?? '').slice(0, 2e5).split(/\r?\n/).filter((l) => ok.test(l)).slice(0, 600);
async function carry(root) {
  const { d } = dirs(root), out = {};
  for (const [f, ok] of Object.entries(CARRY)) { const l = lines(await fsp.readFile(path.join(d, f), 'utf8').catch(() => ''), ok); if (l.length) out[f] = l; }
  return out;
}
/** Remet ces fichiers. Ceux en place sont gardés à côté, avec « .avant ». */
async function bring(root, data) {
  const { d } = dirs(root); let n = 0; await fsp.mkdir(d, { recursive: true });
  for (const [f, ok] of Object.entries(CARRY)) {
    const l = Array.isArray(data?.[f]) ? lines(data[f].filter((x) => typeof x === 'string').join('\n'), ok) : []; if (!l.length) continue;
    const to = path.join(d, f), now = await fsp.readFile(to).catch(() => null);
    if (now) await fsp.writeFile(`${to}.avant`, now);
    await fsp.writeFile(`${to}.tmp`, `${l.join('\n')}\n`); await fsp.rename(`${to}.tmp`, to); n++;
  }
  return n;
}
/** Les menus qui font la même chose que le nôtre. ViceHook ne sert qu'à les charger : il reste s'il y a d'autres mods. */
async function rest(engineDir) {
  const all = (await others(engineDir)).filter((m) => m.on), twin = all.filter((m) => /^(kerosene|vicex)$/i.test(m.name)), host = all.filter((m) => /^vicehook$/i.test(m.name));
  const out = [];
  for (const m of [...twin, ...(all.length === twin.length + host.length ? host : [])]) if (await toggle(engineDir, m.file, false)) out.push(m.name);
  return out;
}
/** Ce que dit le journal du menu depuis le lancement : wait, ok, conflict ou error. */
async function status(root, since) {
  const { log } = dirs(root), s = await fsp.stat(log).catch(() => null);
  if (!s || s.mtimeMs < since) return 'wait';
  const t = await fsp.readFile(log, 'utf8').catch(() => '');
  if (/occupe déjà la place/.test(t)) return 'conflict';
  if (/n’a pas pu démarrer|n’est pas celle que le menu connaît/.test(t)) return 'error';
  return /Relié au jeu/.test(t) ? 'ok' : 'wait';
}
module.exports = { here, keepIn, keep, base, modern, install, key, setKey, others, add, toggle, look, setLook, carry, bring, rest, status, KEYS, DLL };
