'use strict';
// Logique du launcher, sans dépendance à Electron pour pouvoir être testée seule.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const exists = (p) => fsp.access(p).then(() => true, () => false);
const isDir = (p) => fsp.stat(p).then((s) => s.isDirectory(), () => false);

class UserError extends Error {}

// ---------- Jeu ----------
const EDITIONS = [
  { exe: 'GTA5_Enhanced.exe', id: 'enhanced', name: 'GTA V Enhanced' },
  { exe: 'GTA5.exe', id: 'legacy', name: 'GTA V Legacy' },
];

async function names(dir) {
  try { return (await fsp.readdir(dir)).map((n) => n.toLowerCase()); } catch { return []; }
}

/** Dit ce que contient un dossier : { ok, dir, edition, name } ou { ok:false, reason }. */
async function inspectGame(input) {
  if (!input) return { ok: false, reason: 'none' };
  let dir = input;
  if (/\.exe$/i.test(input)) dir = path.dirname(input);
  if (!(await isDir(dir))) return { ok: false, reason: 'missing', dir };
  for (const candidate of [dir, path.join(dir, 'Content')]) {
    const list = await names(candidate);
    const ed = EDITIONS.find((e) => list.includes(e.exe.toLowerCase()));
    if (ed) return { ok: true, dir: candidate, edition: ed.id, name: ed.name };
  }
  const list = await names(dir);
  const sub = await names(path.join(dir, 'game'));
  if (/grand theft auto vi$|gta ?(6|vi)$/i.test(dir) || [...list, ...sub].includes('gameos.xvd')) {
    return { ok: false, reason: 'gta6', dir };
  }
  return { ok: false, reason: 'notgta', dir };
}

/** Extrait les dossiers de bibliothèque d'un libraryfolders.vdf de Steam. */
function steamLibraries(vdf) {
  return [...vdf.matchAll(/"path"\s+"([^"]+)"/g)].map((m) => m[1].replace(/\\\\/g, '\\'));
}

async function candidateGameDirs({ steamPath, rockstarDirs = [], epicManifests, drives = [] }) {
  const out = [...rockstarDirs];
  if (steamPath) {
    const libs = [steamPath];
    try { libs.push(...steamLibraries(await fsp.readFile(path.join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8'))); } catch {}
    for (const l of libs) {
      out.push(path.join(l, 'steamapps', 'common', 'Grand Theft Auto V'));
      out.push(path.join(l, 'steamapps', 'common', 'Grand Theft Auto V Enhanced'));
    }
  }
  if (epicManifests) {
    for (const f of await fsp.readdir(epicManifests).catch(() => [])) {
      if (!f.endsWith('.item')) continue;
      try {
        const m = JSON.parse(await fsp.readFile(path.join(epicManifests, f), 'utf8'));
        if (/grand theft auto v/i.test(m.DisplayName || '')) out.push(m.InstallLocation);
      } catch {}
    }
  }
  for (const d of drives) {
    for (const p of ['Program Files/Rockstar Games', 'Program Files/Epic Games', 'XboxGames', 'Games', 'Jeux', 'SteamLibrary/steamapps/common']) {
      for (const n of ['Grand Theft Auto V', 'Grand Theft Auto V Enhanced', 'GTAV', 'GTAVEnhanced']) out.push(path.join(d, p, n));
    }
  }
  return [...new Set(out.filter(Boolean))];
}

async function detectGames(sources) {
  const found = new Map();
  for (const dir of await candidateGameDirs(sources)) {
    const g = await inspectGame(dir);
    if (g.ok) found.set(g.dir.toLowerCase(), g);
  }
  return [...found.values()];
}

// ---------- FiveM ----------
/** Accepte le dossier FiveM ou FiveM.app et renvoie le dossier FiveM.app. */
async function resolveFiveM(dir) {
  if (!dir) return null;
  for (const c of [path.join(dir, 'FiveM.app'), dir]) {
    if (path.basename(c).toLowerCase() === 'fivem.app' ? await isDir(c) : await exists(path.join(c, 'CitizenFX.ini'))) return c;
  }
  return null;
}

/** Indique à FiveM (Legacy) où est le jeu, dans CitizenFX.ini. Garde le reste du fichier. */
async function setFiveMGamePath(app, gameDir) {
  const ini = path.join(app, 'CitizenFX.ini');
  let text = '';
  try { text = await fsp.readFile(ini, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const line = `IVPath=${gameDir}`;
  const current = text.match(/^IVPath=(.*?)\r?$/im);
  if (current && current[1].toLowerCase() === gameDir.toLowerCase()) return false;
  let next;
  if (current) next = text.replace(/^IVPath=.*?(\r?)$/im, (_, cr) => line + cr);
  else if (/^\[Game\]/im.test(text)) next = text.replace(/^\[Game\].*$/im, (m) => `${m.replace(/\r$/, '')}\r\n${line}`);
  else next = `[Game]\r\n${line}\r\n${text}`;
  if (text) await fsp.writeFile(ini + '.dreamrp-backup', text);
  await fsp.writeFile(ini, next);
  return true;
}

/** « https://cfx.re/join/abc123 », « cfx.re/join/abc123 » ou « abc123 » -> « abc123 ». */
function parseJoinCode(s) {
  const m = String(s || '').trim().match(/^(?:(?:https?:\/\/)?cfx\.re\/join\/)?([a-z0-9]{4,12})\/?$/i);
  return m ? m[1].toLowerCase() : null;
}

function readServerInfo(json) {
  const d = json && json.Data;
  if (!d) return null;
  return { players: Number(d.clients) || 0, max: Number(d.sv_maxclients || d.svMaxclients) || 0 };
}

// ---------- Archives ----------
const FORBIDDEN = /\.(exe|dll|asi|bat|cmd|ps1|vbs|js|msi|scr|com|lnk|reg|jar)$/i;

async function walk(dir, base = dir, out = []) {
  for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, base, out);
    else if (e.isFile()) out.push({ path: p, rel: path.relative(base, p), name: e.name, size: (await fsp.stat(p)).size });
  }
  return out;
}

/** Prépare une source (.zip, dossier ou fichier) dans tmp et appelle fn(dossier). */
async function withSource(src, tmpRoot, unzip, fn) {
  const st = await fsp.stat(src).catch(() => { throw new UserError('Ce fichier est introuvable.'); });
  if (st.isDirectory()) return fn(src);
  if (/\.(rar|7z)$/i.test(src)) throw new UserError('Les fichiers .rar et .7z ne sont pas pris en charge. Extrais l’archive, puis dépose le dossier ici.');
  if (!/\.zip$/i.test(src)) throw new UserError('Format non reconnu. Dépose un fichier .zip ou un dossier.');
  await fsp.mkdir(tmpRoot, { recursive: true });
  const tmp = await fsp.mkdtemp(path.join(tmpRoot, 'import-'));
  try {
    try { await unzip(src, { dir: tmp }); } catch { throw new UserError('Cette archive est abîmée ou protégée par un mot de passe.'); }
    return await fn(tmp);
  } finally { await fsp.rm(tmp, { recursive: true, force: true }); }
}

const safeName = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

async function copyFresh(files, target) {
  for (const f of files) if (await exists(path.join(target, f.name))) throw new UserError(`« ${f.name} » est déjà installé.`);
  await fsp.mkdir(target, { recursive: true });
  for (const f of files) await fsp.copyFile(f.path, path.join(target, f.name), fs.constants.COPYFILE_EXCL);
}

// ---------- Mods ----------
const modDirs = (app) => ({ on: path.join(app, 'mods'), off: path.join(app, 'mods-desactives') });

async function listMods(app) {
  const out = [];
  for (const [state, dir] of Object.entries(modDirs(app))) {
    for (const n of await fsp.readdir(dir).catch(() => [])) {
      if (!/\.rpf$/i.test(n)) continue;
      out.push({ file: n, enabled: state === 'on', size: (await fsp.stat(path.join(dir, n))).size });
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

async function installMod(app, src, tmpRoot, unzip) {
  const { on, off } = modDirs(app);
  const install = async (files) => {
    const rpf = files.filter((f) => /\.rpf$/i.test(f.name));
    if (!rpf.length) throw new UserError('Aucun fichier .rpf trouvé. FiveM ne charge que les mods au format .rpf.');
    if (rpf.some((f) => f.name.toLowerCase() === 'dlc.rpf')) throw new UserError('C’est un mod solo (dlc.rpf). Il ne marche pas dans FiveM.');
    if (new Set(rpf.map((f) => f.name.toLowerCase())).size !== rpf.length) throw new UserError('Ce mod contient plusieurs variantes du même fichier. Extrais-le et dépose seulement celle que tu veux.');
    for (const f of rpf) if (await exists(path.join(off, f.name))) throw new UserError(`« ${f.name} » est déjà installé, mais désactivé.`);
    await copyFresh(rpf, on);
    return rpf.map((f) => f.name);
  };
  if (/\.rpf$/i.test(src)) return install([{ path: src, name: path.basename(src) }]);
  return withSource(src, tmpRoot, unzip, async (d) => install(await walk(d)));
}

function modFile(n) {
  if (typeof n !== 'string' || path.basename(n) !== n || /[\\/]/.test(n) || !/\.rpf$/i.test(n)) throw new UserError('Nom de mod invalide.');
  return n;
}

async function toggleMod(app, name, enabled) {
  const { on, off } = modDirs(app);
  const [from, to] = enabled ? [off, on] : [on, off];
  const n = modFile(name);
  if (await exists(path.join(to, n))) throw new UserError(`« ${n} » existe déjà des deux côtés.`);
  await fsp.mkdir(to, { recursive: true });
  await fsp.rename(path.join(from, n), path.join(to, n));
}

async function modPath(app, name) {
  const n = modFile(name);
  for (const d of Object.values(modDirs(app))) if (await exists(path.join(d, n))) return path.join(d, n);
  throw new UserError('Ce mod n’est plus là.');
}

// ---------- Véhicules (ressources serveur) ----------
const GROUP = '[rerelab-vehicules]', OLD_GROUP = '[dreamrp-vehicules]';
const META = {
  'vehicles.meta': 'VEHICLE_METADATA_FILE', 'carvariations.meta': 'VEHICLE_VARIATION_FILE',
  'carcols.meta': 'CARCOLS_FILE', 'handling.meta': 'HANDLING_FILE', 'vehiclelayouts.meta': 'VEHICLE_LAYOUTS_FILE',
};

/** Accepte le dossier resources, ou celui qui le contient. */
async function resolveResources(dir) {
  if (!dir) return null;
  if (path.basename(dir).toLowerCase() === 'resources' && await isDir(dir)) return dir;
  const r = path.join(dir, 'resources');
  return (await isDir(r)) ? r : null;
}

async function describeVehicle(dir) {
  const files = await walk(dir);
  const models = new Set();
  for (const f of files) {
    if (f.name.toLowerCase() !== 'vehicles.meta') continue;
    for (const m of (await fsp.readFile(f.path, 'utf8')).matchAll(/<modelName>\s*([^<\s]+)\s*<\/modelName>/gi)) models.add(m[1].toLowerCase());
  }
  return { models: [...models], size: files.reduce((a, f) => a + f.size, 0) };
}

// Un véhicule désactivé sort de « resources » : FXServer ne le voit plus.
/** Reprend le groupe créé avant le changement de nom du launcher. */
async function adoptGroup(resources) {
  for (const [a, b] of [[path.join(resources, OLD_GROUP), path.join(resources, GROUP)], [path.join(path.dirname(resources), 'dreamrp-vehicules-desactives'), path.join(path.dirname(resources), 'rerelab-vehicules-desactives')]]) if (await exists(a) && !await exists(b)) await fsp.rename(a, b).catch(() => {});
}
const vehicleDirs = (resources) => ({ on: path.join(resources, GROUP), off: path.join(path.dirname(resources), 'rerelab-vehicules-desactives') });

async function listVehicles(resources) {
  const out = [];
  for (const [state, root] of Object.entries(vehicleDirs(resources))) {
    for (const e of await fsp.readdir(root, { withFileTypes: true }).catch(() => [])) {
      if (e.isDirectory()) out.push({ name: e.name, enabled: state === 'on', ...(await describeVehicle(path.join(root, e.name))) });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function installVehicle(resources, src, tmpRoot, unzip, label) {
  return withSource(src, tmpRoot, unzip, async (d) => {
    const files = await walk(d);
    const bad = files.find((f) => FORBIDDEN.test(f.name));
    if (bad) throw new UserError(`Installation refusée : ce pack contient « ${bad.name} ». Un véhicule n’a pas besoin de ce type de fichier.`);
    if (!files.some((f) => /\.yft$/i.test(f.name))) {
      throw new UserError(files.some((f) => /\.rpf$/i.test(f.name))
        ? 'Ce véhicule est au format solo (.rpf). Prends sa version FiveM, ou convertis-le avant.'
        : 'Aucun modèle de véhicule (.yft) trouvé dans ce pack.');
    }
    const manifests = files.filter((f) => /^(fxmanifest|__resource)\.lua$/i.test(f.name));
    const jobs = [];
    if (manifests.length) {
      for (const m of manifests) {
        const root = path.dirname(m.path);
        const name = safeName(path.resolve(root) === path.resolve(d) ? path.basename(src).replace(/\.zip$/i, '') : path.basename(root));
        jobs.push({ name, root });
      }
      if (label && jobs.length === 1) jobs[0].name = safeName(label);
    } else {
      jobs.push({ name: safeName(label || path.basename(src).replace(/\.zip$/i, '')), files });
    }
    const group = path.join(resources, GROUP);
    if (new Set(jobs.map((j) => j.name)).size !== jobs.length) throw new UserError('Ce pack contient deux véhicules du même nom. Installe-les séparément.');
    for (const j of jobs) {
      if (!j.name) throw new UserError('Renomme ce pack avec des lettres ou des chiffres, puis réessaie.');
      if (await exists(path.join(group, j.name)) || await exists(path.join(vehicleDirs(resources).off, j.name))) throw new UserError(`« ${j.name} » est déjà installé.`);
    }
    for (const j of jobs) {
      const target = path.join(group, j.name);
      try {
        await fsp.mkdir(target, { recursive: true });
        if (j.root) await fsp.cp(j.root, target, { recursive: true });
        else await buildResource(j.files, target);
      } catch (e) { await fsp.rm(target, { recursive: true, force: true }); throw e; }
    }
    return jobs.map((j) => j.name);
  });
}

/** Fabrique une ressource FiveM à partir de fichiers en vrac. */
async function buildResource(files, target) {
  const stream = files.filter((f) => /\.(yft|ytd|ydr|ydd)$/i.test(f.name));
  const metas = files.filter((f) => META[f.name.toLowerCase()]);
  for (const set of [stream, metas]) {
    if (new Set(set.map((f) => f.name.toLowerCase())).size !== set.length) throw new UserError('Ce pack mélange plusieurs véhicules sans fxmanifest.lua. Installe-les un par un.');
  }
  if (!metas.some((f) => f.name.toLowerCase() === 'vehicles.meta')) throw new UserError('Il manque vehicles.meta : le véhicule ne pourrait pas apparaître en jeu.');
  await copyFresh(stream, path.join(target, 'stream'));
  await copyFresh(metas, path.join(target, 'data'));
  const lines = ["fx_version 'cerulean'", "game 'gta5'", '', "files { 'data/*.meta' }", '',
    ...metas.map((f) => `data_file '${META[f.name.toLowerCase()]}' 'data/${f.name}'`), ''];
  await fsp.writeFile(path.join(target, 'fxmanifest.lua'), lines.join('\n'));
}

async function vehiclePath(resources, name) {
  if (typeof name !== 'string' || !name || name.startsWith('.') || /[\\/]/.test(name)) throw new UserError('Nom de véhicule invalide.');
  for (const d of Object.values(vehicleDirs(resources))) if (await isDir(path.join(d, name))) return path.join(d, name);
  throw new UserError('Ce véhicule n’est plus là.');
}

async function toggleVehicle(resources, name, enabled) {
  const from = await vehiclePath(resources, name), to = path.join(vehicleDirs(resources)[enabled ? 'on' : 'off'], name);
  if (from === to) return;
  if (await exists(to)) throw new UserError(`« ${name} » existe déjà des deux côtés.`);
  await fsp.mkdir(path.dirname(to), { recursive: true });
  await fsp.rename(from, to);
}

// ---------- GitHub ----------
function parseGithub(s) {
  const m = String(s || '').trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[\/?#].*)?$/i);
  return m && !/^\.+$/.test(m[2]) ? { owner: m[1], repo: m[2] } : null;
}

/** Choisit quoi télécharger : un fichier de la dernière version, sinon le code du projet. */
function pickGithubAsset({ owner, repo }, release, kind) {
  const ext = kind === 'mod' ? /\.(zip|rpf)$/i : /\.zip$/i;
  const a = ((release && release.assets) || []).find((x) => ext.test(x.name));
  return a ? { url: a.browser_download_url, file: path.basename(a.name) } : { url: `https://codeload.github.com/${owner}/${repo}/zip/HEAD`, file: `${repo}.zip` };
}

// ---------- PC ----------
/** Compare le PC à la configuration officielle de GTA V et FiveM. */
function gradePc({ ramGb, freeGb, windowsBuild, vramGb }, edition) {
  const enh = edition === 'enhanced';
  const level = (v, min, rec) => (v == null ? 'unknown' : v >= rec ? 'good' : v >= min ? 'ok' : 'low');
  return {
    ram: level(ramGb, 7.5, 15),
    vram: enh ? level(vramGb, 3.9, 7.8) : level(vramGb, 0.9, 1.9),
    disk: level(freeGb, 4, 10),
    os: windowsBuild == null ? 'unknown' : windowsBuild >= (enh ? 18363 : 10240) ? 'good' : 'low',
  };
}

module.exports = { UserError, inspectGame, steamLibraries, detectGames, resolveFiveM, setFiveMGamePath, parseJoinCode, readServerInfo,
  listMods, installMod, toggleMod, modPath, resolveResources, listVehicles, installVehicle, vehiclePath, toggleVehicle, adoptGroup, parseGithub, pickGithubAsset, gradePc, GROUP, withSource, walk };
