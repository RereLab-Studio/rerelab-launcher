'use strict';
// Trophées RéRéLab : ils suivent ce que tu fais dans le launcher et ton temps de jeu.
const H = 3600000;
// [identifiant, niveau, nom, comment l'avoir, avancement(d) -> [fait, but]]
const LIST = [
  ['depart', 'bronze', 'Premier départ', 'Lance GTA 6 une fois.', (d) => [d.launches, 1]],
  ['style', 'bronze', 'À ton image', 'Change le style du launcher.', (d) => [d.style, 1]],
  ['regle', 'bronze', 'Bien réglé', 'Choisis un mode graphique sur l’accueil.', (d) => [d.mood, 1]],
  ['discord', 'bronze', 'Dans l’équipe', 'Rejoins le serveur Discord RéRéLab.', (d) => [d.discord, 1]],
  ['photo', 'bronze', 'Décorateur', 'Ajoute ta propre image de chargement.', (d) => [d.images, 1]],
  ['shaders', 'argent', 'Moteur chaud', 'Prépare les shaders jusqu’au bout.', (d) => [d.shaders, 1]],
  ['heure', 'argent', 'Bienvenue en ville', 'Joue 1 heure.', (d) => [d.ms, H, 'h']],
  ['duo', 'argent', 'À deux', 'Crée un deuxième joueur.', (d) => [d.players, 2]],
  ['pilote', 'argent', 'Pilote', 'Règle ta manette à ta façon.', (d) => [d.pad, 1]],
  ['dix', 'argent', 'Habitué', 'Lance GTA 6 dix fois.', (d) => [d.launches, 10]],
  ['heures10', 'or', 'Roi de la nuit', 'Joue 10 heures.', (d) => [d.ms, 10 * H, 'h']],
  ['session', 'or', 'Sans pause', 'Joue 3 heures d’affilée.', (d) => [d.longest, 3 * H, 'h']],
  ['semaine', 'or', 'Tous les jours', 'Joue 7 jours différents.', (d) => [d.days, 7]],
  ['heures50', 'mythique', 'Légende', 'Joue 50 heures.', (d) => [d.ms, 50 * H, 'h']],
  ['tout', 'mythique', 'RéRéLab ultime', 'Gagne tous les autres trophées.', (d) => [d.won, 14]],
];
/** Renvoie la liste pour l'écran et les trophées gagnés à l'instant. */
function check(data, won = {}, now = Date.now()) {
  const next = { ...won }, fresh = [];
  const show = LIST.map(([id, level, name, how, f]) => {
    const [v, goal, unit] = f({ ...data, won: Object.keys(next).filter((k) => k !== 'tout').length });
    if (!next[id] && v >= goal) { next[id] = now; fresh.push(id); }
    return { id, level, name, how, at: next[id] || 0, done: Math.min(v, goal), goal, unit: unit || '' };
  });
  return { list: show, won: next, fresh };
}
module.exports = { LIST, check };
