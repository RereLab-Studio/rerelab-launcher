'use strict';
// Réglages de manette. Le jeu les lit au lancement, par la variable DREAM_PAD (voir dream-pad.c).
const PARTS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'V', 'M', 'L3', 'R3', 'U', 'D', 'L', 'R', 'LT', 'RT'];
const DEFAULT = { map: Object.fromEntries(PARTS.map((p) => [p, p])), swap: false, invertL: false, invertR: false, deadL: 0, deadR: 0, trigger: 1 };
const RANGE = { deadL: 20, deadR: 20, trigger: 9 };
const NONE = 'none';
/** Garde seulement ce qui est permis, le reste revient aux valeurs d'origine. */
function clean(raw) {
  const out = { ...DEFAULT, map: { ...DEFAULT.map } };
  for (const p of PARTS) { const v = raw?.map?.[p]; if (v === NONE || PARTS.includes(v)) out.map[p] = v; }
  for (const k of ['swap', 'invertL', 'invertR']) if (typeof raw?.[k] === 'boolean') out[k] = raw[k];
  for (const [k, max] of Object.entries(RANGE)) if (Number.isInteger(raw?.[k]) && raw[k] >= 0 && raw[k] <= max) out[k] = raw[k];
  return out;
}
/** La même chose sous la forme que le jeu lit, ou null si tout est d'origine. */
function encode(raw) {
  const c = clean(raw), letter = (n) => String.fromCharCode(97 + n), bit = (v) => (v ? '1' : '0');
  if (JSON.stringify(c) === JSON.stringify(DEFAULT)) return null;
  return PARTS.map((p) => (c.map[p] === NONE ? 'z' : letter(PARTS.indexOf(c.map[p])))).join('') + bit(c.swap) + bit(c.invertL) + bit(c.invertR) + letter(c.deadL) + letter(c.deadR) + letter(c.trigger);
}
module.exports = { PARTS, DEFAULT, clean, encode };
