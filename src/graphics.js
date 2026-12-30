'use strict';
// Réglages graphiques de GTA V dans FiveM (gta5_settings.xml). On ne change que des balises déjà présentes.
const fsp = require('fs').promises;
const { UserError } = require('./lib');

const Q4 = [[0, 'Normal'], [1, 'Élevé'], [2, 'Très élevé'], [3, 'Ultra']];
const Q3 = Q4.slice(0, 3);
// [balise, nom, choix, Performance, Équilibré, Qualité, Ultra, ce que ça coûte]
const OPTIONS = [
  ['TextureQuality', 'Textures', Q3, 0, 1, 2, 2, 'Surtout la mémoire vidéo'],
  ['ShaderQuality', 'Shaders', Q3, 0, 1, 2, 2, 'Impact moyen'],
  ['ShadowQuality', 'Ombres', [[1, 'Normal'], [2, 'Élevé'], [3, 'Très élevé']], 1, 1, 2, 3, 'Impact fort'],
  ['Shadow_SoftShadows', 'Ombres douces', [[0, 'Nettes'], [1, 'Douces'], [2, 'Plus douces'], [3, 'Très douces']], 0, 1, 2, 3, 'Impact moyen'],
  ['ReflectionQuality', 'Reflets', Q4, 0, 1, 2, 3, 'Impact fort'],
  ['WaterQuality', 'Eau', Q3, 0, 1, 1, 2, 'Impact faible'],
  ['ParticleQuality', 'Particules', Q3, 0, 1, 1, 2, 'Impact faible'],
  ['GrassQuality', 'Herbe', Q4, 0, 0, 1, 2, 'Impact très fort hors de la ville'],
  ['PostFX', 'Post-traitement', Q4, 0, 1, 2, 3, 'Impact moyen'],
  ['SSAO', 'Occlusion ambiante', [[0, 'Désactivée'], [1, 'Normale'], [2, 'Élevée']], 0, 1, 2, 2, 'Impact moyen'],
  ['Tessellation', 'Tessellation', [[0, 'Désactivée'], [1, 'Normale'], [2, 'Élevée'], [3, 'Très élevée']], 0, 0, 1, 2, 'Impact faible'],
  ['AnisotropicFiltering', 'Filtrage anisotrope', [[0, 'Désactivé'], [2, 'x2'], [4, 'x4'], [8, 'x8'], [16, 'x16']], 4, 8, 16, 16, 'Impact faible'],
  ['MSAA', 'Anticrénelage MSAA', [[0, 'Désactivé'], [2, 'x2'], [4, 'x4'], [8, 'x8']], 0, 0, 0, 2, 'Impact très fort'],
];
const PRESETS = [['performance', 'Performance'], ['balanced', 'Équilibré'], ['quality', 'Qualité'], ['ultra', 'Ultra']];

/** Profil conseillé d'après la carte graphique et la définition de l'écran. */
function recommend({ gpu, vramGb, width, height }) {
  const integrated = /intel.*(hd|uhd|iris)|radeon\(tm\) graphics|radeon graphics|vega \d+ graphics/i.test(gpu || '');
  if (integrated) return 'performance';
  if (vramGb == null) return 'balanced';
  let i = vramGb < 2.9 ? 0 : vramGb < 5.5 ? 1 : vramGb < 9.5 ? 2 : 3;
  if ((width || 0) * (height || 0) > 6e6) i = Math.max(0, i - 1);
  return PRESETS[i][0];
}

const tag = (n) => new RegExp(`(<${n}\\s+value=")([^"]*)(")`);
function parse(xml) {
  const out = {};
  for (const [n] of OPTIONS) { const m = xml.match(tag(n)); if (m) out[n] = Math.round(Number(m[2])); }
  return out;
}
function patch(xml, values) {
  for (const [n, , choices] of OPTIONS) {
    if (!(n in values)) continue;
    if (!choices.some((c) => c[0] === values[n])) throw new UserError('Réglage invalide.');
    xml = xml.replace(tag(n), (_, a, b, c) => a + values[n] + c);
  }
  return xml;
}
function presetValues(id) {
  const i = PRESETS.findIndex((p) => p[0] === id);
  if (i < 0) throw new UserError('Profil inconnu.');
  return Object.fromEntries(OPTIONS.map((o) => [o[0], o[3 + i]]));
}
const currentPreset = (cur) => (PRESETS.find(([id]) => { const p = presetValues(id); return Object.keys(cur).length && Object.keys(cur).every((k) => cur[k] === p[k]); }) || [null])[0];

async function read(file) {
  let xml;
  try { xml = await fsp.readFile(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  const values = parse(xml);
  return { values, preset: currentPreset(values), backup: await fsp.access(file + '.dreamrp-backup').then(() => true, () => false) };
}
async function write(file, values) {
  const xml = await fsp.readFile(file, 'utf8');
  const next = patch(xml, values);
  await fsp.writeFile(file + '.dreamrp-backup', xml, { flag: 'wx' }).catch((e) => { if (e.code !== 'EEXIST') throw e; });
  await fsp.writeFile(file, next);
}
async function restore(file) { await fsp.copyFile(file + '.dreamrp-backup', file); await fsp.rm(file + '.dreamrp-backup'); }

module.exports = { OPTIONS, PRESETS, recommend, parse, patch, presetValues, currentPreset, read, write, restore };
