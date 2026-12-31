'use strict';
// ---------- Mise à jour, nouveautés, statistiques et réglages à emporter ----------
let NEWS = null, MAJ = null, majAsked = 0;
const caché = (t) => (S?.streamer ? 'Caché, mode streamer' : t);
const quand = (d) => day(`${d}T12:00`);

/** Cherche une nouvelle version, sur Internet et dans les Téléchargements, au plus toutes les 10 minutes. */
async function lookUpdate(now) {
  if (!now && Date.now() - majAsked < 600000) return MAJ; majAsked = Date.now();
  MAJ = (await rere.call('lookUpdate')).value || null;
  const b = $('#majbtn'); b.hidden = !MAJ; if (MAJ) b.querySelector('span').textContent = `Mise à jour ${MAJ.version}`;
  if (page === 'nouveautes') renderNews(); return MAJ;
}
async function installUpdate() {
  if (!MAJ || !await ask(`Passer à la version ${MAJ.version} ?`, 'Le launcher se ferme et se rouvre tout seul, à jour. Tes parties et tes réglages ne bougent pas.', 'Mettre à jour')) return;
  toast('Mise à jour en cours…'); $('#majbtn').disabled = true;
  const word = $('#majbtn span'), was = word.textContent, tick = MAJ.online && setInterval(async () => { const p = (await rere.call('updateProgress')).value; if (p) word.textContent = `Téléchargement ${Math.round(p * 100)} %`; }, 400);
  const done = await call('installUpdate'); clearInterval(tick); word.textContent = was;
  if (done) { Sons.play('ok'); toast('C’est prêt, le launcher se rouvre.'); } else $('#majbtn').disabled = false;
}
async function goBack() {
  const v = NEWS.previous.version;
  if (!await ask(`Revenir à la version ${v} ?`, 'Le launcher se ferme et se rouvre avec elle. Tes parties et tes réglages ne bougent pas.', 'Revenir')) return;
  if (await call('goBack')) toast('Le launcher se rouvre.');
}
async function loadNews() { NEWS = (await rere.call('news')).value || NEWS; return NEWS; }
async function renderNews() {
  if (!NEWS) await loadNews(); if (!NEWS || page !== 'nouveautes') return;
  const card = (n, first) => el('article', { className: first ? 'neuf premier' : 'neuf' },
    el('header', {}, el('small', {}, `Version ${n.v}, ${quand(n.date)}`), el('h3', {}, n.title)),
    first && n.v === '3.6.0' ? el('img', { src: '../assets/menu/compteurs.webp', alt: 'Les compteurs des véhicules' }) : null,
    el('ul', {}, ...n.items.map(([t, d]) => el('li', {}, el('strong', {}, t), el('span', {}, d)))));
  const top = $('#nvlist').scrollTop;
  $('#nvsum').textContent = MAJ ? `La version ${MAJ.version} est prête.` : `Tu as la version ${NEWS.version}.`;
  $('#nvacts').replaceChildren(...[NEWS.previous ? link(`Revenir à la ${NEWS.previous.version}`, goBack) : null,
    MAJ ? el('button', { className: 'tag', onclick: installUpdate }, el('span', {}, 'Mettre à jour')) : link('Chercher une mise à jour', async () => { if (!await lookUpdate(true)) toast('Tu as déjà la dernière version.'); })].filter(Boolean));
  $('#nvlist').replaceChildren(...(MAJ?.news ? [card(MAJ.news, false)] : []), ...NEWS.list.map((n, i) => card(n, !i)));
  $('#nvlist').scrollTop = top; rere.call('newsSeen');
}
/** À l'ouverture : dit si l'échange a raté, montre les nouveautés une seule fois, puis cherche. */
async function startNews() {
  await loadNews(); if (!NEWS) return;
  if (NEWS.failed) toast('La mise à jour n’a pas pu se faire. Ta version d’avant est toujours là.', true);
  else if (NEWS.fresh && !directPlay.on && !E().running && page === 'home' && !document.querySelector('dialog[open]')) go('nouveautes');
  lookUpdate(true);
}
addEventListener('focus', () => S && lookUpdate());
setInterval(() => S && !document.hidden && lookUpdate(), 30 * 60000);

// ---------- Réglages dans un fichier ----------
async function exportSettings() { const f = await call('exportSettings', Look.set); if (typeof f === 'string') { Sons.play('ok'); toast(`${f} est enregistré.`); } }
async function importSettings() {
  const d = await call('pickSettings'); if (!d?.version && !d?.date) return;
  const has = [d.jeu ? `${d.jeu} options du jeu` : '', d.touches ? `${d.touches} touches` : '', d.menu ? 'ton mod menu' : ''].filter(Boolean).join(', ');
  if (!await ask('Remettre ces réglages ?', `Fichier du ${d.date ? quand(d.date) : 'jour inconnu'}${has ? ` : ${has}, et le launcher` : ' : le launcher'}. Tes réglages actuels du jeu sont gardés dans Dépannage.`, 'Remettre')) return;
  const r = await call('importSettings'); if (!r) return;
  for (const [k, v] of Object.entries(r.style || {})) if (k in Look.set) Look.change(k, v);
  Sons.play('ok'); toast(r.jeu ? 'Tous tes réglages sont remis.' : 'Réglages du launcher remis. Ceux du jeu attendent que GTA 6 soit installé.'); await load();
}

// ---------- Statistiques de chaque joueur ----------
function statCard(p) {
  const max = Math.max(...p.list.map((x) => x.ms), 1), jour = (t) => new Date(t).toLocaleDateString(I18N.locale(), { weekday: 'short' }).slice(0, 2);
  const bars = el('div', { className: 'jours', role: 'img' }, ...p.list.map((x, i) => {
    const b = el('i', { className: x.ms ? 'joue' : '', title: `${day(x.at)} : ${x.ms ? hours(x.ms) : 'pas joué'}` }, el('b'), el('small', {}, i === 13 ? 'auj.' : jour(x.at)));
    b.style.setProperty('--h', x.ms ? `${Math.max(6, x.ms / max * 100)}%` : '0%'); return b;
  }));
  bars.setAttribute('aria-label', `Temps de jeu des 14 derniers jours : ${hours(p.week + p.before)}`);
  const ring = (v, max2, t) => { const r = el('div', { className: 'anneau' }, el('strong', {}, max2 === 100 ? `${v} %` : String(v)), el('span', {}, t)); r.style.setProperty('--p', `${Math.min(100, v / max2 * 100)}%`); return r; };
  const fact = (v, t) => el('div', {}, el('strong', {}, v), el('span', {}, t));
  const diff = p.week - p.before, trend = !p.before || Math.abs(diff) < 60000 ? '' : diff > 0 ? `, ${hours(diff)} de plus que la semaine d’avant` : `, ${hours(-diff)} de moins que la semaine d’avant`;
  return el('div', { className: `group fiche${p.current ? ' actif' : ''}` },
    el('div', { className: 'ftete' }, el('h3', {}, caché(p.name)), el('span', { className: p.current ? 'badge' : 'soft' }, p.current ? 'Joueur actuel' : p.at ? `Dernière partie le ${day(p.at)}` : 'Pas encore joué')),
    el('div', { className: 'fhaut' }, el('div', { className: 'faits' }, fact(p.ms ? hours(p.ms) : '0 min', 'de jeu'), fact(String(p.n), p.n > 1 ? 'parties' : 'partie'), fact(p.longest ? hours(p.longest) : 'Aucune', 'plus longue partie'), p.run > 1 ? fact(`${p.run} jours`, 'd’affilée') : null),
      el('div', { className: 'anneaux' }, S.menuHere ? ring(p.won, p.of || 55, `trophées sur ${p.of || 55}`) : null, typeof p.story === 'number' ? ring(Math.round(p.story), 100, 'de l’histoire') : null)),
    p.days ? el('p', { className: 'fsem' }, `${p.week ? hours(p.week) : 'Rien'} ces 7 derniers jours${trend}`) : el('p', { className: 'fsem' }, 'Le détail par jour commence à ta prochaine partie.'), p.days ? bars : null,
    S.menuHere && p.near.length ? el('div', { className: 'proches' }, el('h4', {}, 'Bientôt gagnés'), ...p.near.map((t) => { const d = el('div', {}, el('img', { src: `../assets/trophees/${t.level}.webp`, alt: '' }), el('div', {}, el('strong', {}, t.name), el('span', {}, t.how)), el('em', {}, `${Math.floor(t.pct)} %`)); d.style.setProperty('--p', `${t.pct}%`); return d; })) : null);
}
async function showStats(box) { const r = (await rere.call('stats')).value; if (r?.length && page === 'account') box.replaceChildren(...[...r].sort((a, b) => b.current - a.current).map(statCard)); }
