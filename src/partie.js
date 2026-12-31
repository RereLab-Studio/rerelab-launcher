'use strict';
// Vrais trophées de GTA 6 : le jeu annonce sa progression, RereLab-Trophees.dll la note dans un fichier par joueur, et le launcher la montre.
const fs = require('fs'), fsp = fs.promises, path = require('path');
const DLL = 'RereLab-Trophees.dll', B = 'bronze', A = 'argent', O = 'or';
// [numéro donné par le jeu, niveau, nom, comment l'avoir, caché]
const LIST = [
  [1, B, 'Un goût de paradis', 'Termine « Partie de pêche ».', 1],
  [2, B, 'Paradis perdu', 'Termine le chapitre 1.', 1],
  [3, B, 'N*s, cul et argent sale', 'Termine le chapitre 2.', 1],
  [4, B, 'Vice City, baby !', 'Termine le chapitre 3.', 1],
  [5, B, 'Le top du top, Ma', 'Termine le chapitre 4.', 1],
  [6, O, 'Faut que tu saches quand descendre', 'Termine la dernière mission.', 1],
  [7, B, 'Tu me fais confiance ?', 'Termine « Course matinale ».', 1],
  [8, B, 'Faire sauter la banque', 'Termine « Le coup du cartel ».', 1],
  [9, B, 'La vie de famille', 'Termine « Jeu d’enfant ».', 1],
  [10, B, 'La chute de DWNPLY', 'Termine « Têtes d’affiche ».'],
  [11, B, 'Détournement', 'Termine « Trafic aérien ».'],
  [12, B, 'Tempête de neige', 'Termine « Opération Savage Glory ».'],
  [13, O, 'Une longue route', 'Termine le jeu à 100 %.'],
  [14, A, 'Casse-cou jusqu’au bout', 'Effectue 250 cascades.'],
  [15, B, 'Touche-à-tout', 'Essaie chaque type d’activité au moins une fois.'],
  [16, A, 'Le Flingueur', 'Gagne l’or dans tous les défis de stand de tir.'],
  [17, B, 'Top Fun', 'Gagne une course de drones Top Fun dans chaque lieu.'],
  [18, B, 'L’argent, pas la reconnaissance', 'Remporte 20 courses différentes.'],
  [19, B, 'Joli coup de canne', 'Bats Cal dans un défi de pêche.'],
  [20, B, 'As du manche', 'Termine une partie de jeu d’arcade.'],
  [21, B, 'La route vers le rétablissement', 'Termine la dernière mission pour Andy.', 1],
  [22, B, 'C’était pas un accident de bateau', 'Termine la dernière mission pour Kenton.', 1],
  [23, B, 'Cavalier seul', 'Termine la dernière mission pour Billy.', 1],
  [24, A, 'Inconnus et détraqués', 'Termine 8 séries de missions pour des inconnus en Leonida.'],
  [25, B, 'L’offre et la demande', 'Termine la dernière mission pour Randy.', 1],
  [26, B, 'Spin On This !', 'Termine la dernière mission pour Tyrone.', 1],
  [27, B, 'Faut rester positifs', 'Médite dans chaque lieu prévu en Leonida.'],
  [28, B, 'Go élan', 'Chasse un animal unique pour Bret.', 1],
  [29, A, 'Cartes sur table', 'Assemble 3 séries de cartes à collectionner.'],
  [30, A, 'Coup de WAiNKeur', 'Utilise WAiNK It dans 100 lieux.'],
  [31, B, 'Une dernière chose', 'Termine 50 défis.'],
  [32, B, 'Des étoiles plein les yeux', 'Sème la police avec 4 étoiles, avec ton partenaire.'],
  [33, B, 'Shopping thérapeutique', 'Braque 3 magasins d’affilée avec ton partenaire sans perdre ton indice de recherche.'],
  [34, B, 'Ça roule', 'Découvre 100 véhicules.'],
  [35, B, 'Pro de la gâchette', 'Abats 5 ennemis en une seule concentration de combat.'],
  [36, B, 'Arrête-moi si tu peux', 'Décolle sans autorisation de l’aéroport de Vice City.', 1],
  [37, B, 'Arrête ton char', 'C’est chaud, un rhinocéros.', 1],
  [38, B, 'Vol furtif', 'Dévalise une bijouterie sans te faire repérer.'],
  [39, A, 'Plafond de retrait', 'Dévalise 5 chambres fortes de banque et échappe-toi.'],
  [40, B, 'Coup classique de l’attaque éclair', 'Dévalise un fourgon blindé et échappe-toi.'],
  [41, B, 'L’État du Bonheur', 'Explore toute la Leonida.'],
  [42, B, 'Lutte contre les nuisibles', 'Braque une opération illégale de chacun des gangs.', 1],
  [43, B, 'Au début…', 'Prends un cocktail avec vue sur Ocean Beach.', 1],
  [44, B, 'Capital mal acquis', 'Sors d’un showroom en cassant tout, dans un style classique.', 1],
  [45, B, 'On va au bowling', 'Fais un tabac au bowling de Kolt & Associates.', 1],
  [46, B, 'Record personnel', 'Un partenariat de poids.', 1],
  [47, B, 'Les actes sont plus forts', 'Prends des décisions, pour le meilleur ou pour le pire.', 1],
  [48, B, 'Pas de bol, j’imagine', 'La deuxième fois, c’est la bonne.', 1],
  [49, B, 'La vérité est ailleurs', 'C’était quoi, ça ?', 1],
  [50, B, 'Décatombe', 'En roulant, cogne des gens pour les renverser.'],
  [51, B, 'Pas de petit profit', 'Gagne 250 000 $ en blanchissant des billets marqués.'],
  [52, B, 'Faites-vous plaisir', 'Dépense 100 000 $ dans les magasins.'],
  [53, B, 'Petits boxes', 'Achète tous les garages.'],
  [54, B, 'De service', 'Enregistre 10 véhicules sur l’application Scooter Bros.'],
];
const PLATINE = ['platine', 'platine', 'C’est le prix de Vice City !', 'Gagne tous les autres trophées. Tu seras une légende de la Leonida.'];
const dir = (root) => path.join(root, 'Trophees'), file = (root, who) => path.join(dir(root), `${String(who).replace(/[^\w-]/g, '')}.txt`);

/** Pose la DLL à côté du mod menu s'il est actif, sinon dans son propre dossier. Renvoie le dossier à donner au moteur. */
async function install(root, menuDir) {
  const to = menuDir || path.join(dir(root), 'dll'), f = path.join(to, DLL), next = await fsp.readFile(path.join(require('./modmenu').base(), 'trophees', DLL));
  await fsp.mkdir(dir(root), { recursive: true }); await fsp.mkdir(to, { recursive: true });
  const now = await fsp.readFile(f).catch(() => null);
  if (!now || !now.equals(next)) { await fsp.writeFile(`${f}.tmp`, next); await fsp.rename(`${f}.tmp`, f); }
  return to;
}
function parse(text) {
  const out = {};
  for (const l of String(text).split(/\r?\n/)) { const m = l.match(/^(\d+) (\d+) (\d+)$/); if (m && LIST.some((t) => t[0] === +m[1])) out[m[1]] = { pct: Math.min(100, +m[2]), at: +m[2] >= 100 ? (+m[3] || 1) * 1000 : 0 }; }
  return out;
}
/** L'état des 55 trophées d'un joueur. Le Platine arrive quand les 54 autres sont gagnés. */
async function read(root, who) {
  const got = parse(await fsp.readFile(file(root, who), 'utf8').catch(() => ''));
  const list = LIST.map(([id, level, name, how, hidden]) => ({ id, level, name, how, hidden: !!hidden, pct: got[id]?.pct || 0, at: got[id]?.at || 0 }));
  const won = list.filter((t) => t.at), all = won.length === list.length;
  return [{ id: PLATINE[0], level: PLATINE[1], name: PLATINE[2], how: PLATINE[3], hidden: false, pct: Math.floor((won.length / list.length) * 100), at: all ? Math.max(...won.map((t) => t.at)) : 0 }, ...list];
}
/** Lien avec la partie : true relié, false pas encore, 'echec' si la DLL a abandonné. Sans `since`, regarde la dernière partie. */
const linked = async (root, who, since = 0) => {
  const f = `${file(root, who)}.log`, s = await fsp.stat(f).catch(() => null); if (!s || s.mtimeMs < since) return since ? false : null;
  const t = await fsp.readFile(f, 'utf8').catch(() => ''); return /reliés au jeu/.test(t) ? true : /rien n’a été changé|a refusé/.test(t) ? 'echec' : since ? false : null;
};

/** Avancement écrit en clair au début de la sauvegarde (lecture seule, somme de contrôle vérifiée). */
function header(b) {
  if (b.length < 0x170 || b.toString('latin1', 0, 4) !== 'ASAV') return null;
  let x = 0x4bf672ed;
  for (let i = 0; i < 0x170; i++) { x = (x + (i >= 0x160 && i < 0x164 ? 0 : b.readInt8(i))) >>> 0; x = (x + (x << 10)) >>> 0; x = (x ^ (x >>> 6)) >>> 0; }
  x = (x + (x << 3)) >>> 0; x = (x ^ (x >>> 11)) >>> 0; x = (x + (x << 15)) >>> 0;
  const pct = b.readFloatLE(0x158);
  if (x !== b.readUInt32LE(0x160) || !(pct >= 0 && pct <= 100)) return null;
  return { pct, name: b.toString('utf16le', 0x28, 0x128).split('\0')[0].replace(/^\(Auto\)\s*/, '') };
}
async function story(saves) {
  const sub = async (d) => (await fsp.readdir(d, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name));
  let best = null;
  for (const user of await sub(saves)) for (const id of await sub(user)) for (const slot of await sub(id)) {
    if (!/^SARC/.test(path.basename(slot))) continue;
    const v = (await sub(slot)).map((d) => [Number(path.basename(d).slice(1)), d]).filter((x) => x[0] >= 0).sort((a, b) => b[0] - a[0])[0]; if (!v) continue;
    const f = path.join(v[1], '0'), s = await fsp.stat(f).catch(() => null); if (!s || (best && s.mtimeMs <= best.at)) continue;
    const h = await fsp.open(f).then(async (x) => { try { const b = Buffer.alloc(0x170); await x.read(b, 0, 0x170, 0); return header(b); } finally { await x.close(); } }).catch(() => null);
    if (h) best = { ...h, at: s.mtimeMs };
  }
  return best;
}
module.exports = { LIST, install, read, parse, file, header, story, linked, DLL };
