'use strict';
// RéRé Engine : le moteur qui fait tourner GTA 6, rangé dans le dossier RereLab de l'ordinateur.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { spawn } = require('child_process');
const { UserError } = require('./lib');
const skin = require('./skin');

const { OLD, NEW } = require('./maison');
/** Nom du programme du jeu : l'ancien tant que le changement de nom n'est pas fait. */
const exe = (g) => g?.exe || OLD.exe;
const GAME_EXE = 'game_scarlett_master.exe', TITLE_ID = '7952987A';
const isFile = (p) => fsp.stat(p).then((s) => s.isFile(), () => false);
const isDir = (p) => fsp.stat(p).then((s) => s.isDirectory(), () => false);
const text = (v) => (typeof v === 'string' && v.trim() ? v : null);
const PAGES = require('./options.json');
const yesNo = [[true, 'Oui'], [false, 'Non']], plain = (...v) => v.map((x) => [x, x]);
const sizes = ['1280x720', '1600x900', '1920x1080', '1920x1200', '2560x1080', '2560x1440', '2560x1600', '3440x1440', '3840x1600', '3840x2160', '3840x2400', '5120x1440', '5120x2160'];
const mb = (label, hint, unit) => [label, hint, null, { number: true, unit }];
// Réglages de lancement : nom, explication, valeur par défaut, choix.
const LAUNCH = {
  resolution: ['Définition', 'La taille de l’image du jeu.', 'default', [['default', 'Automatique'], ...sizes.map((s) => [s, s.replace('x', ' × ')])]],
  console: ['Qualité de base', 'Séries X est plus belle, Séries S est plus légère.', 'series-x', [['series-x', 'Séries X'], ['series-s', 'Séries S']]],
  vsync: ['Synchronisation verticale', 'Évite les coupures dans l’image, avec un peu plus de délai.', false, yesNo],
  allowTearing: ['Images sans attente', 'Réduit le délai. Coupe-le si l’image se déchire.', true, yesNo],
  ultrawide: ['Options écran ultra-large', 'Lit le fichier uw-options.ini. Sert seulement avec la définition automatique.', false, yesNo],
  noLetterbox: ['Retirer les bandes noires', 'Pendant les cinématiques.', false, yesNo],
  hidePipelineBanner: ['Cacher la barre des shaders', 'La barre affichée en jeu pendant leur chargement.', false, yesNo],
  gameLanguage: ['Langue du jeu', '', 'auto', [['auto', 'Celle de Windows'], ['fr-FR', 'Français'], ['en-US', 'English'], ['de-DE', 'Deutsch'], ['it-IT', 'Italiano'], ['es-ES', 'Español (España)'], ['es-MX', 'Español (Latinoamérica)'], ['pt-BR', 'Português (Brasil)'], ['pt-PT', 'Português (Portugal)'], ['ru-RU', 'Русский'], ['pl-PL', 'Polski'], ['ko-KR', '한국어'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文']]],
  skipIntro: ['Passer les vidéos du début', '', false, yesNo],
  disableNativeMods: ['Mods du jeu', '', false, [[false, 'Activés'], [true, 'Désactivés']]],
  steadierSound: ['Son plus stable', 'Réduit les grésillements en préparant le son un peu à l’avance.', false, yesNo],
  weatherFix: ['Correction de la météo', 'Utile si le temps ne change plus. À couper pendant la mission de l’ouragan.', false, yesNo],
  rainFix: ['Correction de la pluie', 'Remet la pluie qui manque en ville.', true, yesNo],
  dsInput: ['Lecture de la manette', 'Essaie SDL si ta manette n’est pas détectée.', 'auto', [['auto', 'Automatique'], ['native', 'Directe'], ['sdl', 'SDL']]],
  dsTriggers: ['Gâchettes adaptatives', '', true, yesNo],
  dsTriggerStrength: ['Force des gâchettes', '', 'strong', [['strong', 'Forte'], ['medium', 'Moyenne'], ['weak', 'Faible'], ['off', 'Aucune']]],
  dsHaptics: ['Vibrations précises', 'Demande un câble USB.', true, yesNo],
  dsLightbar: ['Lumière de la manette', '', 'dynamic', [['dynamic', 'Selon le jeu'], ['off', 'Éteinte'], ['blue', 'Bleue'], ['red', 'Rouge'], ['amber', 'Ambre'], ['magenta', 'Magenta'], ['white', 'Blanche']]],
  prepareMode: ['RéRé Shaders', 'Complète évite le plus de saccades, Rapide se termine plus vite.', 'full', [['full', 'Complète'], ['balanced', 'Équilibrée'], ['fast', 'Rapide']]],
  lazyPipelines: ['Shaders à la demande', 'Démarre plus vite, avec des saccades dans les nouveaux quartiers.', false, yesNo],
  subrenderWorkers: ['Threads de rendu', 'Automatique convient sauf pour des tests.', 0, [[0, 'Automatique'], [5, '5'], [6, '6'], [7, '7'], [8, '8']]],
  asyncCompute: ['Calcul en parallèle', 'Gagne des images par seconde. À couper si le pilote plante.', true, yesNo],
  dlssPreset: ['Modèle DLSS', '', 'default', [['default', 'Automatique'], ...plain('M', 'L', 'K', 'J', 'E', 'D', 'C', 'B', 'A')]],
  gpuCrashDiagnostics: ['Détails des plantages', 'Note plus d’informations, avec un peu moins d’images par seconde.', false, yesNo],
  cardBudget: mb('Limite de mémoire vidéo', 'Vide : automatique. 512 minimum.', 'Mo'),
  streamBudget: mb('Mémoire du chargement des textures', 'Vide : meilleure qualité. 512 minimum.', 'Mo'),
  keptMipsMb: mb('Réserve pour les textures', 'Vide : automatique.', 'Mo'),
  mipBias: mb('Décalage de netteté des textures', 'Entre -0,5 et -1 pour plus de netteté. Trop bas, l’image scintille.', ''),
  dstorageCacheGb: mb('Taille du cache du jeu', 'Vide : 16 Go.', 'Go'),
};
const LIMITS = { cardBudget: [512, 65536], streamBudget: [512, 65536], keptMipsMb: [1, 65536], mipBias: [-4, 4], dstorageCacheGb: [0, 512] };
const DEFAULTS = Object.fromEntries(Object.entries(LAUNCH).map(([k, o]) => [k, o[2]]));
const GAME = new Map(PAGES.flatMap((p) => p.g.flatMap((g) => g.o)).filter((o) => o.k).map((o) => [o.k, o]));

// Profils tout faits : distance, foule et trafic, textures.
const preset = (mode, tex, draw, density) => ({ upscaler_mode: mode, texture_detail: tex, draw_scale: draw, lod_scale: 'default', crowd_density: density, traffic_density: density });
// Détails de la PS5 Pro, à partir de la base Series X.
const PRO = {'bvh_quality': 'ultra', 'rt_directional_shadows': 'low', 'rt_lod_light_shadows': 'on', 'rt_dynamic_shadows': 'on', 'global_illumination_quality': 'high', 'reflection_quality': 'ultra', 'full_reflections': 'on', 'mirror_quality': 'high', 'directional_shadow_quality': 'high', 'local_shadow_quality': 'high', 'shadow_soft_shadows': 'high', 'directional_screen_space_shadow_quality': '2', 'lighting_quality': 'high', 'particle_quality': 'high', 'subsurface_scatter_quality': 'high', 'tessellation': 'high', 'texture_quality': 'high', 'volumetrics_quality': 'high', 'water_quality': 'high', 'async_compute_enabled': 'on', 'damage_models_enabled': 'on', 'decal_quality': 'high', 'decoration_resolution_shift': '0', 'deepsurface_quality': 'high', 'fur_display_quality': 'high', 'hair_gpu_memory_budget': 'high', 'hair_simulation_quality': 'high', 'texture_streaming_quality': 'high', 'ped_max_texture_quality': 'ultra', 'ped_prop_max_texture_quality': 'ultra', 'pom_quality': 'high', 'shadow_alpha_shadow_quality': 'high', 'shadow_alpha_tinted_shadows': 'on', 'shadow_grass_shadows': 'high', 'shadow_long_shadows': 'on', 'shadow_particle_shadows': 'on', 'tree_tessellation_enabled': 'off', 'vehicle_max_texture_quality': 'ultra', 'vehicle_hd_count': '2', 'volumetrics_lighting_quality': 'medium', 'volumetrics_raymarch_resolution_unclamped': 'on', 'water_lighting_quality': 'high', 'water_simulation_quality': 'high', 'water_surface_wave_sim_quality': 'high', 'weapon_max_texture_quality': 'high', 'map_msaa': 'on', 'vrs_enabled': 'off', 'timecycle_quality': 'medium'};
const CONSOLES = [
  ['series-s', 'Xbox Series S', 'Le plus fluide. Prend le moins de mémoire vidéo.'],
  ['series-x', 'Xbox Series X', 'Plus de détails et de meilleures textures.'],
  ['ps5-pro', 'PS5 Pro', 'La plus belle image. 12 Go de mémoire vidéo conseillés.'],
];
function currentConsole(launch, game) {
  if (launch.console !== 'series-x') return 'series-s';
  const n = Object.entries(PRO).filter(([k, v]) => game[k] === v).length;
  return n > Object.keys(PRO).length / 2 ? 'ps5-pro' : 'series-x';
}
/** Ce qu'il faut écrire pour passer à une console. `before` : les valeurs d'avant le mode PS5 Pro. */
function consoleChange(id, launch, game, before, nvidia) {
  const extra = nvidia ? { ray_reconstruction: 'on', reflex: 'boost' } : {}, all = { ...PRO, ...extra }, now = currentConsole(launch, game);
  if (id === 'ps5-pro') return { console: 'series-x', game: all, before: now === id ? before : Object.fromEntries(Object.keys(all).map((k) => [k, game[k] ?? 'default'])) };
  const back = now === 'ps5-pro' ? Object.fromEntries(Object.entries(all).filter(([k, v]) => game[k] === v).map(([k]) => [k, before?.[k] ?? 'default'])) : {};
  return { console: id, game: back, before: now === 'ps5-pro' ? null : before };
}
const PRESETS = [
  ['fps', 'Max FPS', 'Le plus fluide', preset('performance', '1 level down', '50%', '40%')],
  ['performance', 'Performance', 'Fluide et propre', preset('balanced', 'full', '70%', '50%')],
  ['balanced', 'Équilibré', 'Le bon compromis', preset('quality', 'full', '80%', '75%')],
  ['quality', 'Qualité', 'Toute la ville en détail', preset('quality', 'full', '100%', '100%')],
  ['ultra', 'Ultra fluide', 'Beaux détails, FPS au maximum', preset('performance', 'full', '100%', '75%')],
];
/** Mode DLSS, du plus lourd au plus léger, et part de l'écran vraiment calculée par la carte (en largeur). */
const SCALES = [['native', 1], ['ultra quality', .77], ['quality', .667], ['balanced', .58], ['performance', .5], ['ultra performance', .333]];
/** Mémoire vidéo que le jeu demandera, en Go. Estimation tirée d'une vraie partie : 12,5 Go en Équilibré et plus de 17 en Native, en 3840 × 2400. */
const cardNeed = (scale, { vramGb, width, height }) => Math.min(8.8, vramGb * .6) + width * height * scale * scale / 1e6 * 1.2;
/** Le mode le plus beau qui tient dans la carte, sans dépasser `mode`. `part` : la part de mémoire qu'on accepte de remplir. */
function fitMode(mode, screen, part = .9) {
  const from = SCALES.findIndex((s) => s[0] === mode);
  if (from < 0 || !screen?.vramGb || !screen.width || !screen.height) return mode;
  return (SCALES.slice(from, 5).find((s) => cardNeed(s[1], screen) <= screen.vramGb * part) || SCALES[Math.max(from, 4)])[0];
}
/** L'écran compté par le jeu : la définition choisie dans les options, sinon celle de Windows. */
const drawn = (launch, screen) => { const m = String(launch?.resolution || '').match(/^(\d+)x(\d+)$/); return m ? { ...screen, width: Number(m[1]), height: Number(m[2]) } : screen; };
/** Avant une partie : Native et Ultra qualité ne restent que si la carte peut les tenir. Sinon Windows déborde dans la mémoire du PC et le jeu tombe à 3 images par seconde. */
function guard(game, screen) {
  if (!['native', 'ultra quality'].includes(game.upscaler_mode)) return null;
  const to = fitMode(game.upscaler_mode, screen);
  return to === game.upscaler_mode ? null : { from: game.upscaler_mode, to };
}
/** Ultra tranquille : tous les détails, avec un mode DLSS qui laisse de la marge à la carte. */
const calmPreset = (screen) => preset(fitMode('quality', screen, .85), 'full', '100%', '75%');
/** Ce que le mode Ultra fluide ajoute, selon la carte : images générées, plafond relevé, latence réduite. */
function ultraExtra(gpu) {
  const n = Number(String(gpu || '').match(/RTX\s*(\d)0\d0/i)?.[1]) || 0;
  return { frame_rate: '120', frame_pacing: 'on', frame_warp: 'off', frame_generation: n >= 5 ? '4x' : '2x', frame_generator: n >= 4 ? 'dlss' : 'fsr', ...(n >= 2 ? { reflex: 'boost' } : {}) };
}
/** Point de départ conseillé d'après la carte graphique, sa mémoire et l'écran. C'est une estimation. */
function advise({ gpu, vramGb, width, height }) {
  if (!gpu || !vramGb) return null;
  const px = width * height, room = vramGb - (px > 7e6 ? 8 : px > 3e6 ? 4 : 0);
  return {
    gpu: gpu.replace(/NVIDIA |GeForce |AMD |Intel\(R\) /g, '').trim(), vramGb: Math.round(vramGb),
    console: vramGb > 11.4 ? 'ps5-pro' : vramGb > 8.5 ? 'series-x' : 'series-s',
    preset: room >= 14 ? 'quality' : room >= 9 ? 'balanced' : room >= 4 ? 'performance' : 'fps',
    upscaler: /rtx/i.test(gpu) ? 'dlss' : /intel|arc/i.test(gpu) ? 'xess' : 'fsr',
  };
}
const same = (a, b) => (a === 'default' ? !b || b === a : a === b);
/** Trois ambiances simples, placées autour de ce que la carte peut faire. */
function moods(a) {
  const mid = Math.max(1, Math.min(2, a ? PRESETS.findIndex((p) => p[0] === a.preset) : 1)), top = a?.console || 'series-s';
  return [
    { id: 'fluide', name: 'Fluide', preset: PRESETS[mid - 1][0], console: 'series-s' },
    { id: 'equilibre', name: 'Équilibré', preset: PRESETS[mid][0], console: top === 'series-s' ? 'series-s' : 'series-x' },
    { id: 'beau', name: 'Beau', preset: PRESETS[mid + 1][0], console: top },
    { id: 'ultra', name: 'Ultra fluide', preset: 'ultra', console: top },
    { id: 'calme', name: 'Ultra tranquille', preset: 'calme', console: top },
  ];
}
const fits = (values, game) => Object.entries(values).every(([k, v]) => same(v, game[k]));
const currentPreset = (game) => PRESETS.find((p) => Object.entries(p[3]).every(([k, v]) => same(v, game[k])))?.[0] || null;

/** La valeur si elle est permise, sinon undefined. */
function checkLaunch(k, v) {
  const o = Object.hasOwn(LAUNCH, k) && LAUNCH[k];
  if (!o) return undefined;
  if (Array.isArray(o[3])) return o[3].some((c) => c[0] === v) || (k === 'resolution' && /^\d{3,5}x\d{3,5}$/.test(v)) ? v : undefined;
  return v === null || (Number.isFinite(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1] && (k === 'mipBias' || Number.isInteger(v))) ? v : undefined;
}
function cleanLaunch(raw) {
  const out = { ...DEFAULTS };
  for (const k of Object.keys(LAUNCH)) { const v = checkLaunch(k, raw?.[k]); if (v !== undefined) out[k] = v; }
  // Pris tel quel : ces deux-là ne concernent que certaines cartes et n'ont pas de bouton ici.
  if (raw?.useMfgUnlocker === true) out.useMfgUnlocker = true;
  return out;
}

// ---------- Réglages lus par le jeu (settings.ini, les mêmes que le menu F10) ----------
const gameFile = (dataDir) => path.join(dataDir, TITLE_ID, 'settings.ini');
const iniLine = /^\s*([a-z0-9_]+)\s*=\s*(.*?)\s*$/;
async function readGame(dataDir) {
  const out = {};
  for (const l of (await fsp.readFile(gameFile(dataDir), 'utf8').catch(() => '')).split(/\r?\n/)) { const m = l.match(iniLine); if (m) out[m[1]] = m[2]; }
  return out;
}
const checkGame = (k, v) => GAME.has(k) && (v === 'default' || GAME.get(k).c.some((c) => c[0] === v));
/** Change seulement les lignes demandées et garde tout le reste du fichier. */
function editIni(src, values) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n', lines = src ? src.replace(/\s+$/, '').split(/\r?\n/) : [], left = new Map(Object.entries(values));
  for (let i = 0; i < lines.length; i++) { const m = lines[i].match(iniLine); if (m && left.has(m[1])) { lines[i] = `${m[1]} = ${left.get(m[1])}`; left.delete(m[1]); } }
  for (const [k, v] of left) {
    const head = GAME.get(k).x ? '[untested]' : '[picture]';
    let i = lines.findIndex((l) => l.trim() === head);
    if (i < 0) { if (lines.length) lines.push(''); i = lines.push(head) - 1; }
    lines.splice(i + 1, 0, `${k} = ${v}`);
  }
  return lines.join(eol) + eol;
}
async function writeGame(dataDir, values) {
  const good = Object.fromEntries(Object.entries(values).filter(([k, v]) => checkGame(k, v)));
  if (!Object.keys(good).length) return;
  const f = gameFile(dataDir);
  await fsp.mkdir(path.dirname(f), { recursive: true });
  await fsp.writeFile(`${f}.tmp`, editIni(await fsp.readFile(f, 'utf8').catch(() => ''), good));
  await fsp.rename(`${f}.tmp`, f);
}

// ---------- Clavier et souris (bindings.ini) ----------
const KEYS = new Map(PAGES.flatMap((p) => p.g.flatMap((g) => g.o)).filter((o) => o.b).map((o) => [o.b, o]));
const KEY_NAME = /^(0x[0-9A-F]{2}|[A-Za-z0-9]{1,12})$/;
const keyLine = /^\s*([A-Za-z]+)\s*=\s*([^#;]*?)\s*(?:[#;].*)?$/;
const isKeys = (o) => Array.isArray(o.d);
function readKeysText(src) {
  const raw = new Map();
  for (const l of src.split(/\r?\n/)) { const m = l.match(keyLine); if (m) raw.set(m[1].toLowerCase(), m[2]); }
  return Object.fromEntries([...KEYS].map(([k, o]) => {
    const v = raw.get(k.toLowerCase());
    return [k, v === undefined ? o.d : isKeys(o) ? v.split(',').map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== 'none') : v];
  }));
}
/** Texte à écrire si la valeur est permise, sinon null. */
function keyValue(k, v) {
  const o = KEYS.get(k);
  if (!o) return null;
  if (isKeys(o)) return Array.isArray(v) && v.length <= 4 && v.every((x) => typeof x === 'string' && KEY_NAME.test(x)) ? v.join(', ') || 'none' : null;
  if (o.r) return Number.isFinite(v) && v >= o.r[0] && v <= o.r[1] ? String(Number(v.toFixed(5))) : null;
  return o.c.some((c) => c[0] === v) ? v : null;
}
function editKeys(src, values) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n', lines = src ? src.replace(/\s+$/, '').split(/\r?\n/) : [];
  for (const [k, v] of Object.entries(values)) {
    // La dernière ligne d'un même nom est celle que le jeu retient.
    const i = lines.findLastIndex((l) => l.match(keyLine)?.[1].toLowerCase() === k.toLowerCase());
    if (i < 0) lines.push(`${k} = ${v}`); else lines[i] = `${k} = ${v}`;
  }
  return lines.join(eol) + eol;
}
const allKeys = () => Object.fromEntries([...KEYS].map(([k, o]) => [k, isKeys(o) ? o.d.join(', ') || 'none' : o.d]));
async function keysFile(g) {
  for (const f of [g.bindings, g.gameDir && path.join(g.gameDir, 'bindings.ini')]) if (f && await isFile(f)) return f;
  const own = path.join(g.dataDir, 'touches.ini');
  if (!await isFile(own)) { await fsp.mkdir(g.dataDir, { recursive: true }); await fsp.writeFile(own, editKeys('', allKeys())); }
  return own;
}
async function writeKeys(file, values) {
  await fsp.writeFile(`${file}.tmp`, editKeys(await fsp.readFile(file, 'utf8'), values));
  await fsp.rename(`${file}.tmp`, file);
}

// ---------- Installation ----------
async function readJson(file) { try { return JSON.parse(await fsp.readFile(file, 'utf8')); } catch { return null; } }
async function resolveSource(dir) {
  if (!dir) return null;
  for (const d of [dir, path.join(dir, 'vodka-win64')]) if (await isFile(path.join(d, 'vodka.exe')) && await isDir(path.join(d, 'shader-replace'))) return d;
  return null;
}
/** Cherche l'ancienne installation à reprendre, avec ses réglages. */
async function findSource({ configFile, guesses = [] }) {
  const c = (await readJson(configFile)) || {}, p = c.paths || {};
  let dir = null;
  for (const d of [text(p.larpExe) && path.dirname(p.larpExe), ...guesses]) if ((dir = await resolveSource(d))) break;
  if (!dir) return null;
  const named = Object.entries(c.profiles && typeof c.profiles === 'object' ? c.profiles : {}).filter(([n, v]) => n.length <= 40 && v && typeof v === 'object').slice(0, 30);
  const profiles = Object.fromEntries(named.map(([n, v]) => [n, { launch: cleanLaunch(v.launch), game: Object.fromEntries(Object.entries(v.settings || {}).filter(([k, x]) => checkGame(k, x))) }]));
  return { profiles, profile: text(c.activeProfile) || 'Principal', dir, gameDir: text(p.gameDir), dataDir: text(p.dataDir), cacheDir: text(p.cacheDir), bindings: text(p.bindings), launch: cleanLaunch(c.launch) };
}
const SKIP_ENGINE = /^(kerosene-backup|vicex-backup|linux|scripts|dlss-int8|dlss-nr-compat|data|cache|vodka(-launcher)?\.exe|\.vodka-.*|changelog\.md)$/i;
async function plan(from, to, skip = () => false, out = [], rel = '') {
  for (const e of await fsp.readdir(path.join(from, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (skip(r, e.name)) continue;
    if (e.isDirectory()) { out.push({ dir: path.join(to, r) }); await plan(from, to, skip, out, r); }
    else if (e.isFile()) out.push({ from: path.join(from, r), to: path.join(to, r), size: (await fsp.stat(path.join(from, r))).size });
  }
  return out;
}
/** Copie tout dans un dossier provisoire, vérifie, puis met en place. L'original n'est jamais modifié. */
async function install(source, root, progress = () => {}) {
  const dirs = { engine: path.join(root, NEW.engine), data: path.join(root, 'Profil'), cache: path.join(root, 'Cache') };
  const tmp = path.join(root, 'installation-en-cours');
  await fsp.rm(tmp, { recursive: true, force: true });
  const t = { engine: path.join(tmp, NEW.engine), data: path.join(tmp, 'Profil'), cache: path.join(tmp, 'Cache') };
  const jobs = [
    ...await plan(source.dir, t.engine, (r, n) => SKIP_ENGINE.test(r) || /\.(log|dmp)$/i.test(n)),
    // Un profil déjà repris n'est jamais remplacé : il contient les parties jouées depuis.
    ...(!await isDir(dirs.data) && source.dataDir && await isDir(source.dataDir) ? await plan(source.dataDir, t.data, (r, n) => n === 'temp' || /\.dmp$/i.test(n)) : []),
    ...(!await isDir(dirs.cache) && source.cacheDir && await isDir(source.cacheDir) ? await plan(source.cacheDir, t.cache, (r) => r === 'dstorage') : []),
  ];
  const total = jobs.reduce((a, j) => a + (j.size || 0), 0);
  const st = await fsp.statfs(await fsp.mkdir(root, { recursive: true }).then(() => root));
  if (st.bavail * st.bsize < total * 1.1 + 5e8) throw new UserError(`Il faut ${Math.ceil(total / 1e9) + 1} Go libres pour installer RéRé Engine.`);
  try {
    for (const d of Object.values(t)) await fsp.mkdir(d, { recursive: true });
    let done = 0;
    for (const j of jobs) {
      if (j.dir) { await fsp.mkdir(j.dir, { recursive: true }); continue; }
      await fsp.copyFile(j.from, j.to);
      if ((await fsp.stat(j.to)).size !== j.size) throw new Error(`copie incomplète : ${j.to}`);
      progress(done += j.size, total);
    }
    const src = await fsp.readFile(path.join(source.dir, 'vodka.exe'));
    const themed = skin.known(src);
    await fsp.writeFile(path.join(t.engine, NEW.exe), themed ? skin.dress(src) : src, { mode: 0o755 });
    if (await isFile(path.join(t.engine, 'README.md'))) await fsp.rename(path.join(t.engine, 'README.md'), path.join(t.engine, 'CREDITS.md'));
    await fsp.writeFile(path.join(t.engine, 'MODIFICATIONS.txt'), `RéRé Engine est une version modifiée de Vodka (par skuza et ses contributeurs), licence GPL-3.0 ou ultérieure.\r\nModifié par le launcher RéRéLab le ${new Date().toISOString().slice(0, 10)} : nom du programme, nom, logo et titre affichés.\r\nLicence : LICENSE. Auteurs : CREDITS.md et dossier licenses.\r\n`);
    const old = dirs.engine + '.ancien';
    await fsp.rm(old, { recursive: true, force: true });
    if (await isDir(dirs.engine)) await fsp.rename(dirs.engine, old);
    await fsp.rename(t.engine, dirs.engine);
    for (const k of ['data', 'cache']) if (!await isDir(dirs[k])) await fsp.rename(t[k], dirs[k]);
    await fsp.rm(old, { recursive: true, force: true }).catch(() => {});
    let { bindings, gameDir } = source;
    // Un fichier de touches rangé avec l'ancienne installation est repris aussi.
    if (bindings && !(gameDir && path.resolve(bindings).startsWith(path.resolve(gameDir) + path.sep)) && await isFile(bindings)) {
      const own = path.join(dirs.data, 'touches.ini');
      if (!await isFile(own)) await fsp.copyFile(bindings, own);
      bindings = own;
    }
    return { dir: dirs.engine, dataDir: dirs.data, cacheDir: dirs.cache, gameDir, bindings, launch: source.launch, profiles: source.profiles, profile: source.profile, themed, logo: 5, exe: NEW.exe };
  } finally { await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {}); }
}

// ---------- Lancement ----------
const ready = async (g) => !!g?.dir && await isFile(path.join(g.dir, exe(g)));
const gameOk = async (dir) => !!dir && await isFile(path.join(dir, GAME_EXE));
const flag = (v) => (v ? '1' : '0');

function baseEnv(g, base) {
  const env = Object.fromEntries(Object.entries(base).filter(([k]) => !/^LARP_/i.test(k)));
  const l = g.launch, d = (n) => path.join(g.dir, n);
  Object.assign(env, { LARP_LOG: 'info', NO_COLOR: '1', LARP_GAME_DIR: g.gameDir, LARP_CACHE_DIR: g.cacheDir, LARP_DATA_DIR: g.dataDir, LARP_SHADER_REPLACE: d('shader-replace'),
    LARP_OVERLAY_THEME: 'preset=obsidian', LARP_DLSS_PATH: d('dlss'), LARP_FSR_PATH: d('fsr'), LARP_XESS_PATH: d('xess'), LARP_STREAMLINE_DIR: d('streamline'),
    LARP_RT: 'hardware', LARP_ULTRAWIDE: flag(l.ultrawide), LARP_LAZY_PIPELINES: flag(l.lazyPipelines), LARP_RAIN_FIX: flag(l.rainFix) });
  delete env.DREAM_PAD; if (g.pad) env.DREAM_PAD = g.pad;
  if (g.bindings) env.LARP_MNK_BINDINGS = g.bindings;
  const set = (k, on, v = '1') => { if (on) env[k] = String(v); };
  set('LARP_RESOLUTION', l.resolution !== 'default', l.resolution);
  set('LARP_AUDIO_BUFFER_MS', l.steadierSound, 150);
  set('LARP_AUDIO_MMCSS', l.steadierSound);
  set('LARP_DLSS_PRESET', l.dlssPreset !== 'default', l.dlssPreset);
  set('LARP_MFG_UNLOCKER', l.useMfgUnlocker, path.join(g.dir, 'mfg', 'MFGUnlocker.dll'));
  // Le menu et le suivi des trophées ont leur propre dossier : celui des autres mods n’est jamais modifié.
  const own = g.modMenu || g.trophies?.dir;
  set('LARP_MODS_DIR', !!own, own);
  delete env.RERE_MENU_DIR; if (g.modMenu) env.RERE_MENU_DIR = path.dirname(g.modMenu);
  delete env.RERE_TROPHEES; delete env.RERE_FOCUS; if (g.trophies) { env.RERE_TROPHEES = g.trophies.file; env.RERE_FOCUS = g.trophies.focus; }
  set('LARP_MODS_DIR_ONLY', !!own && l.disableNativeMods);
  set('LARP_NO_MODS', l.disableNativeMods && !own);
  set('LARP_MIP_BIAS', l.mipBias != null, l.mipBias);
  set('LARP_D3D12_DRED', l.gpuCrashDiagnostics);
  set('LARP_SUBRENDER_WORKERS', l.subrenderWorkers > 0, l.subrenderWorkers);
  set('LARP_HIDE_PIPELINE_BANNER', l.hidePipelineBanner);
  set('LARP_GAME_LANGUAGE', l.gameLanguage !== 'auto', l.gameLanguage);
  set('LARP_NO_LETTERBOX', l.noLetterbox);
  set('LARP_NO_TEARING', !l.allowTearing);
  set('LARP_VSYNC', l.vsync);
  set('LARP_ASYNC_COMPUTE', !l.asyncCompute, 0);
  set('LARP_WEATHER_FIX', l.weatherFix);
  set('LARP_DUALSENSE', l.dsInput !== 'auto', l.dsInput === 'native' ? 'native' : 'auto');
  set('LARP_DS_SDL', l.dsInput !== 'auto', l.dsInput === 'native' ? 0 : 1);
  set('LARP_DS_TRIGGERS', !l.dsTriggers, 0);
  set('LARP_DS_HAPTICS', !l.dsHaptics, 0);
  set('LARP_DS_TRIGGER_STRENGTH', true, l.dsTriggerStrength);
  set('LARP_DS_LIGHTBAR', l.dsLightbar !== 'dynamic', l.dsLightbar);
  set('LARP_KEPT_MIPS_MB', l.keptMipsMb != null, l.keptMipsMb);
  set('LARP_DSTORAGE_CACHE_GB', l.dstorageCacheGb != null, l.dstorageCacheGb);
  return env;
}
function playArgs(g) {
  const l = g.launch;
  return ['run', path.join(g.gameDir, GAME_EXE), '--execute', '--console', l.console,
    ...(l.streamBudget != null ? ['--stream-budget', String(l.streamBudget)] : []), ...(l.cardBudget != null ? ['--card-budget', String(l.cardBudget)] : []),
    ...(l.skipIntro ? ['--', '-skipToIIS'] : [])];
}
const prepareArgs = (g) => ['prepare-shaders', g.gameDir, '--console', g.launch.console, '--prepare-mode', g.launch.prepareMode];

/** Lance le jeu. Le journal va dans un fichier, pour que le jeu continue si le launcher se ferme. */
async function play(g, logFile) {
  const fd = fs.openSync(logFile, 'w');
  try {
    // « detached » : pas de fenêtre noire, et la fenêtre du jeu s'affiche normalement.
    const c = spawn(path.join(g.dir, exe(g)), playArgs(g), { cwd: g.dir, env: baseEnv(g, process.env), detached: true, stdio: ['ignore', fd, fd] });
    await new Promise((ok, ko) => { c.once('error', ko); c.once('spawn', ok); });
    c.unref();
    return c;
  } finally { fs.closeSync(fd); }
}

function parseProgress(line) {
  const m = line.match(/^PROGRESS (\d+)\/(\d+)\s*$/);
  return m && Number(m[2]) ? { done: Math.min(Number(m[1]), Number(m[2])), total: Number(m[2]) } : null;
}
function createPreparer({ logFile, onDone = () => {}, onFail = () => {} }) {
  let child = null, status = { state: 'idle' };
  return {
    status: () => status,
    running: () => !!child,
    async start(g) {
      if (child) throw new UserError('RéRé Shaders est déjà en cours.');
      const c = spawn(path.join(g.dir, exe(g)), prepareArgs(g), { cwd: g.dir, env: baseEnv(g, process.env), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      child = c; status = { state: 'running', done: 0, total: 0 };
      const log = fs.createWriteStream(logFile); log.on('error', () => {});
      let rest = '', incomplete = false, ended = false;
      const read = (line) => {
        const p = parseProgress(line);
        if (p && status.state === 'running') status = { state: 'running', ...p };
        if (/preparation incomplete|no shader containers found/i.test(line)) incomplete = true;
      };
      c.stdout.setEncoding('utf8').on('data', (s) => { log.write(s); const lines = (rest + s).split(/\r?\n/); rest = lines.pop(); lines.forEach(read); });
      c.stderr.setEncoding('utf8').on('data', (s) => { log.write(s); if (/preparation incomplete/i.test(s)) incomplete = true; });
      const end = (code, err) => {
        if (ended) return; ended = true;
        if (rest) read(rest);
        log.end(`\n[RereLab] ${err ? err.message : `code de sortie ${code}`}\n`);
        child = null;
        if (status.state === 'stopping') status = { state: 'idle' };
        else if (code === 0 && !incomplete) { status = { state: 'done' }; onDone(); }
        else { status = { state: 'failed' }; onFail(); }
      };
      c.on('error', (e) => end(null, e));
      c.on('close', (code) => end(code));
    },
    stop() {
      if (!child) return;
      status = { state: 'stopping' };
      if (process.platform === 'win32') spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => child?.kill());
      else child.kill();
    },
  };
}

// ---------- Profils ----------
async function newest(dir, depth = 7) {
  let t = 0;
  for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? (depth ? await newest(p, depth - 1) : 0) : (await fsp.stat(p).catch(() => ({ mtimeMs: 0 }))).mtimeMs);
  }
  return t;
}
/** Les dossiers qui contiennent des sauvegardes de GTA 6, du plus récent au plus ancien. */
async function findProfiles(roots, current) {
  const found = new Map();
  const look = async (dir) => {
    const saves = path.join(dir, TITLE_ID, 'saves');
    if (!found.has(dir.toLowerCase()) && await isDir(saves)) {
      const at = await newest(saves);
      if (at) found.set(dir.toLowerCase(), { dir, at, current: !!current && path.resolve(dir).toLowerCase() === path.resolve(current).toLowerCase() });
    }
  };
  if (current) {
    await look(current);
    // Les profils mis de côté lors d'un changement restent disponibles.
    for (const n of await fsp.readdir(path.dirname(current)).catch(() => [])) if (/^Profil-\d+$/.test(n)) await look(path.join(path.dirname(current), n));
  }
  for (const r of roots) {
    for (const e of await fsp.readdir(r, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory()) continue;
      for (const d of [path.join(r, e.name), path.join(r, e.name, 'data'), path.join(r, e.name, 'Profil')]) await look(d);
    }
  }
  return [...found.values()].sort((a, b) => b.at - a.at);
}
/** Accepte le dossier du profil ou un dossier juste autour. */
async function resolveProfile(dir) {
  for (const d of [dir, path.join(dir, 'data'), path.join(dir, 'Profil'), path.dirname(dir), path.dirname(path.dirname(dir))]) if (await isDir(path.join(d, TITLE_ID, 'saves'))) return d;
  return null;
}
/** Reprend une copie d'un profil. Le profil actuel est gardé à côté. */
async function importProfile(from, dataDir, stamp = Date.now()) {
  const tmp = `${dataDir}.nouveau`;
  await fsp.rm(tmp, { recursive: true, force: true });
  await fsp.mkdir(tmp, { recursive: true });
  for (const j of await plan(path.join(from, TITLE_ID), path.join(tmp, TITLE_ID), (r, n) => n === 'temp' || /\.dmp$/i.test(n))) {
    if (j.dir) await fsp.mkdir(j.dir, { recursive: true });
    else { await fsp.mkdir(path.dirname(j.to), { recursive: true }); await fsp.copyFile(j.from, j.to); }
  }
  if (await isDir(dataDir)) await fsp.rename(dataDir, `${dataDir}-${stamp}`);
  await fsp.rename(tmp, dataDir);
}

module.exports = { fitMode, guard, drawn, calmPreset, fits, cardNeed, moods, ultraExtra, advise, CONSOLES, currentConsole, consoleChange, readKeysText, keyValue, editKeys, allKeys, keysFile, writeKeys, PRESETS, currentPreset, exe, PAGES, LAUNCH, DEFAULTS, checkLaunch, cleanLaunch, checkGame, readGame, editIni, writeGame, resolveSource, findSource, install, ready, gameOk, baseEnv, playArgs, prepareArgs, play, parseProgress, createPreparer, newest, findProfiles, resolveProfile, importProfile };
