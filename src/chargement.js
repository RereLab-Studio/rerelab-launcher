'use strict';
/**
 * Écran de chargement : les images de l'utilisateur en plein écran, avec un mouvement de caméra lent,
 * des conseils et la barre des shaders en bas. Un seul calque par image, pour laisser la carte graphique au jeu.
 */
const Loader = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Sans image choisie : deux vues RéRéLab, déjà dans le launcher.
  const BASE = ['../assets/chargement/lieu-duo.webp', '../assets/affiche.webp'];
  // Chaque image a son mouvement de caméra : [départ, arrivée].
  const MOVES = [['scale(1.04)', 'scale(1.13) translate(-1.6%,-1%)'], ['scale(1.14) translate(1.6%,1%)', 'scale(1.05)'], ['scale(1.12) translate(-2%,.6%)', 'scale(1.12) translate(2%,-.6%)']];
  const TIPS = [
    ['RéRé Shaders', 'La première partie les prépare, environ 20 minutes. Les suivantes démarrent bien plus vite.'],
    ['Touche F10', 'Elle ouvre les réglages pendant la partie. Pas besoin de quitter le jeu.'],
    ['Touche F9', 'Elle affiche ou cache les images par seconde.'],
    ['Mod menu', () => `Appuie sur ${key} pendant la partie, en mode histoire. Échap le ferme.`],
    ['Style', 'Change la tenue du logo, les couleurs et le décor du launcher avec le bouton Style.'],
    ['Discord', 'Le bouton de l’accueil t’emmène sur le serveur RéRéLab.'],
    ['Tes sauvegardes', 'Ta partie est copiée avant chaque lancement. Tu peux revenir en arrière dans Mon jeu.'],
    ['Joueurs', 'Chaque joueur a sa propre partie. Un nouveau joueur commence à zéro.'],
    ['PS5 Pro, Series X ou Series S', 'Ton choix sur l’accueil règle les graphiques comme sur la console.'],
    ['Commandes', 'Tu peux changer chaque bouton de ta manette et chaque touche du clavier.'],
    ['Ça rame ?', 'Choisis « Fluide » sur l’accueil. Le jeu gagne des images par seconde.'],
  ];
  const tips = () => TIPS.filter(([t]) => t !== 'Mod menu' || S.menuHere);
  const STEPS = { moteur: 'Démarrage du moteur', image: 'Ouverture du jeu', shaders: 'Chargement des shaders', pret: 'C’est prêt' };
  /** La couleur la plus vive de l'image : la barre et la lueur la reprennent. */
  function tint(im) {
    const c = el('canvas', { width: 16, height: 9 }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 16, 9);
    const d = g.getImageData(0, 0, 16, 9).data; let best = [255, 122, 176], top = -1;
    for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), v = (hi - lo) * hi; if (v > top) { top = v; best = [d[i], d[i + 1], d[i + 2]]; } }
    const k = 255 / Math.max(...best, 1); return `rgb(${best.map((x) => Math.round(x * k)).join(',')})`;
  }
  /** Une seule image et un seul calque par scène : très peu de mémoire vidéo. */
  function photo(url, i) {
    const m = MOVES[i % MOVES.length], im = el('img', { alt: '', src: url }), n = el('div', { className: 'sc' }, im);
    n.style.setProperty('--de', m[0]); n.style.setProperty('--a', m[1]); return n;
  }

  let key = 'F5', box, order = [], at = 0, turn, tipTurn, tip = 0, mode = null, shown = 0, goal = 0, raf, onSkip, own = [];
  const q = (s) => box.querySelector(s);
  function next() {
    if (!mode || !order.length) return;
    const i = at++, u = order[i % order.length], n = photo(u, i), im = n.firstChild, old = q('.sc.on');
    clearTimeout(turn); turn = setTimeout(next, 7000);
    // L'image doit être prête avant d'entrer, sinon la scène arrive vide.
    im.decode().then(() => {
      if (!mode || n.parentNode) return;
      box.style.setProperty('--t', tint(im)); q('.scenes').append(n); n.getBoundingClientRect(); n.classList.add('on');
      const dots = q('.points'); [...dots.children].forEach((d, k) => d.classList.toggle('vu', k === i % order.length));
      if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), 1200); }
    }, () => { own = own.filter((x) => x !== u); order = order.filter((x) => x !== u); if (!order.length) order = [...BASE]; next(); });
  }
  function hint() {
    const t = tips()[tip++ % tips().length], z = q('.conseil'); z.classList.remove('vu');
    setTimeout(() => { if (!mode) return; z.firstElementChild.textContent = t[0]; z.lastElementChild.textContent = typeof t[1] === 'function' ? t[1]() : t[1]; z.classList.add('vu'); }, 260);
    clearTimeout(tipTurn); tipTurn = setTimeout(hint, 8000);
  }
  function draw() {
    shown += (goal - shown) * .06; if (goal - shown < .0008) shown = goal;
    q('.barre i').style.transform = `scaleX(${shown})`; q('.barre b').style.transform = `translateX(${shown * 100}%)`; const p = Math.floor(shown * 100 + .001); if (q('.pc').dataset.p !== String(p)) { q('.pc').dataset.p = p; q('.pc').firstChild.data = p; q('.barre').setAttribute('aria-valuenow', p); }
    raf = mode ? requestAnimationFrame(draw) : 0;
  }
  async function show(m, { skip, label, stop } = {}) {
    if (mode) return; mode = m; onSkip = skip;
    if (!box) {
      box = el('div', { id: 'charge', innerHTML: '<div class="scenes"></div><div class="voile"></div><div class="points" aria-hidden="true"></div><div class="entete"><img data-logo="image" alt=""><b>RéRéLab</b><span></span><button class="passer"></button></div><div class="bas"><div class="conseil"><strong></strong><p></p></div><p class="pc">0<small>%</small></p><div class="etat"><strong role="status"></strong><span></span></div><p class="touchesjeu"></p><div class="barre" role="progressbar" aria-label="Chargement" aria-valuemin="0" aria-valuemax="100"><i></i><b></b></div></div>' });
      document.body.append(box); Look.apply(); q('.passer').onclick = () => onSkip?.();
    }
    q('.passer').textContent = label; box.className = calm ? 'calme' : ''; shown = goal = 0; q('.scenes').replaceChildren();
    box.dataset.mode = m; q('.entete span').textContent = m === 'jeu' ? 'GTA 6' : 'RéRé Shaders';
    order = own.length ? [...own] : [...BASE]; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    at = 0; tip = Math.floor(Math.random() * tips().length); q('.points').replaceChildren(...order.map(() => el('i')));
    q('.touchesjeu').replaceChildren(...[...(S.menuHere ? [[key, 'Mod menu']] : []), ['F10', 'Réglages en jeu'], ['F9', 'Images par seconde']].map(([k, t]) => el('span', {}, el('kbd', {}, k), t))); status('moteur', ''); Scene.mode('light'); document.body.classList.add('charge');
    requestAnimationFrame(() => box.classList.add('on')); next(); hint(); draw();
    addEventListener('keydown', esc, true);
  }
  const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onSkip?.(); } };
  function status(step, detail) { const s = q('.etat strong'), t = STEPS[step] || step; if (s.textContent !== t) s.textContent = t; if (q('.etat span').textContent !== detail) q('.etat span').textContent = detail; }
  function progress(v, step, detail = '') { if (!mode) return; goal = Math.max(goal, Math.min(1, v)); status(step, detail); }
  function hide(now) {
    if (!mode) return; mode = null; clearTimeout(turn); clearTimeout(tipTurn); cancelAnimationFrame(raf); removeEventListener('keydown', esc, true);
    box.classList.remove('on'); document.body.classList.remove('charge'); Scene.mode(S.effects);
    setTimeout(() => { if (!mode) q('.scenes').replaceChildren(); }, now ? 0 : 600);
  }
  return { show, progress, hide, get mode() { return mode; }, images(list) { own.forEach((u) => URL.revokeObjectURL(u)); own = list.map((b) => URL.createObjectURL(new Blob([b]))); }, get count() { return own.length; }, set key(k) { key = k; }, _scene(i) { order = [order[i % order.length]]; at = 0; next(); } };
})();
