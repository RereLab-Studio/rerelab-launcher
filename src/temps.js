'use strict';
// Temps de jeu de chaque joueur, jour par jour. Rien ne sort du PC.
const DAYS = 400, key = (t) => new Date(t).toLocaleDateString('fr-CA');
/** Ajoute une partie. all : { joueur: { n, longest, first, last, days } } */
function add(all, who, start, ms) {
  const p = all?.[who] || {}, days = { ...p.days };
  // Une partie qui passe minuit compte pour les deux jours.
  for (let t = start; t < start + ms;) { const next = new Date(t); next.setHours(24, 0, 0, 0); const end = Math.min(next.getTime(), start + ms); days[key(t)] = (days[key(t)] || 0) + (end - t); t = end; }
  const kept = Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-DAYS));
  return { ...all, [who]: { n: (p.n || 0) + 1, longest: Math.max(p.longest || 0, ms), first: p.first || start, last: start + ms, days: kept } };
}
/** Les 14 derniers jours pour le graphique, et la série de jours d'affilée. */
function view(p, now = Date.now()) {
  const d = p?.days || {}, back = (n) => { const x = new Date(now); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); return x.getTime(); };
  const list = Array.from({ length: 14 }, (_, i) => ({ at: back(13 - i), ms: d[key(back(13 - i))] || 0 }));
  let run = 0; for (let i = d[key(back(0))] ? 0 : 1; d[key(back(i))]; i++) run++;
  const sum = (n) => list.slice(-n).reduce((a, x) => a + x.ms, 0);
  return { n: p?.n || 0, longest: p?.longest || 0, first: p?.first || 0, last: p?.last || 0, list, week: sum(7), before: list.slice(0, 7).reduce((a, x) => a + x.ms, 0), run, days: Object.keys(d).length };
}
module.exports = { add, view };
