'use strict';
// Mise à jour en un clic : le nouveau dossier « RereLab Launcher X » attend dans les Téléchargements, rien ne vient d'Internet.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
// Dans Electron, « fs » ouvre les .asar comme des dossiers. Pour les copier, il faut les vrais fichiers.
let raw = fs; try { raw = require('original-fs'); } catch {}
const { spawn } = require('child_process');
const FOLDER = /^RereLab Launcher (\d+\.\d+\.\d+)$/i, MAX = 200 * 2 ** 20;
const num = (v) => String(v).split('.').map(Number);
const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const sha = (file) => new Promise((ok, no) => { const h = crypto.createHash('sha256'); raw.createReadStream(file).on('data', (d) => h.update(d)).on('error', no).on('end', () => ok(h.digest('hex'))); });

/** Lit un petit fichier JSON rangé dans un .asar, sans rien exécuter. */
async function inside(asar, name) {
  const f = await raw.promises.open(asar, 'r');
  try {
    const h = Buffer.alloc(16); await f.read(h, 0, 16, 0);
    const start = 8 + h.readUInt32LE(4), len = h.readUInt32LE(12);
    if (h.readUInt32LE(0) !== 4 || len < 2 || len > 8e6) return null;
    const j = Buffer.alloc(len); await f.read(j, 0, len, 16);
    let n = JSON.parse(j.toString('utf8')); for (const p of name.split('/')) n = n.files?.[p];
    if (!n || n.unpacked || !(n.size >= 0 && n.size < 1e6)) return null;
    const b = Buffer.alloc(n.size); await f.read(b, 0, n.size, start + Number(n.offset));
    return JSON.parse(b.toString('utf8'));
  } finally { await f.close(); }
}
/** Vérifie un dossier : le fichier est entier, c'est bien notre launcher, et le numéro est le bon. */
async function check(dir) {
  const v = path.basename(dir).match(FOLDER)?.[1], asar = path.join(dir, 'app.asar');
  try {
    const s = await raw.promises.stat(asar); if (!v || !s.isFile() || s.size > MAX) return null;
    // L'empreinte écrite à côté dit si la copie est complète.
    const want = (await raw.promises.readFile(path.join(dir, 'Installer RereLab Launcher.cmd'), 'latin1')).match(/"([0-9a-f]{64})"/)?.[1], got = await sha(asar);
    if (!want || want !== got) return null;
    const pack = await inside(asar, 'package.json');
    if (pack?.name !== 'dreamrp-launcher' || pack.version !== v) return null;
    const news = await inside(asar, 'src/nouveautes.json').catch(() => null);
    return { version: v, asar, sha: got, size: s.size, news: (Array.isArray(news) && news.find((n) => n?.v === v)) || null };
  } catch { return null; }
}
/** La version la plus récente rangée dans les Téléchargements, si elle est plus récente que celle-ci. */
async function find(downloads, current) {
  const all = (await raw.promises.readdir(downloads, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory() && FOLDER.test(e.name) && newer(e.name.match(FOLDER)[1], current)).map((e) => e.name);
  for (const n of all.sort((a, b) => (newer(a.match(FOLDER)[1], b.match(FOLDER)[1]) ? -1 : 1))) { const r = await check(path.join(downloads, n)); if (r) return r; }
  return null;
}

/** L'échange se fait une fois le launcher fermé, par echange.js. Les trois fichiers sont dans son propre dossier « resources ». */
const places = (res) => ({ app: path.join(res, 'app.asar'), next: path.join(res, 'app-suivant.nouveau'), keep: path.join(res, 'app-precedent.sauvegarde') });
/** Copie le nouveau fichier à côté de l'ancien. Renvoie de quoi lancer l'échange : le launcher doit se fermer juste après. */
async function prepare({ from, sha: want, resources, work, exe, args = [], pid = process.pid }) {
  const p = places(resources);
  await raw.promises.copyFile(from, p.next);
  if (await sha(p.next) !== want) throw new Error('La copie n’est pas complète.');
  await fs.promises.mkdir(work, { recursive: true });
  const js = path.join(work, 'echange.js'), report = path.join(work, 'mise-a-jour.txt');
  await fs.promises.writeFile(js, await fs.promises.readFile(path.join(__dirname, 'echange.js')));
  await fs.promises.writeFile(report, '');
  return () => spawn(exe, [js], { detached: true, stdio: 'ignore', cwd: work, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', RERE_MAJ: JSON.stringify({ ...p, sha: want, exe, args, pid, report }) } }).unref();
}
/** La version gardée juste avant, pour revenir en arrière. */
async function previous(resources, current) {
  const f = places(resources).keep;
  try { const v = (await inside(f, 'package.json'))?.version; return /^\d+\.\d+\.\d+$/.test(v) && v !== current ? { version: v, asar: f, sha: await sha(f) } : null; } catch { return null; }
}
/** Ce que dit le dernier échange : null, 'ok', ou la raison de l'échec. Dit une seule fois. */
async function report(work) {
  const f = path.join(work, 'mise-a-jour.txt'), t = await fs.promises.readFile(f, 'utf8').catch(() => '');
  if (t) await fs.promises.writeFile(f, '');
  return t || null;
}
module.exports = { find, check, newer, prepare, previous, report, inside };
