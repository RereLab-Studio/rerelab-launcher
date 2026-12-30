'use strict';
/** Styles RéRéLab, comme ceux du bot : le logo 3D change de tenue selon la saison, avec ses couleurs et son décor. */
const Look = (() => {
  // nom, couleur forte, couleur claire, décor, période
  const LIST = {
    classique: ['Classique', '#2563eb', '#6aa5ff', null, 'Toute l’année'],
    noel: ['Noël', '#d3263c', '#ff7a80', 'neige', '1 au 26 décembre'],
    nouvelan: ['Nouvel An', '#6a48ff', '#f2c14e', 'confettis', '27 décembre au 6 janvier'],
    valentin: ['Saint-Valentin', '#e62e68', '#ff8fb3', 'coeurs', '8 au 15 février'],
    hiver: ['Hiver', '#2f86dc', '#a4dcff', 'neige', 'Janvier à mars'],
    printemps: ['Printemps', '#d9508f', '#ffa9cd', 'petales', '20 mars au 20 juin'],
    ete: ['Été', '#f0790f', '#ffc24a', 'soleil', '21 juin au 21 septembre'],
    halloween: ['Halloween', '#ea580c', '#a855f7', 'braises', '20 octobre au 1er novembre'],
    automne: ['Automne', '#c2540a', '#f3a54a', 'feuilles', '22 septembre à fin novembre'],
  };
  const FONDS = [['vice', 'Vice', '#170a28'], ['noir', 'Noir', '#0b0b0d'], ['nuit', 'Nuit', '#0a1024'], ['bleu', 'Bleu', '#0a1f4d'], ['glace', 'Glace', '#0e2a38'], ['ciel', 'Ciel', '#0b3350'], ['rose', 'Rose', '#3a0f26'], ['rouge', 'Rouge', '#360b10'], ['orange', 'Orange', '#381c08'], ['vert', 'Vert', '#0a2a1a'], ['violet', 'Violet', '#20103f'], ['gris', 'Gris', '#212126'], ['blanc', 'Argent', '#3a3b42']];
  const VICE = ['#ff3d97', '#ff9a4d', '#8b5cff', '#35d6e8', '#ffd0a6'];
  const DECORS = { neige: ['#ffffff', '#dcecff'], confettis: ['#f2c14e', '#6a48ff', '#3fa9ff', '#ff5b8d', '#45d483'], coeurs: ['#ff4f84', '#ff9dbd'], petales: ['#ffb9d6', '#ff8dbb', '#ffe1ec'], soleil: ['#ffd98a', '#ffb347'], braises: ['#ff8a2b', '#a855f7'], feuilles: ['#d9661a', '#f0a03c', '#9c3b12'] };
  const DEF = { mode: 'saisons', id: 'classique', couleurs: 'vice', fond: 'vice', perso: '#14213d', decor: true, ouverture: true };
  let set = { ...DEF }; try { const s = JSON.parse(localStorage.getItem('style') || '{}'); for (const k in DEF) if (typeof s[k] === typeof DEF[k]) set[k] = s[k]; if (!s.couleurs && s.fond === 'noir') set.fond = 'vice'; } catch { /* réglage illisible : on garde celui de départ */ }
  function season(d = new Date()) {
    const n = (d.getMonth() + 1) * 100 + d.getDate();
    if (n >= 1227 || n <= 106) return 'nouvelan'; if (n >= 1201) return 'noel';
    if (n >= 208 && n <= 215) return 'valentin'; if (n < 320) return 'hiver';
    if (n < 621) return 'printemps'; if (n < 922) return 'ete';
    if (n >= 1020 && n <= 1101) return 'halloween'; return 'automne';
  }
  const now = () => (set.mode === 'saisons' ? season() : LIST[set.id] ? set.id : 'classique');
  const still = (id = now()) => `../assets/logos/${id}.webp`, mini = (id = now()) => `../assets/logos/${id}-mini.webp`, film = (id = now()) => `../assets/logos/${id}.webm`;
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : DEF.perso);
  /** Une couleur libre est assombrie pour que le texte blanc reste lisible. */
  function dark(c) { const v = [1, 3, 5].map((i) => parseInt(hex(c).slice(i, i + 2), 16)), l = (v[0] * .3 + v[1] * .59 + v[2] * .11) / 255, k = l > .16 ? .16 / l : 1; return `rgb(${v.map((x) => Math.round(x * k)).join(' ')})`; }
  let box, ctx, bits = [], raf = 0, last = 0;
  function apply() {
    const id = now(), vice = set.couleurs !== 'style', [, la, lb, decor] = LIST[id], a = vice ? '#ff3d97' : la, b = vice ? '#ff9a4d' : lb, r = document.documentElement, f = FONDS.find((x) => x[0] === set.fond);
    r.style.setProperty('--a1', a); r.style.setProperty('--a2', b); r.style.setProperty('--fond', set.fond === 'perso' ? dark(set.perso) : (f || FONDS[0])[2]);
    r.dataset.look = id; r.dataset.couleurs = vice ? 'vice' : 'style'; r.dataset.fond = set.fond;
    document.querySelectorAll('[data-logo]').forEach((n) => { const u = { image: mini, film }[n.dataset.logo](id); if (n.getAttribute('src') !== u) n.src = u; });
    bits = []; cancelAnimationFrame(raf); raf = 0;
    if (!box) return;
    box.hidden = !decor || !set.decor; if (box.hidden) return;
    const R = Math.random, col = vice && decor === 'confettis' ? VICE : DECORS[decor], up = decor === 'braises' || decor === 'coeurs' || decor === 'soleil';
    bits = Array.from({ length: vice ? 14 : decor === 'soleil' ? 26 : 34 }, () => ({ x: R(), y: R(), z: .35 + R() * .65, v: (up ? -1 : 1) * (.018 + R() * .03), s: R() * 6.3, w: .4 + R(), r: R() * 6.3, t: (R() - .5) * 1.6, c: col[Math.floor(R() * col.length)] })); bits.kind = decor;
    raf = requestAnimationFrame(draw);
  }
  function shape(k, s) {
    ctx.beginPath();
    if (k === 'confettis') ctx.rect(-s * .8, -s * .4, s * 1.6, s * .8);
    else if (k === 'coeurs') { ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 2, -s * .4, -s * .8, -s * 1.5, 0, -s * .5); ctx.bezierCurveTo(s * .8, -s * 1.5, s * 2, -s * .4, 0, s); }
    else if (k === 'petales' || k === 'feuilles') { ctx.moveTo(0, -s * 1.5); ctx.quadraticCurveTo(s * 1.2, 0, 0, s * 1.5); ctx.quadraticCurveTo(-s * 1.2, 0, 0, -s * 1.5); }
    else ctx.arc(0, 0, s * .55, 0, 6.3);
    ctx.fill();
  }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    // Trente images par seconde suffisent, et rien pendant une vidéo, un chargement ou le mode léger.
    if (t - last < 32) return; const dt = Math.min(.1, (t - last) / 1000); last = t;
    const b = document.body, off = document.hidden || b.dataset.effects === 'light' || b.classList.contains('charge') || b.classList.contains('lecture');
    box.style.opacity = off ? 0 : 1; if (off) return;
    const W = innerWidth, H = innerHeight; if (box.width !== W || box.height !== H) { box.width = W; box.height = H; }
    ctx.clearRect(0, 0, W, H); const k = bits.kind;
    for (const p of bits) {
      p.y += p.v * p.z * dt * 2.2; p.s += dt * p.w; p.r += p.t * dt; if (p.y > 1.04) { p.y = -.04; p.x = Math.random(); } if (p.y < -.04) { p.y = 1.04; p.x = Math.random(); }
      ctx.setTransform(1, 0, 0, 1, (p.x + Math.sin(p.s) * .012) * W, p.y * H); ctx.rotate(p.r); if (k === 'confettis') ctx.scale(1, Math.cos(p.s * 2.4));
      ctx.globalAlpha = p.z * (k === 'soleil' || k === 'braises' ? .35 + .3 * Math.sin(p.s * 2) : b.dataset.page === 'home' ? .62 : .34); ctx.fillStyle = p.c; shape(k, 3 + p.z * 4.5);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  }
  function change(k, v) { set[k] = v; localStorage.setItem('style', JSON.stringify(set)); apply(); }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { box = document.querySelector('#decor'); ctx = box.getContext('2d'); }
  apply();
  return { LIST, FONDS, get set() { return set; }, now, season, still, film, change, apply, reset() { localStorage.removeItem('style'); set = { ...DEF }; apply(); } };
})();
