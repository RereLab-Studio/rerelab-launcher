'use strict';
const { app, screen, BrowserWindow, ipcMain, dialog: windows, shell, clipboard, net, session, nativeImage } = require('electron');
const I18N = require('./i18n');
// Les fenêtres de Windows parlent la langue choisie, comme le reste.
const said = (o) => ({ ...o, title: I18N.tr(o.title), ...(o.buttonLabel && { buttonLabel: I18N.tr(o.buttonLabel) }), ...(o.filters && { filters: o.filters.map((f) => ({ ...f, name: I18N.tr(f.name) })) }) });
const dialog = { showOpenDialog: (w, o) => windows.showOpenDialog(w, said(o)), showSaveDialog: (w, o) => windows.showSaveDialog(w, said(o)) };
const { execFile } = require('child_process');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const unzip = require('extract-zip');
const lib = require('./lib');
const pcinfo = require('./pcinfo');
const engine = require('./engine');
const finder = require('./recherche');
const reserve = require('./reserve');
const players = require('./joueurs');
const plantage = require('./plantage');
const manette = require('./manette');
const partie = require('./partie');
const modmenu = require('./modmenu');
const moteur = require('./moteur');
const charge = require('./charge');
let menuSince = 0;  // lancement où le menu a été activé
const maison = require('./maison');
const historique = require('./historique');
const rapport = require('./rapport');
const trophees = require('./trophees');
const sante = require('./sante');
const discord = require('./discord');
const presence = require('./presence');
const server = require('./server.json');
const majour = require('./majour');
const transfert = require('./transfert');
const temps = require('./temps');
const news = require('./nouveautes.json');

let win;
// Une seule fenêtre du launcher à la fois : le verrou est pris plus bas, après le choix du dossier.
if (!process.env.RERE_PROFIL) app.setPath('userData', maison.userData(app.getPath('appData')));
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
modmenu.keepIn(path.join(app.getPath('userData'), 'Menu garde'));
const discordId = () => server.discordClientId || settings.discordClientId || '';
const viImage = () => path.join(app.getPath('userData'), 'image-gta6');
const tmpRoot = () => path.join(app.getPath('temp'), 'rerelab-launcher');
let settings = {};

// Les enregistrements se suivent : deux en même temps se voleraient le fichier .tmp.
let saving = Promise.resolve();
async function save(patch) {
  settings = { ...settings, ...patch };
  const p = saving.then(async () => {
    await fsp.mkdir(path.dirname(settingsFile()), { recursive: true });
    await fsp.writeFile(settingsFile() + '.tmp', JSON.stringify(settings, null, 2));
    await fsp.rename(settingsFile() + '.tmp', settingsFile());
  });
  saving = p.catch(() => {});
  return p;
}

const run = (file, args) => new Promise((ok) => {
  if (process.platform !== 'win32') return ok('');
  execFile(file, args, { windowsHide: true, timeout: 20000, maxBuffer: 4e6 }, (e, out) => ok(e ? '' : out));
});


function displayInfo() {
  const d = screen.getDisplayMatching(win.getBounds());
  return { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor), hz: d.displayFrequency, scale: d.scaleFactor };
}
let pcCache;
async function pcInfo() {
  if (!pcCache) {
    const out = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(pcinfo.SCRIPT, 'utf16le').toString('base64')]);
    let raw = null; try { raw = JSON.parse(out); } catch {}
    const cpu = os.cpus();
    if (!raw) return pcinfo.format({ cpu: { name: cpu[0]?.model, threads: cpu.length }, ram: [{ gb: os.totalmem() / 2 ** 30 }], os: { name: os.version() } }, displayInfo());
    pcCache = raw;
  }
  return pcinfo.format(pcCache, displayInfo());
}

// ---------- GTA 6 (RéRé Engine) ----------
const dataBase = () => process.env.LOCALAPPDATA || app.getPath('userData');
const engineRoot = () => maison.root(dataBase());
const logs = { shaderLog: 'preparation-shaders.log', gameLog: 'jeu.log' };
const logFile = (k) => path.join(app.getPath('userData'), logs[k]);
let preparer, gameChild, lastFailure = null, stopping = false, installing = null;
const shaders = () => (preparer ||= engine.createPreparer({ logFile: logFile('shaderLog'), onDone: () => save({ shadersReady: { at: Date.now(), key: shaderJob }, shadersFailed: null }).catch(console.error), onFail: () => save({ shadersFailed: shaderJob }).catch(console.error) }));
let shaderJob = null;
/** Ce qui oblige à refaire les shaders : la console, le mode, le pilote de la carte. */
const shaderKey = async (g) => [g.launch.console, g.launch.prepareMode, ...(g.launch.gpuGuard ? ['garde'] : []), (await pcInfo().catch(() => null))?.driver || ''].join('|');
const eng = () => settings.engine;
const saveEngine = (patch) => save({ engine: { ...eng(), ...patch } });
/** Le dossier du moteur, tel qu'il est dans le zip de RéRéLab. */
const findPack = () => moteur.find([settings.oldDir, app.getPath('downloads'), app.getPath('desktop')]);
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
/** Les shaders ont-ils déjà été préparés en entier une fois avec ce moteur ? Le journal du jeu le dit. */
async function prepared() {
  if (settings.secondReady) return true;
  // Un journal d'avant le nouveau moteur ne dit rien de ses shaders.
  if (settings.freshEngine && !((await fsp.stat(logFile('gameLog')).catch(() => null))?.mtimeMs > settings.freshEngine)) return false;
  const t = await fsp.readFile(logFile('gameLog'), 'utf8').catch(() => '');
  if (!/rerelab engine build/.test(t) || !/startup queue drained/.test(t)) return false;
  await save({ secondReady: true }); return true;
}
const needEngine = async () => {
  if (installing) throw new lib.UserError('L’installation est en cours.');
  if (!await engine.ready(eng())) throw new lib.UserError('Installe d’abord RéRé Engine.');
  return eng();
};
const needGame = async () => {
  const g = await needEngine();
  if (!await engine.gameOk(g.gameDir)) throw new lib.UserError('Le jeu est introuvable. Retrouve-le dans Mon jeu.');
  return g;
};
const toPlay = async (g) => ({ ...g, second: await moteur.isNew(g?.dir) });
/** Numéros des processus portant ce nom exact. */
async function pids(name) {
  const out = await run('tasklist.exe', ['/FI', `IMAGENAME eq ${name}`, '/NH', '/FO', 'CSV']);
  return [...out.matchAll(/^"([^"]+)","(\d+)"/gm)].filter((m) => m[1].toLowerCase() === name.toLowerCase()).map((m) => m[2]);
}
const alive = () => !!gameChild && gameChild.exitCode === null && gameChild.signalCode === null;
const gameRunning = async () => !shaders().running() && (alive() || (await pids(engine.exe(eng()))).length > 0);
const needStopped = async () => { if (await gameRunning()) throw new lib.UserError('Ferme d’abord le jeu.'); };
const CACHES = ['shaders', 'pipelines'];
const needIdle = async () => { if (shaders().running()) throw new lib.UserError('Attends la fin de RéRé Shaders, ou arrête-le.'); await needStopped(); };
// ---------- Sons ----------
const sound = () => ({ on: settings.sound?.on !== false, volume: settings.sound?.volume ?? 0.6, music: settings.sound?.music || null, start: settings.sound?.start || 0 });
const musicFile = () => path.join(app.getPath('userData'), 'musique-perso');
let reserving = null, repairing = null;
/** Garde une copie saine du moteur, pour le bouton Réparer. */
async function keepReserve() {
  if (reserving || repairing || installing || !await engine.ready(eng()) || await reserve.hasReserve(engineRoot()) || await gameRunning()) return;
  reserving = reserve.createReserve(engineRoot(), eng().dir).finally(() => { reserving = null; });
  await reserving;
}
/** Note les réglages du jeu avant un changement. Une note ratée ne doit jamais empêcher de régler le jeu. */
// ---------- Trophées du jeu ----------
let gameSince = 0, gameWatch = null, seenLock = Promise.resolve();
/** Trophées gagnés que le launcher n'a pas encore annoncés pour ce joueur. */
const unseen = (who, list) => (seenLock = seenLock.catch(() => {}).then(async () => {
  const seen = settings.gameSeen?.[who] || [], fresh = list.filter((t) => t.at && !seen.includes(t.id));
  if (fresh.length) await save({ gameSeen: { ...settings.gameSeen, [who]: [...seen, ...fresh.map((t) => t.id)] }, ...(fresh.length > 3 ? { gameOld: { ...settings.gameOld, [who]: [...(settings.gameOld?.[who] || []), ...fresh.map((t) => t.id)] } } : {}) }); // retrouvés au chargement : leur vraie date est inconnue
  return fresh;
}));
/** « Joue à RéRéLab Launcher » sur le profil Discord, tant que le jeu tourne. */
function showGame() {
  if (settings.discordGame === false || !/^\d{17,20}$/.test(discordId())) return presence.stop();
  presence.start({ clientId: discordId(), since: gameSince > 1 ? gameSince : Date.now(), state: I18N.tr('Mode histoire') }).catch(console.error);
}
function watchGame(who, since) {
  gameSince = since; showGame(); clearInterval(gameWatch); let last = 0, busy = false, fresh = false;
  gameWatch = setInterval(async () => {
    if (busy) return; busy = true;
    try {
      const s = await fsp.stat(partie.file(engineRoot(), who)).catch(() => null);
      if (s && s.mtimeMs >= since && s.mtimeMs !== last) { last = s.mtimeMs; fresh = true; } // on attend que le fichier ne bouge plus, pour tout annoncer d'un coup
      else if (fresh) { fresh = false; const f = await unseen(who, await partie.read(engineRoot(), who)); if (f.length) announce(f); }
      if (!fresh && !alive() && !await gameRunning()) { clearInterval(gameWatch); gameWatch = null; presence.stop(); }
    } catch (e) { console.error(e); } finally { busy = false; }
  }, 1500);
}
let toastQueue = [], toastWin = null, streaming = false;
/** Le mode streamer se règle ici ou dans le menu en jeu : c'est le fichier du menu qui fait foi. */
const readStreaming = async () => (streaming = (await modmenu.look(engineRoot()).catch(() => null))?.direct === 1);
/** Petite annonce posée sur le jeu : elle ne prend ni la souris ni le clavier. */
async function announce(list) {
  if (settings.gameToasts === false) return;
  await readStreaming(); const all = await partie.read(engineRoot(), (await players.read(engineRoot(), eng().dataDir)).current).catch(() => []), got = all.filter((t) => t.at).length;
  list = list.map((t) => ({ ...t, got, of: all.length }));
  // Au chargement d'une partie, le jeu redonne d'un coup tout ce qui est déjà gagné : une seule annonce suffit.
  toastQueue.push(...(list.length > 3 ? [{ level: list.some((t) => t.level === 'platine') ? 'platine' : 'or', name: `${list.length} trophées retrouvés`, how: 'Ils étaient déjà gagnés dans ta partie.', back: true, got, of: all.length }] : list));
  if (!toastWin) nextToast();
}
function nextToast() {
  const t = toastQueue.shift(); if (!t) return;
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds, w = 540, h = 210;
  const n = toastWin = new BrowserWindow({ x: d.x + d.width - w - 12, y: d.y + 12, width: w, height: h, frame: false, transparent: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, show: false, title: 'RéRéLab',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' } });
  n.setAlwaysOnTop(true, 'screen-saver'); n.setIgnoreMouseEvents(true); if (streaming) n.setContentProtection(true);
  const end = setTimeout(() => { if (!n.isDestroyed()) n.destroy(); }, 7300);
  n.once('ready-to-show', () => { if (!n.isDestroyed()) n.showInactive(); });
  n.once('closed', () => { clearTimeout(end); toastWin = null; nextToast(); });
  n.loadFile(path.join(__dirname, 'annonce.html'), { query: { langue: I18N.lang, level: t.level, name: t.name, how: t.how, back: t.back ? '1' : '', got: String(t.got || ''), of: String(t.of || ''), son: sound().on ? String(sound().volume ?? 1) : '' } }).catch((e) => { console.error(e); if (!n.isDestroyed()) n.destroy(); });
}
/** Une seule fois : Kerosene et ViceX font la même chose que notre menu, ils passent en pause. On peut les relancer dans Mod menu. */
let resting = null;
const restMods = (g) => resting ||= (async () => { if (!settings.modsRested) await save({ modsRested: await modmenu.rest((await toPlay(g)).dir) }); })().catch((e) => { resting = null; throw e; });
/** Avant chaque partie : les réglages que le jeu garde tout seul et qui gênent. */
async function tidy(g) {
  if (settings.modMenu !== false) await restMods(g);
  const v = { first_person: settings.firstPerson ? 'on' : 'off' };
  if (!settings.keyF7) v.first_person_key = 'off';
  // Mode streamer : le compteur F9 est dessiné par le jeu, donc filmé. Il se coupe, et revient quand on quitte ce mode.
  const live = (await modmenu.look(engineRoot())).direct === 1, now = (await engine.readGame(g.dataDir)).perf_overlay || 'default';
  if (live && !settings.overlayBefore && !['off', 'default'].includes(now)) { v.perf_overlay = 'off'; await save({ overlayBefore: now }); }
  else if (!live && settings.overlayBefore) { if (now === 'off') v.perf_overlay = settings.overlayBefore; await save({ overlayBefore: null }); }
  let lower = null;
  if (settings.guardUltra !== false) {
    const game = await engine.readGame(g.dataDir), pc = await pcInfo().catch(() => null);
    lower = engine.guard(game, engine.drawn(g.launch, { vramGb: pc?.vramGb, ...displayInfo() }));
    if (lower) { await remember('Protection de la carte graphique'); v.upscaler_mode = lower.to; }
  }
  await engine.writeGame(g.dataDir, v);
  if (!settings.keyF7) await save({ keyF7: true });
  return lower;
}
const remember = (why) => historique.keep(engineRoot(), eng(), why).catch(console.error);
const savePlayer = async (g) => reserve.backup(engineRoot(), g.dataDir, (await players.read(engineRoot(), g.dataDir)).current);
const playerName = async (g) => { const d = await players.read(engineRoot(), g.dataDir); return d.list.find((p) => p.id === d.current)?.name || null; };
const gameDirVi = () => eng()?.gameDir || settings.viGameDir || null;
const setGameDir = (dir) => (eng() ? saveEngine({ gameDir: dir }) : save({ viGameDir: dir }));
let hunt;
const advice = async () => { const p = await pcInfo(); return engine.advise({ gpu: p.gpu, vramGb: p.vramGb, ...displayInfo() }); };
const gameScreen = async () => engine.drawn(eng()?.launch, { vramGb: (await pcInfo().catch(() => null))?.vramGb, ...displayInfo() });
const isNvidia = async () => /nvidia|geforce|rtx/i.test((await pcInfo()).gpu || '');
/** Note une action qui compte pour un trophée. */
const mark = async (k) => { if (!settings.done?.[k]) await save({ done: { ...settings.done, [k]: true } }); };
const profileName = () => eng()?.profile || 'Principal';

let incoming = null;
const updateDir = () => (!app.isPackaged && process.env.RERE_DEPOT) || app.getPath('downloads');
let getting = 0;
const site = () => (!app.isPackaged && process.env.RERE_MAJ_SITE ? { latest: `${process.env.RERE_MAJ_SITE}/latest`, files: `${process.env.RERE_MAJ_SITE}/` } : {});
/** La plus récente entre les Téléchargements et la version publiée. Sans Internet, on garde celle des Téléchargements. */
async function nextVersion() {
  const [near, far] = await Promise.all([majour.find(updateDir(), app.getVersion()), majour.online((u, o) => net.fetch(u, o), app.getVersion(), site()).catch((e) => { console.error(e); return null; })]);
  return far && (!near || majour.newer(far.version, near.version)) ? far : near;
}
/** Prépare l'échange de fichier, ferme le launcher, et il se rouvre tout seul. */
async function swapTo(r) {
  if (!app.isPackaged) throw new lib.UserError('Disponible seulement dans le launcher installé.');
  if (eng()?.dir) await needIdle();
  if (installing || repairing || reserving) throw new lib.UserError('Une copie des fichiers est en cours. Réessaie dans une minute.');
  let go; try { go = await majour.prepare({ from: r.asar, sha: r.sha, resources: process.resourcesPath, work: tmpRoot(), exe: process.execPath }); }
  catch (e) { console.error(e); throw new lib.UserError(e.code === 'EACCES' || e.code === 'EPERM' ? 'Windows empêche d’écrire dans le dossier du launcher.' : 'La copie a raté. Rien n’a changé.'); }
  setTimeout(() => { go(); app.quit(); }, 900);
  return r.version;
}
let firstLook = true;
async function engineState() {
  const g = eng(), installed = await engine.ready(g);
  return {
    installed, repairable: !installed && !!g?.dir && await reserve.hasReserve(engineRoot()), installing, source: !installed && !!await findPack(),
    gameOk: await engine.gameOk(gameDirVi()), gameDir: gameDirVi(),
    // Interroger Windows prend du temps : à l'ouverture, on affiche d'abord et on vérifie juste après.
    running: installed && (firstLook ? (firstLook = false, alive()) : await gameRunning()), stopping, failed: lastFailure,
    player: installed ? await playerName(g).catch(() => null) : null, ready: settings.shadersReady || null, prepare: shaders().status(), mode: g?.launch?.prepareMode || 'full', profile: profileName(),
    version: moteur.VERSION, first: installed && !await prepared(),
  };
}

// ---------- Écran de chargement ----------
/** Les deux moteurs de la 3.8.0 n'en font plus qu'un. L'ancien est mis de côté, rien n'est effacé. */
async function oneEngine() {
  const g = eng(); if (!g?.dir || await moteur.isNew(g.dir) || await gameRunning()) return;
  const next = await moteur.unify(engineRoot(), g); if (!next) return;
  await save({ engine: next, moteur: undefined }); await moteur.retire(engineRoot(), g, next, today()).catch(console.error);
}
let loading = null;
const loadDir = () => path.join(app.getPath('userData'), 'images-chargement');
const loadFiles = async () => (await fsp.readdir(loadDir()).catch(() => [])).filter((f) => /^\d+-\d+\.(jpe?g|png|webp)$/.test(f)).sort();
/** Le launcher passe devant, en plein écran, le temps que le jeu prépare ses shaders. */
function startLoading(first) {
  // Le tout premier démarrage du moteur Bedrock prépare tout : il peut rester longtemps sur la même étape.
  loading = { first, watch: charge.watch(logFile('gameLog'), first ? { stall: 10 * 60000, silence: 5 * 60000, max: 90 * 60000 } : {}), full: win.isFullScreen() };
  win.setAlwaysOnTop(true, 'screen-saver'); win.setFullScreen(true);
}
/** Le jeu passe devant et reçoit le clavier : sans ça, NVIDIA ne crée aucune image. RereLab-Trophees.dll lit ce signal. */
const focusFile = () => path.join(engineRoot(), 'Trophees', 'premier-plan');
const giveFocus = () => { if (alive()) fsp.writeFile(focusFile(), '1').catch(console.error); };
/** Rend l'écran au jeu en fondu. Ne doit jamais laisser la fenêtre devant ni transparente. */
async function endLoading(fade) {
  if (!loading) return;
  const l = loading, s = l.watch.status(); loading = null; l.watch.stop();
  if (!win || win.isDestroyed()) return;
  try {
    if (s.step === 'pret') save({ loadMs: s.ms, ...(l.first ? { secondReady: true } : {}) }).catch(console.error);
    if (fade && alive()) for (let o = 9; o >= 0 && !win.isDestroyed(); o--) { win.setOpacity(o / 10); await new Promise((r) => setTimeout(r, 45)); }
    if (win.isDestroyed()) return;
    win.setAlwaysOnTop(false); if (!l.full) win.setFullScreen(false);
    if (alive() && settings.closeOnPlay !== false) { win.minimize(); await new Promise((r) => setTimeout(r, 350)); }
    giveFocus();
  } finally { if (!win.isDestroyed()) win.setOpacity(1); }
}

// Pendant que tu joues, le launcher réduit ne garde qu'une page vide : la 3D, les images et les calques quittent la carte graphique.
let resting3d = false;
const restPage = async () => { if (resting3d || loading || !alive() || win.isDestroyed() || !win.isMinimized()) return; resting3d = true; await win.loadFile(path.join(__dirname, 'repos.html')).catch(() => {}); };
const wakePage = async () => { if (!resting3d || win.isDestroyed()) return; resting3d = false; await win.loadFile(path.join(__dirname, 'index.html'), { hash: 'sans' }).catch(() => {}); };
/** Les images rangées à côté de la mise à jour rejoignent l'écran de chargement, une seule fois par version. */
async function bringImages() {
  const v = app.getVersion(), from = path.join(updateDir(), `RereLab Launcher ${v}`, 'Images de chargement');
  if (settings.imagesFrom === v) return;
  const list = (await fsp.readdir(from).catch(() => [])).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort(); if (!list.length) return;
  let n = (await loadFiles()).length; await fsp.mkdir(loadDir(), { recursive: true });
  for (const f of list) { if (n >= 20) break; if ((await fsp.stat(path.join(from, f))).size <= 25e6) await fsp.copyFile(path.join(from, f), path.join(loadDir(), `${Date.now()}-${n++}${path.extname(f).toLowerCase()}`)); }
  await save({ imagesFrom: v });
}

async function state() {
  return {
    engine: await engineState(),
    version: app.getVersion(), menuHere: modmenu.here(), menuAsk: settings.modMenu === undefined && !settings.launches, streamer: await readStreaming(),
    carCredit: server.carCredit,
    discord: server.discord,
    lang: I18N.lang,
    effects: settings.effects || 'auto',
    sound: sound(),
    account: { name: settings.account?.name || '', discord: settings.account?.discord || null },
    viImage: ['3d', 'custom', 'scene'].includes(settings.viImage) ? settings.viImage : 'default',
    zoom: settings.zoom || 1, atStart: app.isPackaged ? app.getLoginItemSettings().openAtLogin : null,
    closeOnPlay: settings.closeOnPlay !== false,
    guardUltra: settings.guardUltra !== false, shadersWhen: settings.shadersWhen === 'avant' ? 'avant' : 'jeu',
    loadScreen: settings.loadScreen !== false, gameToasts: settings.gameToasts !== false, discordGame: settings.discordGame !== false, discordReady: !!discordId(),
  };
}

async function pickFolder(title, defaultPath) {
  const r = await dialog.showOpenDialog(win, { title, defaultPath, properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
}

let launching = false;
async function startVi(clean) {
  const g = await needGame();
  await needIdle();
  if (repairing) throw new lib.UserError('La réparation est en cours.');
  lastFailure = null;
  const crashFile = path.join(g.dataDir, '7952987A', 'crashes.log'), seen = (await fsp.stat(crashFile).catch(() => null))?.size || 0;
  await oneEngine().catch(console.error);
  // Une copie ratée ne doit pas empêcher de jouer, mais il faut le dire.
  let saved = true;
  try { await reserve.backup(engineRoot(), g.dataDir, (await players.read(engineRoot(), g.dataDir)).current); } catch (e) { console.error(e); saved = false; }
  const lower = await tidy(g).catch((e) => { console.error(e); return null; });
  // Le menu ne doit jamais empêcher de jouer.
  const menu = settings.modMenu === false || clean || !modmenu.here() ? null : await modmenu.install(engineRoot()).catch((e) => { console.error(e); return null; });
  menuSince = menu ? Date.now() : 0;
  const who = (await players.read(engineRoot(), g.dataDir)).current;
  const suivi = clean || !modmenu.here() ? null : await partie.install(engineRoot(), menu).then((dir) => ({ dir, file: partie.file(engineRoot(), who), focus: focusFile() }), (e) => { console.error(e); return null; });
  await fsp.mkdir(app.getPath('userData'), { recursive: true });
  const first = !await prepared();
  const c = await engine.play({ ...await toPlay(g), trophies: suivi, launch: clean ? { ...g.launch, disableNativeMods: true } : g.launch, modMenu: menu, pad: manette.encode(settings.pad), french: (settings.lang || 'fr') === 'fr' }, logFile('gameLog')), t = Date.now();
  gameChild = c; watchGame(who, t);
  await save({ launches: (settings.launches || 0) + 1 }).catch(console.error);
  if (settings.loadScreen !== false) startLoading(first);
  c.once('exit', async (code, signal) => {
    const asked = stopping, ms = Date.now() - t;
    if (gameChild === c) { gameChild = null; if (loading) await endLoading(false); }
    if (ms > 60000) await save({ longest: Math.max(settings.longest || 0, ms), days: [...new Set([...(settings.days || []), new Date(t).toLocaleDateString('fr-CA')])].slice(-60), play: temps.add(settings.play, who, t, ms), time: { ...settings.time, [who]: (settings.time?.[who] || 0) + ms } }).catch(console.error);
    if (!asked) {
      const tail = async (f, from) => { try { const b = await fsp.readFile(f); return b.subarray(Math.max(b.length < from ? 0 : from, b.length - 65536)).toString('utf8'); } catch { return ''; } };
      const why = plantage.explain({ code, signal, ms, guard: !!eng()?.launch?.gpuGuard, log: await tail(logFile('gameLog'), 0), crashes: await tail(crashFile, seen) });
      if (why) lastFailure = { ...why, at: Date.now() };
    }
    if (win && !win.isDestroyed() && win.isMinimized()) win.restore(); wakePage();
  });
  // La fenêtre se range mais reste ouverte : c'est elle qui permet d'arrêter le jeu.
  if (!loading && settings.closeOnPlay !== false) setTimeout(() => { if (alive() && !win.isDestroyed()) win.minimize(); giveFocus(); }, 4000);
  return { saved, loading: !!loading, lower };
}
const api = {
  state,
  async setOption(k, v) {
    if (k === 'lang' && I18N.LIST.some((x) => x[0] === v)) {
      await save({ lang: v }); I18N.set(v);
      // En pleine partie, le mod menu garde la main sur ses réglages : il change de langue dans sa page Réglages.
      if (!(await gameRunning())) await modmenu.setLook(engineRoot(), { langue: I18N.LIST.findIndex((x) => x[0] === v) }).catch(console.error);
    }
    else if (k === 'effects' && ['auto', 'full', 'light'].includes(v)) await save({ effects: v });
    else if (k === 'zoom' && [.9, 1, 1.1, 1.25].includes(v)) { await save({ zoom: v }); win.webContents.setZoomFactor(v); }
    else if (k === 'atStart' && typeof v === 'boolean') { app.setLoginItemSettings({ openAtLogin: v }); }
    else if (k === 'discordGame' && typeof v === 'boolean') { await save({ discordGame: v }); if (gameWatch) showGame(); }
    else if (k === 'streamer' && typeof v === 'boolean') {
      if (await gameRunning()) throw new lib.UserError(modmenu.here() ? 'Le jeu tourne. Change le mode streamer dans le mod menu, page Réglages.' : 'Le jeu tourne. Ferme-le pour changer le mode streamer.');
      await modmenu.setLook(engineRoot(), { direct: v ? 1 : 0 }); await readStreaming();
    }
    else if (k === 'gameToasts' && typeof v === 'boolean') await save({ gameToasts: v });
    else if (k === 'guardUltra' && typeof v === 'boolean') await save({ guardUltra: v });
    else if (k === 'shadersWhen' && ['jeu', 'avant'].includes(v)) await save({ shadersWhen: v });
    else if (k === 'loadScreen' && typeof v === 'boolean') await save({ loadScreen: v });
    else if (k === 'closeOnPlay' && typeof v === 'boolean') await save({ closeOnPlay: v });
  },
  async installEngine() {
    if (installing) return;
    if (repairing || reserving) throw new lib.UserError('Une copie des fichiers est en cours. Réessaie dans une minute.');
    // Une fois installé, le launcher se réinstalle avec sa propre copie, sans rien d'autre sur le PC.
    if (eng()?.dir && await reserve.hasReserve(engineRoot())) {
      await needIdle();
      installing = { done: 0, total: 0 };
      try {
        const r = await reserve.repair(engineRoot(), eng().dir, (done, total) => { installing = { done, total }; }, true);
        if (!r.lost) return true;
      } finally { installing = null; }
    }
    if (await engine.ready(eng())) await needIdle();
    installing = { done: 0, total: 0 };
    try {
      const src = await findPack(), root = engineRoot(), old = eng();
      if (!src) throw new lib.UserError('Le moteur est introuvable. Choisis le dossier « RereLab Engine » du zip RéRéLab.');
      const was = await moteur.isNew(old?.dir), at = today(), dir = await moteur.install(src, root, at, (done, total) => { installing = { done, total }; });
      const next = { dataDir: path.join(root, 'Profil'), cacheDir: path.join(root, 'Cache'), gameDir: settings.viGameDir || null, bindings: null, launch: engine.freshLaunch(), profiles: {}, profile: 'Principal', ...old, dir, themed: true, logo: 5, exe: maison.NEW.exe };
      // Les shaders de l'ancien moteur ne servent pas au nouveau.
      if (old?.dir && !was) next.cacheDir = path.join(root, 'Cache 2');
      for (const d of [next.dataDir, next.cacheDir]) await fsp.mkdir(d, { recursive: true });
      await save({ engine: next, secondReady: false, shadersReady: null, freshEngine: Date.now() });
      await moteur.aside(root, [path.join(root, 'Reparation')], at).catch(console.error);
      setTimeout(() => keepReserve().catch(console.error), 1000);
      return true;
    } finally { installing = null; }
  },
  installProgress: async () => installing,
  /** Active le profil de la carte NVIDIA pour le nouveau nom du programme. Windows demande l'accord. */
  async nvidiaProfile(name) {
    const g = await needEngine(), exe = path.join(g.dir, engine.exe(g));
    const ok = await new Promise((r) => execFile(exe, ['nvprofile'], { cwd: g.dir, windowsHide: true, timeout: 30000 }, (e) => r(!e)));
    if (ok || process.platform !== 'win32') return ok;
    const ps = 'try { $p = Start-Process -FilePath $env:RERE_EXE -ArgumentList nvprofile -Verb RunAs -WindowStyle Hidden -Wait -PassThru; exit $p.ExitCode } catch { exit 1 }';
    return new Promise((r) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 120000, env: { ...process.env, RERE_EXE: exe } }, (e) => r(!e)));
  },
  async pickOld() {
    const dir = await pickFolder('Choisis le dossier « RereLab Engine » du zip RéRéLab', settings.oldDir || app.getPath('downloads'));
    if (!dir) return null;
    const d = await moteur.find([dir]);
    if (!d) throw new lib.UserError('Ce dossier ne contient pas RéRé Engine. Choisis le dossier « RereLab Engine » du zip.');
    await save({ oldDir: d });
    return true;
  },
  /** Lance la recherche de GTA 6 sur tous les disques. */
  async searchGame() {
    if (hunt?.status.state === 'running') return;
    const drives = [];
    if (process.platform === 'win32') { for (const l of 'CDEFGHIJKLMNOPQRSTUVWXYZ') if (await fsp.stat(`${l}:\\`).then(() => true, () => false)) drives.push(`${l}:\\`); } else drives.push(app.getPath('home'));
    hunt = finder.search({ first: [gameDirVi()], roots: [...drives.map((d) => path.join(d, 'Games')), app.getPath('downloads'), app.getPath('desktop'), ...drives] });
    hunt.done.then(async (s) => {
      // Garde le dossier actuel s'il est bon, sinon prend le meilleur trouvé.
      const now = await finder.check(gameDirVi()), best = now.found ? now : [...s.games].sort((a, b) => a.renamed - b.renamed || b.data - a.data || b.size - a.size)[0];
      if (best && (best.renamed || !now.found)) { const c = await finder.adopt(best).catch(() => null); if (c) await setGameDir(c.dir); }
    }).catch(console.error).finally(() => { hunt.settled = true; });
  },
  stopSearch: async () => hunt?.stop(),
  searchStatus: async () => hunt && { ...hunt.status, state: hunt.settled || hunt.status.state === 'running' ? hunt.status.state : 'running' },
  checkGame: async () => { const dir = gameDirVi(); return dir ? finder.check(dir) : null; },
  async useGameVi(dir) {
    let c = await finder.resolve(String(dir));
    if (!c.found) throw new lib.UserError('Ce n’est pas GTA 6. Choisis le fichier de lancement, dans le dossier où il y a « pack » et « data ».');
    if (eng()) await needIdle();
    c = await finder.adopt(c).catch(() => { throw new lib.UserError('Le launcher ne peut pas écrire dans le dossier du jeu. Renomme le fichier en game_scarlett_master.exe.'); });
    await setGameDir(c.dir);
    return c;
  },
  async pickGameVi() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis le fichier qui lance GTA 6', defaultPath: gameDirVi() || undefined, properties: ['openFile'], filters: [{ name: 'Fichier de GTA 6', extensions: ['exe'] }] });
    return r.canceled ? null : api.useGameVi(r.filePaths[0]);
  },
  async prepareShaders() { const g = await needGame(); await needIdle(); await fsp.mkdir(app.getPath('userData'), { recursive: true }); shaderJob = await shaderKey(g); await shaders().start(await toPlay(g)); },
  /** Faut-il préparer les shaders avant de jouer ? Seulement si le joueur l'a choisi, et une fois par pilote et par réglage. */
  async shadersDue() {
    if (settings.shadersWhen !== 'avant') return false;
    const g = await needGame(), key = await shaderKey(g);
    return settings.shadersReady?.key !== key && settings.shadersFailed !== key;
  },
  stopShaders: async () => shaders().stop(),
  shaderProgress: async () => shaders().status(),
  /** L'écran de chargement : où en est le jeu, puis le laisser apparaître. */
  loadStatus: async () => (loading ? { ...loading.watch.status(), first: !!loading.first, last: loading.first ? 0 : settings.loadMs || 0 } : null),
  loadEnd: async () => endLoading(true),
  loadImages: async () => { await bringImages().catch(console.error); const d = loadDir(), out = []; for (const f of await loadFiles()) { const b = await fsp.readFile(path.join(d, f)).catch(() => null); if (b) out.push(b); } return out; },
  async addLoadImages() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis tes images', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled) return 0;
    let n = (await loadFiles()).length, ok = 0;
    await fsp.mkdir(loadDir(), { recursive: true });
    for (const f of r.filePaths) {
      if (n >= 20) break;
      if ((await fsp.stat(f)).size > 25e6 || nativeImage.createFromPath(f).isEmpty() && !/\.webp$/i.test(f)) continue;
      await fsp.copyFile(f, path.join(loadDir(), `${Date.now()}-${n}${path.extname(f).toLowerCase()}`)); n++; ok++;
    }
    if (!ok) throw new lib.UserError(n >= 20 ? 'Tu as déjà 20 images. Retire-les pour en mettre d’autres.' : 'Ces images sont illisibles ou trop lourdes (25 Mo au plus).');
    return ok;
  },
  clearLoadImages: async () => { for (const f of await loadFiles()) await fsp.unlink(path.join(loadDir(), f)); },
  gameStatus: async () => ({ running: await gameRunning(), stopping, failed: lastFailure }),
  // Un double clic ne doit pas lancer le jeu deux fois.
  async playVi(clean) {
    if (launching) throw new lib.UserError('GTA 6 est déjà en train de se lancer.');
    launching = true;
    try { return await startVi(clean); } finally { launching = false; }
  },
  async stopVi() {
    if (stopping || shaders().running()) return;
    stopping = true;
    const list = async () => (process.platform === 'win32' ? pids(engine.exe(eng())) : alive() ? [String(gameChild.pid)] : []);
    const kill = (p, force) => (process.platform === 'win32' ? run('taskkill.exe', force ? ['/PID', p, '/T', '/F'] : ['/PID', p]) : gameChild?.kill(force ? 'SIGKILL' : 'SIGTERM'));
    try {
      // D'abord une fermeture normale, puis l'arrêt forcé si le jeu ne répond pas.
      for (const p of await list()) await kill(p, false);
      for (let i = 0; i < 16 && (await list()).length; i++) await new Promise((r) => setTimeout(r, 500));
      for (const p of await list()) await kill(p, true);
      await new Promise((r) => setTimeout(r, 700));
      if ((await list()).length) throw new lib.UserError('Windows n’a pas pu arrêter le jeu. Réessaie.');
    } finally { stopping = false; }
    return true;
  },
  async viSettings() {
    const g = await needEngine();
    const game = await engine.readGame(g.dataDir);
    return { pages: engine.PAGES, launchInfo: engine.LAUNCH, launch: g.launch, game, presets: engine.PRESETS.map((p) => p.slice(0, 3)), preset: engine.currentPreset(game),
      advice: await advice(), consoles: engine.CONSOLES, console: engine.currentConsole(g.launch, game), keys: engine.readKeysText(await fsp.readFile(await engine.keysFile(g), 'utf8')), launchDefaults: engine.DEFAULTS, running: await gameRunning() };
  },
  async setVi(k, v) {
    const g = await needEngine();
    if (shaders().running()) throw new lib.UserError('Attends la fin de RéRé Shaders, ou arrête-le.');
    if (k.startsWith('@')) {
      const ok = engine.checkLaunch(k.slice(1), v);
      if (ok === undefined) throw new lib.UserError('Cette valeur n’est pas possible.');
      await remember('Options du jeu');
      return void await saveEngine({ launch: { ...g.launch, [k.slice(1)]: ok } });
    }
    if (!engine.checkGame(k, v)) throw new lib.UserError('Cette valeur n’est pas possible.');
    if (await gameRunning()) throw new lib.UserError('Le jeu tourne. Change ce réglage avec F10 dans le jeu.');
    await remember('Options du jeu');
    await engine.writeGame(g.dataDir, { [k]: v });
    if (k === 'first_person') await save({ firstPerson: v === 'on' });
  },
  async setConsole(id) {
    await needEngine();
    if (!engine.CONSOLES.some((c) => c[0] === id)) return;
    await needIdle();
    if (settings.fairBefore) {
      const b = settings.fairBefore;
      await saveEngine({ launch: { ...eng().launch, resolution: b.resolution || 'default' } });
      if (b.neural) await engine.neural(eng().dataDir, b.neural);
      await save({ ...('modMenu' in b ? { modMenu: b.modMenu } : {}), fairBefore: null });
    }
    const g = eng();
    await remember('Version console');
    const c = engine.consoleChange(id, g.launch, await engine.readGame(g.dataDir), g.beforePro, await isNvidia());
    await engine.writeGame(g.dataDir, c.game);
    await saveEngine({ launch: { ...g.launch, console: c.console }, beforePro: c.before || null });
  },
  /** Applique tout ce qui est conseillé pour cette carte. Chaque réglage reste modifiable ensuite. */
  async setAdvice() {
    await needEngine(); await needIdle();
    const a = await advice();
    if (!a) throw new lib.UserError('Ta carte graphique n’a pas pu être lue. Choisis les réglages toi-même.');
    await remember('Réglages conseillés');
    await api.setConsole(a.console);
    await engine.writeGame(eng().dataDir, { ...engine.PRESETS.find((p) => p[0] === a.preset)[3], upscaler: a.upscaler });
    return true;
  },
  /** Les trois ambiances de l'accueil, et celle qui est en place. */
  async moods() {
    const g = await needEngine(), a = await advice(), list = engine.moods(a), game = await engine.readGame(g.dataDir), area = await gameScreen(), con = engine.currentConsole(g.launch, game), pre = engine.currentPreset(game);
    return { list: list.map(({ id, name }) => ({ id, name })), current: settings.fairBefore ? (settings.fairBefore.id !== 'net' ? 'juste' : ((k) => engine.fits(k.game, game) && g.launch.resolution === k.resolution)(engine.smooth(a || undefined)) ? 'net' : null) : list.find((m) => m.preset && m.console === con && (m.id === 'calme' ? engine.fits(engine.calmPreset(area), game) && engine.fits(engine.ultraExtra(a?.gpu), game) : m.preset === pre))?.id || null, console: con };
  },
  async setMood(id) {
    await needEngine(); await needIdle();
    const a = await advice(), m = engine.moods(a).find((x) => x.id === id);
    if (!m) return;
    await remember(`Mode ${m.name}`);
    await mark('mood');
    if (id === 'juste') {
      if (settings.fairBefore?.id === 'net') await api.setConsole(m.console);
      // Test équitable : les réglages de la Series X, en 3840 × 2160, sans rien d'ajouté. Ce qui change en plus des réglages du jeu revient en choisissant un autre mode.
      const g = eng();
      if (!settings.fairBefore) await save({ fairBefore: { id: 'juste', resolution: g.launch.resolution, modMenu: settings.modMenu !== false }, ultraBefore: null });
      await engine.fair(g.dataDir);
      await saveEngine({ launch: { ...g.launch, console: 'series-x', resolution: '3840x2160', gpuGuard: false, easeTextures: false }, beforePro: null }); await save({ modMenu: false });
      return true;
    }
    await api.setConsole(m.console);
    // Les modes de confort ménagent les petites cartes. Le réglage de départ et le Test équitable ne touchent à rien.
    await saveEngine({ launch: { ...eng().launch, easeTextures: true } });
    // En quittant Ultra fluide, les réglages d'images d'avant reviennent, sauf ceux changés entre-temps.
    const soft = engine.smooth(a || undefined), extra = engine.ultraExtra(a?.gpu), was = settings.ultraBefore, game = await engine.readGame(eng().dataDir), keys = Object.keys(extra);
    let more = {};
    if (id === 'ultra' || id === 'calme') { more = extra; if (!was) await save({ ultraBefore: Object.fromEntries(keys.map((k) => [k, game[k] ?? 'default'])) }); }
    else if (was) { more = Object.fromEntries(keys.filter((k) => game[k] === extra[k]).map((k) => [k, was[k] ?? 'default'])); await save({ ultraBefore: null }); }
    await engine.writeGame(eng().dataDir, { ...(id === 'net' ? soft.game : id === 'calme' ? engine.calmPreset(await gameScreen()) : engine.PRESETS.find((p) => p[0] === m.preset)[3]), ...(a ? { upscaler: a.upscaler } : {}), ...more });
    if (id === 'net') {
      const was = eng().launch.resolution, neural = await engine.neural(eng().dataDir, 'off');
      await save({ fairBefore: { id: 'net', resolution: was, ...(neural && neural !== 'off' ? { neural } : {}) } });
      await saveEngine({ launch: { ...eng().launch, resolution: soft.resolution } });
      return { gpu: a?.gpu || '', size: soft.resolution.replace('x', ' × ') };
    }
    return true;
  },
  /** Après un décrochage de la carte : les calculs les plus risqués sont limités. Se coupe dans les options du jeu. */
  async protectCard() { await needEngine(); await needIdle(); await remember('Protection de la carte'); await saveEngine({ launch: { ...eng().launch, gpuGuard: true } }); return true; },
  /** Ouvre la page ou le réglage Windows qui corrige un plantage. */
  // ----- Manette et profil
  pad: async () => ({ parts: manette.PARTS, config: manette.clean(settings.pad), original: manette.DEFAULT, ready: !!eng()?.dir && !!eng()?.dir, running: await gameRunning() }),
  async setPad(raw) { const pad = manette.clean(raw); await save({ pad }); await mark('pad'); return pad; },
  async account() {
    const a = settings.account || {}, g = eng();
    const list = g?.dir ? await players.all(engineRoot(), g.dataDir, engine.newest).catch(() => []) : [];
    return { name: a.name || '', discord: a.discord || null, clientId: discordId(), ownId: !server.discordClientId, redirect: discord.REDIRECT, players: list.map((p) => ({ ...p, ms: settings.time?.[p.id] || 0 })) };
  },
  async setName(name) {
    const n = String(name ?? '').replace(/[\u0000-\u001f]/g, '').trim(); if (!n || n.length > 20) throw new lib.UserError('Choisis un nom de 1 à 20 caractères.');
    await save({ account: { ...settings.account, name: n } }); return true;
  },
  async setDiscordId(id) {
    const n = String(id ?? '').trim(); if (n && !/^\d{17,20}$/.test(n)) throw new lib.UserError('L’identifiant est un nombre de 17 à 20 chiffres. Copie « Application ID » sur le site Discord.');
    await save({ discordClientId: n }); if (gameWatch) showGame(); return true;
  },
  async discordLogin() {
    const local = !app.isPackaged && process.env.RERE_TEST_DISCORD, sites = local ? { site: local, cdn: local } : {};
    const me = await discord.login({ clientId: discordId(), open: (u) => (local ? net.fetch(u).then(() => {}) : shell.openExternal(u)), fetch: (u, o) => net.fetch(u, o), ...sites });
    await save({ account: { ...settings.account, discord: me } }); if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); }
    return true;
  },
  // ----- Statistiques, mise à jour, réglages à emporter
  async stats() {
    const g = eng(); if (!g?.dir) return [];
    const list = await players.all(engineRoot(), g.dataDir, engine.newest).catch(() => []);
    return Promise.all(list.map(async (p) => {
      const t = await partie.read(engineRoot(), p.id), won = t.filter((x) => x.at), v = temps.view(settings.play?.[p.id]), alone = list.length === 1;
      const near = t.filter((x) => !x.at && x.pct > 0 && x.id !== 'platine').sort((a, b) => b.pct - a.pct).slice(0, 3).map((x) => ({ name: x.name, how: x.how, pct: x.pct, level: x.level }));
      return { id: p.id, name: p.name, current: p.current, at: p.at, ms: settings.time?.[p.id] || 0, ...v, longest: Math.max(v.longest, alone ? settings.longest || 0 : 0), n: Math.max(v.n, alone ? settings.launches || 0 : 0),
        won: won.length, of: t.length, levels: Object.fromEntries(['platine', 'or', 'argent', 'bronze'].map((k) => [k, won.filter((x) => x.level === k).length])), near,
        story: await partie.story(p.current ? path.join(g.dataDir, '7952987A', 'saves') : path.join(engineRoot(), 'Joueurs', p.id, 'saves')).then((s) => s?.pct ?? null, () => null) };
    }));
  },
  async news() {
    const said = await majour.report(tmpRoot()), v = app.getVersion(), fresh = settings.newsSeen !== v && (settings.launches || settings.engine || settings.tab);
    return { version: v, list: news, fresh: !!fresh, failed: said && said !== 'ok' ? said : null, previous: app.isPackaged ? await majour.previous(process.resourcesPath, v) : null };
  },
  async newsSeen() { if (settings.newsSeen !== app.getVersion()) await save({ newsSeen: app.getVersion() }); },
  /** Le nouveau dossier déposé dans les Téléchargements, s'il y en a un. */
  async lookUpdate() { const r = await nextVersion(); return r && { version: r.version, size: r.size, news: r.news, online: !!r.online }; },
  updateProgress: () => getting,
  async installUpdate() { 
    if (eng()?.dir) await needIdle();
    const r = await nextVersion(); if (!r) throw new lib.UserError('La nouvelle version n’est plus disponible. Vérifie ta connexion à Internet.');
    if (!r.online) return swapTo(r);
    if (getting) throw new lib.UserError('Le téléchargement est déjà en cours.');
    try {
      getting = .01; const got = await majour.download((u, o) => net.fetch(u, o), r, tmpRoot(), (p) => { getting = Math.max(.01, p); });
      await modmenu.keep(); return await swapTo(got);
    } catch (e) { if (e instanceof lib.UserError) throw e; console.error(e); throw new lib.UserError('Le téléchargement a raté. Rien n’a changé. Réessaie dans un moment.'); }
    finally { getting = 0; }
  },
  async goBack() { const r = app.isPackaged && await majour.previous(process.resourcesPath, app.getVersion()); if (!r) throw new lib.UserError('Aucune version d’avant n’est gardée.'); return swapTo(r); },
  async exportSettings(style) {
    const g = eng(), ok = !!g?.dir && await engine.ready(g);
    const data = await transfert.collect({ settings, style, g: ok ? g : null, root: engineRoot(), version: app.getVersion() });
    const r = await dialog.showSaveDialog(win, { title: 'Garder mes réglages', defaultPath: path.join(app.getPath('documents'), transfert.name()), filters: [{ name: 'Réglages RéRéLab', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return null;
    await fsp.writeFile(r.filePath, JSON.stringify(data, null, 2)); shell.showItemInFolder(r.filePath); return path.basename(r.filePath);
  },
  async pickSettings() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis ton fichier de réglages', properties: ['openFile'], filters: [{ name: 'Réglages RéRéLab', extensions: ['json'] }] });
    if (r.canceled) return null;
    const d = await transfert.read(r.filePaths[0]); incoming = d;
    return { version: d.version, date: d.date, jeu: Object.keys(d.jeu).length, touches: Object.keys(d.touches).length, menu: !!d.menu };
  },
  /** Remet le fichier choisi juste avant. Les réglages du jeu en place sont notés d'abord, dans « Réglages d'avant ». */
  async importSettings() {
    const d = incoming; if (!d) throw new lib.UserError('Choisis d’abord un fichier.');
    const g = eng(), ok = !!g?.dir && await engine.ready(g);
    if (ok) await needIdle();
    await save({ ...d.launcher, pad: d.pad, sound: { ...settings.sound, ...d.sound } });
    if (d.launcher.zoom) win.webContents.setZoomFactor(d.launcher.zoom);
    if (ok) {
      await remember('Avant un fichier de réglages');
      await engine.writeGame(g.dataDir, d.jeu);
      if (d.lancement) await saveEngine({ launch: { ...d.lancement, resolution: g.launch.resolution } }); // la taille de l'écran reste celle de ce PC
      if (Object.keys(d.touches).length) { const f = await engine.keysFile(eng()); await engine.writeKeys(f, d.touches); if (f !== g.bindings) await saveEngine({ bindings: f }); }
      if (d.menu) await modmenu.bring(engineRoot(), d.menu);
    }
    incoming = null; return { style: d.style, jeu: ok };
  },
  async tryToast() { await announce([{ level: 'or', name: 'Exemple de trophée', how: 'Voilà à quoi ressemble l’annonce en pleine partie.' }]); return true; },
  discordCancel: async () => discord.stop(),
  async discordLogout() { const { discord: _, ...rest } = settings.account || {}; await save({ account: rest }); return true; },
  copyRedirect: async () => { clipboard.writeText(discord.REDIRECT); return true; },
  async modMenu() {
    const g = eng(), on = settings.modMenu !== false, running = await gameRunning(), ok = !!g?.dir && await engine.ready(g);
    if (ok && on && !running) await restMods(g).catch(console.error);
    return { on, look: await modmenu.look(engineRoot()), rested: settings.modsRested || [], key: await modmenu.key(engineRoot()), others: ok ? await modmenu.others((await toPlay(g)).dir) : [], alone: !!g?.launch?.disableNativeMods, installed: ok, running,
      live: running && menuSince ? await modmenu.status(engineRoot(), menuSince) : null };
  },
  async setMenuLook(v) { await needStopped(); await modmenu.setLook(engineRoot(), v); return true; },
  async setModMenu(on) { await save({ modMenu: !!on }); return true; },
  async toggleGameMod(file, on) { const g = await needEngine(); await needStopped(); return modmenu.toggle((await toPlay(g)).dir, String(file), !!on); },
  async pickGameMods() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis tes mods pour GTA 6', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Mods de GTA 6', extensions: ['zip', 'dll', 'asi'] }] });
    return r.filePaths;
  },
  async addGameMod(p) { const g = await needEngine(); await needStopped(); return modmenu.add((await toPlay(g)).dir, String(p), tmpRoot(), unzip); },
  /** Taille des shaders gardés, que le jeu sait refaire tout seul. */
  async cacheSize() {
    if (!eng()?.cacheDir) return null; const g = await toPlay(eng());
    let n = 0; for (const d of CACHES) for (const f of await lib.walk(path.join(g.cacheDir, d)).catch(() => [])) n += f.size;
    return n;
  },
  /** Envoie les shaders gardés dans la corbeille : rien n'est perdu pour de bon. */
  async clearCache() {
    const g = await toPlay(await needEngine()); await needIdle(); const root = path.resolve(engineRoot()), dir = path.resolve(g.cacheDir);
    if (!dir.startsWith(root + path.sep)) throw new lib.UserError('Ce dossier n’appartient pas au launcher. Je n’y touche pas.');
    for (const d of CACHES) { const p = path.join(dir, d); if (await fsp.stat(p).then(() => true, () => false)) await shell.trashItem(p); }
    await save({ shadersReady: null, shadersFailed: null }); return true;
  },
  // ----- Trophées, santé, dépannage
  async trophies() {
    const g = eng(), list = g?.dir ? await players.all(engineRoot(), g.dataDir, engine.newest).catch(() => []) : [], d = settings.done || {}, one = (x) => (x ? 1 : 0), ms = Object.values(settings.time || {}).reduce((a, b) => a + b, 0);
    const r = trophees.check({ launches: settings.launches || (settings.time ? 1 : 0), ms, longest: settings.longest || 0, days: (settings.days || []).length, players: list.length,
      style: one(d.style), mood: one(d.mood), discord: one(d.discord), pad: one(d.pad), images: (await loadFiles()).length, shaders: one(settings.shadersReady) }, settings.trophies);
    if (r.fresh.length) await save({ trophies: r.won });
    const who = g?.dir ? (await players.read(engineRoot(), g.dataDir)).current : 'j1', real = await partie.read(engineRoot(), who), fresh = await unseen(who, real);
    for (const t of real) t.old = !!settings.gameOld?.[who]?.includes(t.id);
    return { list: r.list, fresh: [...fresh, ...r.fresh.map((id) => r.list.find((x) => x.id === id))], game: real, story: g?.dir ? await partie.story(path.join(g.dataDir, '7952987A', 'saves')).catch(() => null) : null,
      linked: (await gameRunning()) && gameSince ? await partie.linked(engineRoot(), who, gameSince) : (await partie.linked(engineRoot(), who)) === 'echec' ? 'echec' : null, time: { ms, mine: settings.time?.[who] || 0, longest: settings.longest || 0, launches: settings.launches || 0, days: (settings.days || []).length }, player: list.find((p) => p.id === who)?.name || '' };
  },
  async didStyle() { await mark('style'); },
  async health() {
    const dir = gameDirVi(), drive = /^[a-z]:/i.exec(dir || '')?.[0][0] || '';
    const [out, p] = await Promise.all([run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(sante.SCRIPT(drive), 'utf16le').toString('base64')]), pcInfo()]);
    let raw = null, freeGb = null; try { raw = JSON.parse(out); } catch {}
    try { const st = await fsp.statfs(dir || engineRoot()); freeGb = (st.bavail * st.bsize) / 2 ** 30; } catch {}
    return raw ? sante.judge(raw, { freeGb, driverDate: [].concat(pcCache?.gpus || []).find((x) => p.gpu && String(x.name).includes(p.gpu.split(' ').pop()))?.date }) : null;
  },
  async fixHealth(id) {
    if (id === 'memory' || id === 'driver') return api.crashHelp(id);
    if (Object.hasOwn(sante.FIX, id)) await shell.openExternal(sante.FIX[id]);
  },
  async pastSettings() { return eng() ? (await historique.list(engineRoot())).map(({ id, at, why }) => ({ id, at, why })) : []; },
  async usePastSettings(id) { const g = await needEngine(); await needIdle(); const launch = await historique.back(engineRoot(), g, String(id)); await saveEngine({ launch: engine.cleanLaunch(launch) }); return true; },
  /** Rassemble les journaux dans un ZIP sur le bureau. L'utilisateur choisit s'il l'envoie à quelqu'un. */
  async report() {
    const who = { home: app.getPath('home'), user: os.userInfo().username }, files = [], p = await pcInfo(), g = eng();
    const tail = async (name, f) => { const b = await fsp.readFile(f).catch(() => null); if (b) files.push([name, rapport.hide(b.subarray(Math.max(0, b.length - 3e6)).toString('utf8'), who)]); };
    for (const k of Object.keys(logs)) await tail(logs[k], logFile(k));
    if (g?.dataDir) { await tail('plantages.log', path.join(g.dataDir, '7952987A', 'crashes.log')); await tail('reglages-du-jeu.ini', path.join(g.dataDir, '7952987A', 'settings.ini')); }
    await tail('mod-menu.log', path.join(engineRoot(), 'Mod Menu', 'menu.log'));
    const mods = g?.dir ? await modmenu.others((await toPlay(g)).dir) : [];
    files.unshift(['resume.txt', rapport.hide([`RéRéLab Launcher ${app.getVersion()}`, new Date().toLocaleString('fr-FR'), '', ...p.sections.map((s) => `${s.title} : ${s.name}`), '', `Mod menu : ${settings.modMenu === false ? 'coupé' : 'activé'}`, `Autres mods : ${mods.map((m) => `${m.name}${m.on ? '' : ' (en pause)'}`).join(', ') || 'aucun'}`, `Dernier plantage : ${lastFailure ? `${lastFailure.title} ${lastFailure.code || ''}` : 'aucun'}`, `Options de lancement : ${JSON.stringify(g?.launch || {})}`].join('\r\n'), who)]);
    const d = new Date(), n = (x) => String(x).padStart(2, '0'), to = path.join(app.getPath('desktop'), `Rapport RereLab ${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}h${n(d.getMinutes())}.zip`);
    await fsp.writeFile(to, rapport.zip(files)); shell.showItemInFolder(to); return path.basename(to);
  },
  /** Raccourci sur le bureau qui lance directement GTA 6. */
  async gameShortcut() {
    if (process.platform !== 'win32') throw new lib.UserError('Disponible seulement sur Windows.');
    const ico = path.join(app.getPath('userData'), 'gta6.ico'); await fsp.writeFile(ico, await fsp.readFile(path.join(__dirname, '../assets/gta6.ico')));
    if (!shell.writeShortcutLink(path.join(app.getPath('desktop'), 'Jouer à GTA 6.lnk'), 'create', { target: process.execPath, args: '--jouer', cwd: path.dirname(process.execPath), icon: ico, iconIndex: 0, description: 'Lance GTA 6 avec RéRéLab' })) throw new lib.UserError('Windows n’a pas pu créer le raccourci.');
    return true;
  },
  async setMenuKey(code) {
    if (await gameRunning()) throw new lib.UserError('Le jeu tourne. Change la touche dans les réglages du menu, en jeu.');
    if (!await modmenu.setKey(engineRoot(), Number(code))) throw new lib.UserError('Cette touche sert déjà ailleurs. Essaie F5, Inser, Début, Fin ou une touche du pavé numérique.');
    return true;
  },
  async crashHelp(id) {
    if (id === 'driver') { const gpu = (await pcInfo()).gpu || ''; await shell.openExternal(/amd|radeon/i.test(gpu) ? 'https://www.amd.com/en/support' : /intel|arc/i.test(gpu) ? 'https://www.intel.com/content/www/us/en/download-center/home.html' : 'https://www.nvidia.com/Download/index.aspx'); }
    if (id === 'memory') await new Promise((ok) => execFile('SystemPropertiesPerformance.exe', [], () => ok()).once('spawn', ok));
    return true;
  },
  async setKey(k, v) {
    const g = await needEngine(), text = engine.keyValue(k, v);
    if (text === null) throw new lib.UserError('Cette touche n’est pas possible.');
    const f = await engine.keysFile(g);
    await engine.writeKeys(f, { [k]: text });
    if (f !== g.bindings) await saveEngine({ bindings: f });
  },
  async resetKeys() { const g = await needEngine(), f = await engine.keysFile(g); await engine.writeKeys(f, engine.allKeys()); if (f !== g.bindings) await saveEngine({ bindings: f }); return true; },
  async setViPreset(id) {
    const g = await needEngine(), p = engine.PRESETS.find((x) => x[0] === id);
    if (!p) return;
    await needIdle();
    await remember(`Profil ${p[1]}`);
    await engine.writeGame(g.dataDir, p[3]);
  },
  async profiles() {
    const g = await needEngine();
    const roots = [app.getPath('appData'), process.env.LOCALAPPDATA].filter(Boolean);
    const saves = await engine.findProfiles(roots, g.dataDir);
    return { players: await players.all(engineRoot(), g.dataDir, engine.newest), backups: await reserve.listBackups(engineRoot(), (await players.read(engineRoot(), g.dataDir)).current), saves, current: profileName(), names: [...new Set([profileName(), ...Object.keys(g.profiles || {})])] };
  },
  async useProfile(dir) {
    const g = await needEngine(); await needIdle();
    const from = await engine.resolveProfile(String(dir));
    if (!from) throw new lib.UserError('Aucune sauvegarde de GTA 6 dans ce dossier.');
    if (path.resolve(from).toLowerCase() === path.resolve(g.dataDir).toLowerCase()) return true;
    await engine.importProfile(from, g.dataDir);
    return true;
  },
  async restoreBackup(id) { const g = await needEngine(); await needIdle(); await reserve.restore(engineRoot(), g.dataDir, String(id), (await players.read(engineRoot(), g.dataDir)).current); return true; },
  /** Change de joueur, ou en crée un. La partie en cours est d'abord copiée. */
  async usePlayer(id) { const g = await needEngine(); await needIdle(); await savePlayer(g); await players.use(engineRoot(), g.dataDir, String(id)); return true; },
  async newPlayer(name) { const g = await needEngine(); await needIdle(); await savePlayer(g); await players.create(engineRoot(), g.dataDir, name); return true; },
  async renamePlayer(id, name) { const g = await needEngine(); await players.rename(engineRoot(), g.dataDir, String(id), name); return true; },
  async repairEngine() {
    if (repairing) return;
    // Le programme lui-même peut manquer, par exemple après un passage de l'antivirus.
    const g = eng()?.dir && !installing && await reserve.hasReserve(engineRoot()) ? eng() : await needEngine(); await needIdle();
    repairing = { done: 0, total: 0, step: 'check' };
    try {
      if (reserving) { repairing.step = 'copy'; await reserving; }
      const root = engineRoot(), bar = (step) => (done, total) => { repairing = { step, done, total }; };
      if (!await reserve.hasReserve(root)) {
        const src = await findPack();
        // Sans copie, on réinstalle depuis l'ancien dossier s'il existe encore.
        if (!src) throw new lib.UserError('Il n’y a pas encore de copie de réparation, et les fichiers d’origine ont disparu.');
        repairing = null; await api.installEngine(); return { checked: 0, fixed: 0, lost: 0, reinstalled: true };
      }
      return await reserve.repair(root, g.dir, bar('check'));
    } finally { repairing = null; }
  },
  repairProgress: async () => repairing,
  async setSound(k, v) {
    if ((k === 'on' && typeof v === 'boolean') || (k === 'volume' && Number.isFinite(v) && v >= 0 && v <= 1) || (k === 'start' && Number.isFinite(v) && v >= 0 && v < 36000)) await save({ sound: { ...sound(), [k]: v } });
    return sound();
  },
  async pickMusic() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis une musique', properties: ['openFile'], filters: [{ name: 'Musiques', extensions: ['mp3', 'wav', 'ogg', 'opus', 'flac', 'm4a', 'aac'] }] });
    if (r.canceled) return null;
    if ((await fsp.stat(r.filePaths[0])).size > 60e6) throw new lib.UserError('Ce fichier est trop gros. Choisis-en un de moins de 60 Mo.');
    await fsp.mkdir(app.getPath('userData'), { recursive: true }); await fsp.copyFile(r.filePaths[0], musicFile());
    await save({ sound: { ...sound(), music: path.basename(r.filePaths[0]), start: 0 } });
    return true;
  },
  async resetMusic() { await save({ sound: { ...sound(), music: null, start: 0 } }); return true; },
  async sound(kind) {
    if (kind === 'course') return fsp.readFile(path.join(__dirname, '../assets/sons/course.opus'));
    if (kind === 'musique') return (sound().music && await fsp.readFile(musicFile()).catch(() => null)) || fsp.readFile(path.join(__dirname, '../assets/sons/musique.opus'));
  },
  async pickProfile() {
    await needEngine();
    const dir = await pickFolder('Choisis le dossier qui contient tes sauvegardes');
    return dir ? api.useProfile(dir) : null;
  },
  /** Range les réglages actuels sous leur nom, puis applique ceux du profil choisi. */
  async applyPreset(name) {
    const g = await needEngine(); await needIdle();
    const all = { ...(g.profiles || {}) }, next = Object.hasOwn(all, name) && all[name];
    if (!next || name === profileName()) return;
    all[profileName()] = { launch: g.launch, game: await engine.readGame(g.dataDir) };
    const reset = Object.fromEntries(Object.keys(all[profileName()].game).map((k) => [k, 'default']));
    await engine.writeGame(g.dataDir, { ...reset, ...next.game });
    await saveEngine({ launch: engine.cleanLaunch(next.launch), profiles: all, profile: name, beforePro: null });
    return true;
  },
  async pickViImage() {
    const r = await dialog.showOpenDialog(win, { title: 'Choisis une image', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
    if (r.canceled) return null;
    await fsp.copyFile(r.filePaths[0], viImage()); await save({ viImage: 'custom' });
    return 'ok';
  },
  viImage: async () => (settings.viImage === '3d' ? null : settings.viImage === 'scene' ? 'decor' : settings.viImage === 'custom' ? fsp.readFile(viImage()).catch(() => 'affiche') : 'affiche'),
  setViImage: async (v) => { if (['default', '3d', 'scene'].includes(v)) await save({ viImage: v }); },
  async pc() {
    const p = await pcInfo();
    let freeGb = null;
    try { const st = await fsp.statfs(settings.engine?.cacheDir || app.getPath('home')); freeGb = (st.bavail * st.bsize) / 2 ** 30; } catch {}
    const ramGb = p.ramGb || os.totalmem() / 2 ** 30;
    return { sections: p.sections, grade: lib.gradePc({ ramGb, freeGb, windowsBuild: p.build, vramGb: p.vramGb }) };
  },
  async open(what) {
    const urls = { discordDev: 'https://discord.com/developers/applications', discord: server.discord };
    // L'application Discord s'ouvre directement sur l'invitation si elle est installée, sinon le navigateur.
    if (what === 'discord') await mark('discord');
    const invite = what === 'discord' && /^https:\/\/discord\.gg\/([\w-]+)$/.exec(server.discord)?.[1];
    if (invite && app.getApplicationNameForProtocol('discord://') && await shell.openExternal(`discord://-/invite/${invite}`).then(() => true, () => false)) return;
    if (/^https:\/\//.test(urls[what] || '')) await shell.openExternal(urls[what]);
    if (Object.hasOwn(logs, what)) await shell.openPath(logFile(what));
    if (what === 'engine') await shell.openPath((await toPlay(await needEngine())).dir);
  },
  async videoTitle(id) {
    if (!VIDEO.test(id)) throw new lib.UserError('Ce n’est pas un lien de vidéo YouTube.');
    const r = await net.fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!r) throw new lib.UserError('YouTube ne répond pas. Vérifie ta connexion.');
    if (!r.ok) throw new lib.UserError('Cette vidéo n’existe pas ou ne peut pas se lire en dehors de YouTube.');
    const v = await r.json(); return { name: String(v.title || 'Vidéo').slice(0, 90), by: String(v.author_name || 'YouTube').slice(0, 50) };
  },
  async openVideo(id) { if (VIDEO.test(id)) await shell.openExternal(`https://www.youtube.com/watch?v=${id}`); },
  carModel: () => fsp.readFile(path.join(__dirname, '../assets/car.glb')),
  again: async () => { setTimeout(() => win.isDestroyed() || win.webContents.reload(), 0); },
  minimize: async () => win.minimize(),
  maximize: async () => (win.isMaximized() ? win.unmaximize() : win.maximize()),
  close: async () => win.close(),
};

/** Vidéos : YouTube demande à une application de se présenter, et rien d'autre que son lecteur ne s'ouvre ici. */
const VIDEO = /^[\w-]{11}$/, PLAYER = 'https://www.youtube-nocookie.com/';
function allowPlayer(contents) {
  const ses = session.defaultSession, ours = (u) => String(u).startsWith('file:');
  ses.webRequest.onBeforeSendHeaders({ urls: [`${PLAYER}embed/*`] }, ({ requestHeaders: h }, done) => done({ requestHeaders: { ...h, Referer: 'https://com.rerelab.launcher/' } }));
  ses.setPermissionRequestHandler((_, what, done, d) => done(what === 'fullscreen' || ours(d.requestingUrl)));
  contents.on('will-frame-navigate', (e) => { if (!e.isMainFrame && !e.url.startsWith(PLAYER)) e.preventDefault(); });
}

ipcMain.handle('api', async (e, name, ...args) => {
  if (e.senderFrame !== win?.webContents.mainFrame || !Object.hasOwn(api, name)) return { error: 'Action refusée.' };
  try { return { value: await api[name](...args) }; } catch (err) {
    if (err instanceof lib.UserError) return { error: err.message };
    console.error(name, err);
    if (['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) return { error: 'Windows bloque l’accès à ce fichier. Ferme le jeu, puis réessaie.' };
    if (err.code === 'ENOSPC') return { error: 'Il n’y a plus assez de place sur le disque.' };
    return { error: 'Une erreur est survenue. Réessaie.' };
  }
});

/** Passe les dossiers du jeu au nom RereLab, puis corrige les chemins enregistrés. */
async function rehome() {
  const g = eng(), names = [maison.OLD.exe, maison.NEW.exe];
  // Rien à faire la plupart du temps : on évite d'interroger Windows à chaque ouverture.
  if (path.basename(engineRoot()) === maison.NEW.root && !fs.existsSync(path.join(engineRoot(), maison.OLD.engine)) && !String(g?.dir || '').includes(maison.OLD.engine)) return;
  for (const n of names) if ((await pids(n)).length) return;
  const next = await maison.settle(dataBase(), g);
  if (JSON.stringify(next) !== JSON.stringify(g)) await save({ engine: next });
}
/** Le launcher doit tourner sous son vrai nom, avec le R. Sinon il se rouvre tout de suite avec le bon programme. */
async function switchProgram() {
  if (process.platform !== 'win32' || !app.isPackaged || process.argv.includes('--bon-programme')) return false;
  const dir = path.dirname(process.execPath), now = path.join(dir, maison.NEW.app), before = await fsp.stat(now).catch(() => null);
  if (!await maison.program(dir, path.join(__dirname, '../assets/programme.bin'))) return false;
  const same = before && (await fsp.stat(now)).mtimeMs === before.mtimeMs;
  if (same && path.basename(process.execPath).toLowerCase() === maison.NEW.app.toLowerCase()) return false;
  app.releaseSingleInstanceLock();
  app.relaunch({ execPath: now, args: [...process.argv.slice(1), '--bon-programme'] }); app.exit(0);
  return true;
}
/** Les raccourcis du bureau, du menu Démarrer et de la barre des tâches mènent au bon programme, avec le R. */
async function fixShortcuts() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const dir = path.dirname(process.execPath), old = path.join(dir, maison.OLD.app), now = path.join(dir, maison.NEW.app), icon = path.join(dir, 'rerelab-vice.ico');
  await maison.tidy(dir);
  if (!fs.existsSync(now)) return;
  // Un nouveau nom de fichier pour l'icône : Windows garde les anciennes en mémoire.
  if (!fs.existsSync(icon)) await fsp.writeFile(icon, await fsp.readFile(path.join(__dirname, '../assets/rerelab.ico')));
  const ad = app.getPath('appData'), places = [app.getPath('desktop'), path.join(ad, 'Microsoft/Windows/Start Menu/Programs'), path.join(ad, 'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar')];
  for (const d of places) for (const f of await fsp.readdir(d).catch(() => [])) {
    if (!/\.lnk$/i.test(f)) continue;
    const l = path.join(d, f); let s; try { s = shell.readShortcutLink(l); } catch { continue; }
    const t = path.resolve(s.target || '.').toLowerCase();
    // « Jouer à GTA 6 » peut viser un ancien dossier du launcher, effacé depuis : il est réparé aussi.
    const play = /--jouer/.test(s.args || ''), lost = play && [maison.OLD.app, maison.NEW.app].some((n) => n.toLowerCase() === path.basename(t)) && !fs.existsSync(s.target);
    if (!lost && t !== old.toLowerCase() && t !== now.toLowerCase()) continue;
    if (t === now.toLowerCase() && (play || s.icon === icon)) continue;
    shell.writeShortcutLink(l, 'update', play ? { ...s, target: now, cwd: dir } : { ...s, target: now, icon, iconIndex: 0, description: 'RéRéLab Launcher' });
  }
  const login = app.getLoginItemSettings({ path: old }); if (login.openAtLogin) { app.setLoginItemSettings({ openAtLogin: false, path: old }); app.setLoginItemSettings({ openAtLogin: true, path: now }); }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  const direct = (argv) => { if (argv.includes('--jouer')) win?.webContents.executeJavaScript('directPlay()').catch(console.error); };
  app.on('second-instance', (_, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); direct(argv); } });
  app.whenReady().then(async () => {
    if (await switchProgram().catch((e) => { console.error('programme gardé :', e); return false; })) return;
    // Des réglages illisibles sont gardés à côté : le prochain enregistrement les effacerait.
    try { settings = JSON.parse((await fsp.readFile(settingsFile(), 'utf8')).replace(/^\uFEFF/, '')) || {}; }
    catch (e) { if (e.code !== 'ENOENT') { console.error(e); await fsp.copyFile(settingsFile(), `${settingsFile()}.abime-${Date.now()}`).catch(console.error); } }
    if (settings.engine) settings.engine.launch = settings.engine.launch ? engine.cleanLaunch(settings.engine.launch) : engine.freshLaunch();
    I18N.set(settings.lang);
    await rehome().catch(console.error);
    await oneEngine().catch(console.error);
    // Musique posée par la mise à jour, à côté des réglages : elle devient la musique de l'onglet GTA 6.
    await fsp.rename(path.join(app.getPath('userData'), 'musique-a-installer.mp3'), musicFile())
      .then(() => save({ sound: { ...sound(), music: 'Musique GTA 6 RéRéLab', start: 0 } })).catch((e) => { if (e.code !== 'ENOENT') console.error(e); });
    win = new BrowserWindow({
      width: 1360, height: 820, minWidth: 940, minHeight: 600, frame: false, show: false, backgroundColor: '#000000', title: 'RéRéLab',
      icon: path.join(__dirname, '../assets/icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    if (process.platform === 'win32' && app.isPackaged) {
      // La barre des tâches montre le R, même quand le programme installé porte encore son ancienne icône.
      const ico = path.join(app.getPath('userData'), 'rerelab-vice.ico');
      fsp.mkdir(path.dirname(ico), { recursive: true }).then(() => fsp.readFile(path.join(__dirname, '../assets/rerelab.ico'))).then((b) => fsp.writeFile(ico, b)).then(() => win.setAppDetails({ appId: 'rerelab.launcher', appIconPath: ico, appIconIndex: 0, relaunchCommand: `"${process.execPath}"`, relaunchDisplayName: 'RéRéLab Launcher' })).catch(console.error);
    }
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    allowPlayer(win.webContents);
    win.once('ready-to-show', () => win.show());
    win.on('minimize', () => setTimeout(() => restPage(), 600)); win.on('restore', () => wakePage()); win.on('focus', () => wakePage());
    win.webContents.on('did-finish-load', () => { if (settings.zoom) win.webContents.setZoomFactor(settings.zoom); });
    win.webContents.once('did-finish-load', () => direct(process.argv));
    setTimeout(() => fixShortcuts().catch(console.error), 9000);
    // Le launcher a été rouvert pendant une partie : le suivi des trophées reprend.
    setTimeout(async () => { const g = eng(); if (g?.dir && !gameChild && await gameRunning()) watchGame((await players.read(engineRoot(), g.dataDir)).current, 1); }, 7000);
    setTimeout(() => keepReserve().catch(console.error), 20000);
    win.loadFile(path.join(__dirname, 'index.html'));
  });
  app.on('before-quit', () => { if (preparer) preparer.stop(); });
  app.on('window-all-closed', () => app.quit());
}
