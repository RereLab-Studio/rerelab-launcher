'use strict';
// « Mes réglages » dans un seul fichier, à garder ou à emporter sur un autre PC. Jamais de nom, de compte Discord ni de dossier dedans.
const fs = require('fs/promises'), path = require('path');
const engine = require('./engine'), manette = require('./manette'), modmenu = require('./modmenu');
const { UserError } = require('./lib');
const KIND = 'rerelab-reglages', MAX = 2e6;
const bool = (v) => typeof v === 'boolean', oneOf = (...l) => (v) => l.includes(v);
// Seulement ces réglages du launcher, chacun avec sa vérification.
const OWN = { lang: oneOf('fr', 'en', 'es', 'de'), effects: oneOf('auto', 'full', 'light'), zoom: oneOf(.9, 1, 1.1, 1.25), loadScreen: bool, guardUltra: bool, shadersWhen: oneOf('jeu', 'avant'), gameToasts: bool, discordGame: bool, closeOnPlay: bool, modMenu: bool, firstPerson: bool, viImage: oneOf('default', 'scene', '3d'), tab: oneOf('vi', 'rp') };
const STYLE = { mode: oneOf('saisons', 'fixe'), id: (v) => /^[a-z]{2,12}$/.test(v), couleurs: oneOf('vice', 'style'), fond: (v) => /^[a-z]{2,12}$/.test(v), perso: (v) => /^#[0-9a-f]{6}$/i.test(v), decor: bool, ouverture: bool };
const pick = (rules, raw) => Object.fromEntries(Object.entries(rules).filter(([k, ok]) => raw && Object.hasOwn(raw, k) && (typeof raw[k] !== 'object') && ok(raw[k])).map(([k]) => [k, raw[k]]));

/** Rassemble tout. g : le moteur installé, ou rien. */
async function collect({ settings, style, g, root, version }) {
  const out = { type: KIND, format: 1, version, date: new Date().toISOString().slice(0, 10), launcher: pick(OWN, settings), style: pick(STYLE, style), sound: { on: settings.sound?.on !== false, volume: settings.sound?.volume ?? .6 }, pad: manette.clean(settings.pad) };
  if (g?.dataDir) {
    out.jeu = Object.fromEntries(Object.entries(await engine.readGame(g.dataDir)).filter(([k, v]) => engine.checkGame(k, v)));
    out.lancement = engine.cleanLaunch(g.launch);
    out.touches = engine.readKeysText(await fs.readFile(await engine.keysFile(g), 'utf8').catch(() => ''));
    out.menu = await modmenu.carry(root);
  }
  return out;
}
/** Lit un fichier choisi par le joueur. Tout ce qui n'est pas connu est laissé de côté. */
async function read(file) {
  const s = await fs.stat(file); if (!s.isFile() || s.size > MAX) throw new UserError('Ce fichier est trop gros pour être un fichier de réglages.');
  let d; try { d = JSON.parse(await fs.readFile(file, 'utf8')); } catch { throw new UserError('Ce fichier n’est pas un fichier de réglages RéRéLab, ou il est abîmé.'); }
  if (d?.type !== KIND) throw new UserError('Ce fichier n’est pas un fichier de réglages RéRéLab.');
  if (!(d.format <= 1)) throw new UserError('Ce fichier vient d’une version plus récente du launcher. Mets d’abord le launcher à jour.');
  const touches = {}; for (const [k, v] of Object.entries(d.touches || {})) { const t = engine.keyValue(k, v); if (t !== null) touches[k] = t; }
  const volume = Number(d.sound?.volume);
  return { version: /^\d+\.\d+\.\d+$/.test(d.version) ? d.version : '', date: /^\d{4}-\d\d-\d\d$/.test(d.date) ? d.date : '', launcher: pick(OWN, d.launcher), style: pick(STYLE, d.style), sound: { on: d.sound?.on !== false, volume: volume >= 0 && volume <= 1 ? volume : .6 }, pad: manette.clean(d.pad),
    jeu: Object.fromEntries(Object.entries(d.jeu || {}).filter(([k, v]) => engine.checkGame(k, v))), lancement: d.lancement ? engine.cleanLaunch(d.lancement) : null, touches, menu: d.menu && typeof d.menu === 'object' ? d.menu : null };
}
const name = (d = new Date()) => `Mes réglages RéRéLab ${d.toLocaleDateString('fr-CA')}.json`;
module.exports = { collect, read, name, KIND };
