'use strict';
// ---------- Page Manette ----------
const PAD_ART = '../assets/manettes/';
const NAMES = {
  xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', V: 'Affichage', M: 'Menu', L3: 'Stick gauche', R3: 'Stick droit', U: 'Croix haut', D: 'Croix bas', L: 'Croix gauche', R: 'Croix droite', LT: 'LT', RT: 'RT' },
  ps5: { A: 'Croix ✕', B: 'Rond ○', X: 'Carré □', Y: 'Triangle △', LB: 'L1', RB: 'R1', V: 'Pavé tactile', M: 'Options', L3: 'Stick gauche', R3: 'Stick droit', U: 'Flèche haut', D: 'Flèche bas', L: 'Flèche gauche', R: 'Flèche droite', LT: 'L2', RT: 'R2' },
};
const SONY = { A: '#7fb0ff', B: '#ff6d7a', X: '#ff8fe0', Y: '#4fe0b0' };
const BLUE = { A: '#5fe35a', B: '#ff5a4d', X: '#4f9bff', Y: '#ffc72e' };
// Numéro de chaque touche dans la manette vue par le navigateur
const WEB = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, V: 8, M: 9, L3: 10, R3: 11, U: 12, D: 13, L: 14, R: 15 };
// Logos des marques (tracés Simple Icons, CC0) et place du bouton central sur l'image : x, y, rayon.
const LOGO = { xbox: 'M4.102 21.033C6.211 22.881 8.977 24 12 24c3.026 0 5.789-1.119 7.902-2.967 1.877-1.912-4.316-8.709-7.902-11.417-3.582 2.708-9.779 9.505-7.898 11.417zm11.16-14.406c2.5 2.961 7.484 10.313 6.076 12.912C23.002 17.48 24 14.861 24 12.004c0-3.34-1.365-6.362-3.57-8.536 0 0-.027-.022-.082-.042-.063-.022-.152-.045-.281-.045-.592 0-1.985.434-4.805 3.246zM3.654 3.426c-.057.02-.082.041-.086.042C1.365 5.642 0 8.664 0 12.004c0 2.854.998 5.473 2.661 7.533-1.401-2.605 3.579-9.951 6.08-12.91-2.82-2.813-4.216-3.245-4.806-3.245-.131 0-.223.021-.281.046v-.002zM12 3.551S9.055 1.828 6.755 1.746c-.903-.033-1.454.295-1.521.339C7.379.646 9.659 0 11.984 0H12c2.334 0 4.605.646 6.766 2.085-.068-.046-.615-.372-1.52-.339C14.946 1.828 12 3.545 12 3.545v.006z', ps5: 'M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z' };
const GUIDE = { xbox: [750, 366, 47], ps5: [747, 617, 31] };
const svg = (tag, attrs, ...kids) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };
const brand = (k) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: LOGO[k] }));
const Pad = { mouse: {}, drag: null, pos: { L3: [0, 0], R3: [0, 0] }, trail: { L3: [], R3: [] }, tilt: [0, 0], aim: [0, 0], kind: null, cfg: null, sel: null, held: new Set(), loop: 0, art: null };
const padName = (p) => (p === 'none' ? 'Rien' : NAMES[Pad.kind][p]);
const padHere = () => [...navigator.getGamepads()].find((g) => g && g.connected && g.buttons.length >= 16) || null;
const isSony = (g) => /054c|dualsense|dualshock|playstation/i.test(g.id);

async function savePad(patch, text) {
  const next = { ...Pad.cfg, ...patch, map: { ...Pad.cfg.map, ...patch.map } };
  const r = await call('setPad', next); if (!r) return;
  Pad.cfg = r; if (text) { Sons.play('ok'); toast(text); } drawPad();
}
const LAYOUTS = [
  ['D’origine', () => ({ map: Object.fromEntries(Pad.parts.map((p) => [p, p])), swap: false })],
  ['Gaucher', () => ({ map: { ...Object.fromEntries(Pad.parts.map((p) => [p, p])), LB: 'RB', RB: 'LB', LT: 'RT', RT: 'LT', L3: 'R3', R3: 'L3' }, swap: true })],
  ['A et B inversés', () => ({ map: { ...Object.fromEntries(Pad.parts.map((p) => [p, p])), A: 'B', B: 'A' }, swap: false })],
  ['Gâchettes sur les boutons du haut', () => ({ map: { ...Object.fromEntries(Pad.parts.map((p) => [p, p])), LB: 'LT', LT: 'LB', RB: 'RT', RT: 'RB' }, swap: false })],
];
const sameLayout = (l) => { const n = l(); return n.swap === Pad.cfg.swap && Pad.parts.every((p) => n.map[p] === Pad.cfg.map[p]); };

async function renderPad() {
  const r = await call('pad'); if (!r || page !== 'pad') return;
  Pad.art ||= await (async () => { const x = {}; for (const k of ['xbox', 'ps5']) x[k] = window.PADS[k]; return x; })();
  Object.assign(Pad, { cfg: r.config, parts: r.parts, ready: r.ready });
  const g = padHere(); Pad.kind ||= localStorage.getItem('manette') || (g && isSony(g) ? 'ps5' : 'xbox');
  $('#padnote').textContent = r.running ? 'Le jeu tourne : tes changements seront pris au prochain lancement.' : r.ready ? 'Pris en compte au prochain lancement du jeu.' : 'Tes réglages marcheront dès que RéRé Engine sera à jour. Laisse le launcher ouvert quelques secondes.';
  $$('#padkind button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === Pad.kind));
  $$('#padkind button').forEach((b) => { if (LOGO[b.dataset.kind] && !b.querySelector('svg')) b.prepend(brand(b.dataset.kind)); });
  const desk = Pad.kind === 'clavier'; $('#pad').classList.toggle('bureau', desk); $('#deskview').hidden = !desk; $('#padview').hidden = desk;
  $('#padstate').textContent = ''; $('#padstate').classList.remove('on');
  if (desk) return renderDesk(r);
  await actions();
  buildPad(); drawPad();
  if (!Pad.loop) Pad.loop = requestAnimationFrame(livePad);
}
function buildPad() {
  const k = Pad.kind, a = Pad.art[k], box = $('#padview'), pc = (v, t) => `${(v / t) * 100}%`;
  const img = (src, cls) => el('img', { src: `${PAD_ART}${k}-${src}.webp`, alt: '', className: cls, draggable: false });
  const sticks = ['L3', 'R3'].map((s) => { const i = img('sticks', 'stick'), [x, y, w, h] = a.parts[s].box; i.dataset.stick = s; i.style.clipPath = `ellipse(${pc(w * .56, a.w)} ${pc(h * .58, a.h)} at ${pc(x + w / 2, a.w)} ${pc(y + h / 2, a.h)})`; return i; });
  const spots = Pad.parts.map((p) => {
    const [x, y, w, h] = a.parts[p].box, b = el('button', { className: `spot${p === 'LT' || p === 'RT' ? ' gach' : ''}`, title: NAMES[k][p], onclick: () => { Pad.sel = p; Sons.play('clic'); drawPad(); } }, ...(p === 'L3' || p === 'R3' ? [] : [el('u'), el('s')]), el('i'), el('em'));
    b.dataset.part = p; b.setAttribute('aria-label', NAMES[k][p]);
    Object.assign(b.style, { left: pc(x, a.w), top: pc(y, a.h), width: pc(w, a.w), height: pc(h, a.h) }); b.style.setProperty('--m', `url(${PAD_ART}${k}-${p}.webp)`); b.style.setProperty('--c', (k === 'xbox' && BLUE[p]) || (k === 'ps5' && SONY[p]) || '#ff5fb4');
    const cap = b.querySelector('s'); if (cap) Object.assign(cap.style, { backgroundImage: `url(${PAD_ART}${k}-base.webp)`, backgroundSize: `${pc(a.w, w)} ${pc(a.h, h)}`, backgroundPosition: `${pc(x, a.w - w)} ${pc(y, a.h - h)}` });
    grab(b, p); return b;
  });
  box.style.aspectRatio = `${a.w}/${a.h}`; 
  const [gx, gy, gr] = GUIDE[k], home = el('div', { className: 'guide' }, brand(k));
  Object.assign(home.style, { left: pc(gx - gr, a.w), top: pc(gy - gr, a.h), width: pc(gr * 2, a.w) });
  sticks.forEach((i) => { const [x, y, w, h] = a.parts[i.dataset.stick].box; i.style.transformOrigin = `${pc(x + w / 2, a.w)} ${pc(y + h / 2, a.h)}`; });
  box.dataset.kind = k; box.replaceChildren(img('base', 'base'), home, ...sticks, ...spots, gauges()); Pad.drawn = '';
}
/** Petit tableau de bord sous la manette : gâchettes, sticks et dernier bouton. */
function gauges() {
  const dial = (s) => { const c = el('canvas', { width: 128, height: 128 }); c.dataset.dial = s; return c; };
  const bar = (p) => { const b = el('div', { className: 'jauge' }, el('span', {}, NAMES[Pad.kind][p]), el('i')); b.dataset.bar = p; return b; };
  const n = el('div', { className: 'padlive' }, bar('LT'), dial('L3'), el('strong', { id: 'padlast' }), dial('R3'), bar('RT')); n.setAttribute('aria-hidden', 'true'); return n;
}
/** À la souris : un bouton s'enfonce, une gâchette se tire vers le bas, un stick se déplace. */
function grab(b, p) {
  const stick = p === 'L3' || p === 'R3', trig = p === 'LT' || p === 'RT';
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return; b.setPointerCapture(e.pointerId); const box = $('#padview').getBoundingClientRect();
    Pad.drag = { p, x: e.clientX, y: e.clientY, r: box.width * .045, h: box.height * .12 }; Pad.mouse[p] = stick ? [0, 0] : trig ? .45 : 1;
  });
  b.addEventListener('pointermove', (e) => {
    const d = Pad.drag; if (!d || d.p !== p) return;
    if (stick) { let x = (e.clientX - d.x) / d.r, y = (e.clientY - d.y) / d.r; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } Pad.mouse[p] = [x, y]; }
    else if (trig) Pad.mouse[p] = Math.min(1, Math.max(.05, .45 + (e.clientY - d.y) / d.h));
  });
  const end = () => { if (Pad.drag?.p === p) Pad.drag = null; delete Pad.mouse[p]; };
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
}
const knob = (k, title, max, unit, text) => {
  const o = el('output'), r = el('input', { type: 'range', min: 0, max, value: Pad.cfg[k], onchange: () => savePad({ [k]: Number(r.value) }) });
  const f = () => { r.style.setProperty('--v', `${(r.value / max) * 100}%`); o.textContent = `${r.value * unit} %`; }; r.oninput = f; f(); r.setAttribute('aria-label', title);
  return row(title, text, el('div', { className: 'slide' }, r, o));
};
const flip = (k, title, text) => { const b = el('button', { className: 'switch', role: 'switch', onclick: () => savePad({ [k]: !Pad.cfg[k] }) }); b.setAttribute('aria-checked', Pad.cfg[k]); b.setAttribute('aria-label', title); return row(title, text, b); };
function drawPad() {
  const p = Pad.sel, c = Pad.cfg;
  $$('#padview .spot').forEach((s) => { s.setAttribute('aria-pressed', s.dataset.part === p); s.classList.toggle('change', c.map[s.dataset.part] !== s.dataset.part); });
  $('#padpick').replaceChildren(...(p ? [
    el('h3', {}, padName(p)), el('p', {}, 'Choisis ce que ce bouton fait dans le jeu :'),
    el('div', { className: 'touches', role: 'group' }, ...[...Pad.parts, 'none'].map((t) => { const b = el('button', { onclick: () => savePad({ map: { [p]: t } }) }, el('b', {}, padName(t)), el('small', {}, does(t))); b.setAttribute('aria-pressed', c.map[p] === t); return b; })),
    ...(Pad.parts.some((x) => Object.values(c.map).every((v) => v !== x)) ? [el('p', { className: 'alerte' }, `Plus aucun bouton ne fait : ${Pad.parts.filter((x) => Object.values(c.map).every((v) => v !== x)).map(padName).join(', ')}.`)] : []),
  ] : [el('h3', {}, 'Choisis un bouton'), el('p', {}, 'Clique dessus sur la manette, ou appuie sur le tien.')]));
  $('#padlayouts').replaceChildren(...LAYOUTS.map(([n, l]) => { const b = el('button', { onclick: () => savePad(l(), `Manette : ${n}.`) }, n); b.setAttribute('aria-pressed', sameLayout(l)); return b; }));
  $('#padopts').replaceChildren(
    el('div', { className: 'group' }, el('h3', {}, 'Sticks'), flip('swap', 'Échanger les deux sticks', 'Le gauche dirige la caméra, le droit fait avancer.'), flip('invertR', 'Inverser le haut et le bas du stick droit', ''), flip('invertL', 'Inverser le haut et le bas du stick gauche', ''),
      knob('deadL', 'Zone morte du stick gauche', 20, 2, 'Monte-la si ton personnage bouge tout seul.'), knob('deadR', 'Zone morte du stick droit', 20, 2, 'Monte-la si la caméra bouge toute seule.')),
    el('div', { className: 'group' }, el('h3', {}, 'Gâchettes et vibrations'), knob('trigger', 'Déclenchement des gâchettes', 9, 10, 'Compte seulement si une gâchette remplace un bouton.'), row('Vibrations', 'Fait vibrer ta manette une demi-seconde.', link('Tester', shake)), row('Vitesse et courbe des sticks', 'Dans Options du jeu, page Manette.', link('Ouvrir', () => openOptions('Manette')))));
}
async function openOptions(name) { const v = await call('viSettings'); if (!v) return; viPage = Math.max(0, v.pages.findIndex((x) => x.l === name)); viChanged = false; $('#visearch').value = ''; go('vi'); }
async function shake() {
  const g = padHere(); if (!g) return toast('Branche ta manette, puis appuie sur un bouton.', true);
  try { await g.vibrationActuator.playEffect('dual-rumble', { duration: 500, strongMagnitude: 1, weakMagnitude: .7 }); } catch { toast('Cette manette ne vibre pas ici.', true); }
}
/** Montre en direct ce que fait la vraie manette. */
function livePad() {
  if (page !== 'pad' || Pad.kind === 'clavier') { Pad.loop = 0; return; }
  Pad.loop = requestAnimationFrame(livePad);
  const g = padHere(), st = $('#padstate'), msg = g ? `Connectée : ${isSony(g) ? 'manette PlayStation' : 'manette Xbox'}` : 'Aucune manette détectée. Branche-la, puis appuie sur un bouton.';
  if (st.textContent !== msg) { st.textContent = msg; st.classList.toggle('on', !!g); if (g && Pad.seen !== g.id) { Pad.seen = g.id; const k = isSony(g) ? 'ps5' : 'xbox'; if (k !== Pad.kind) { Pad.kind = k; $$('#padkind button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === k)); buildPad(); drawPad(); } } }
  const view = $('#padview'), last = $('#padlast'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!!g !== Pad.live) { Pad.live = !!g; view.classList.toggle('branchee', !!g); if (g) Sons.play('ok'); }
  if (!view.classList.contains('branchee') && g) view.classList.add('branchee');
  view.classList.toggle('accueil', !!g?.buttons[16]?.pressed);
  // Rien ne bouge : on ne redessine pas.
  const goal = {}; for (const [s, o] of [['L3', 0], ['R3', 2]]) { const m = Pad.mouse[s]; let x = g?.axes[o] || 0, y = g?.axes[o + 1] || 0; if (Math.hypot(x, y) < .05) x = y = 0; goal[s] = m || [x, y]; }
  const val = Object.fromEntries(Pad.parts.map((p) => [p, Math.max(g?.buttons[WEB[p]]?.value || 0, typeof Pad.mouse[p] === 'number' ? Pad.mouse[p] : 0)]));
  let moving = false;
  for (const s of ['L3', 'R3']) {
    const q = Pad.pos[s], f = still ? 1 : g && !Pad.mouse[s] ? .6 : .32;
    for (const i of [0, 1]) { const d = goal[s][i] - q[i]; if (Math.abs(d) > .002) { q[i] += d * f; moving = true; } else q[i] = goal[s][i]; }
    const t = Pad.trail[s]; if (moving || t.length) { t.push([...q]); if (t.length > 16 || !moving) t.shift(); if (!moving) t.shift(); }
  }
  for (const i of [0, 1]) { const d = (still ? 0 : Pad.aim[i]) - Pad.tilt[i]; if (Math.abs(d) > .02) { Pad.tilt[i] += d * .12; moving = true; } }
  const sum = Object.values(val).map((v) => v.toFixed(2)).join();
  if (!moving && sum === Pad.drawn && !Pad.trail.L3.length && !Pad.trail.R3.length) return;
  Pad.drawn = sum;
  view.style.transform = `perspective(1400px) rotateX(${Pad.tilt[1].toFixed(2)}deg) rotateY(${Pad.tilt[0].toFixed(2)}deg)`;
  for (const s of view.querySelectorAll('.spot')) {
    const p = s.dataset.part, v = val[p], on = v > .08, real = g?.buttons[WEB[p]]?.value || 0;
    if (on && !s.classList.contains('press')) { last.textContent = NAMES[Pad.kind][p]; last.style.setProperty('--c', s.style.getPropertyValue('--c')); }
    s.classList.toggle('press', on); s.style.setProperty('--p', v.toFixed(2));
    if (real > .5 && !Pad.held.has(p)) { Pad.held.add(p); if (Pad.sel !== p && !document.querySelector('dialog[open]')) { Pad.sel = p; drawPad(); } } else if (real <= .08) Pad.held.delete(p);
  }
  for (const i of view.querySelectorAll('.stick')) { const s = i.dataset.stick, [x, y] = Pad.pos[s], d = val[s] > .5 ? .955 : 1; i.style.transform = `perspective(900px) translate(${(x * 2.5).toFixed(2)}%,${(y * 3.1).toFixed(2)}%) rotateY(${(x * 20).toFixed(1)}deg) rotateX(${(-y * 20).toFixed(1)}deg) scale(${d})`; }
  for (const s of ['L3', 'R3']) { const b = view.querySelector(`.spot[data-part=${s}]`), [x, y] = Pad.pos[s]; b.style.translate = `${(x * 18).toFixed(1)}% ${(y * 17).toFixed(1)}%`; b.classList.toggle('bouge', Math.hypot(x, y) > .08); dial(view.querySelector(`[data-dial=${s}]`), Pad.pos[s], Pad.trail[s]); }
  for (const j of view.querySelectorAll('.jauge')) { const v = val[j.dataset.bar]; j.style.setProperty('--p', v.toFixed(2)); j.classList.toggle('plein', v > .95); }
}
function dial(c, [x, y], trail) {
  const k = c.getContext('2d'), R = 50, o = 64; k.clearRect(0, 0, 128, 128); k.lineWidth = 2;
  k.strokeStyle = 'rgba(255,255,255,.22)'; k.beginPath(); k.arc(o, o, R, 0, 7); k.moveTo(o - 5, o); k.lineTo(o + 5, o); k.moveTo(o, o - 5); k.lineTo(o, o + 5); k.stroke();
  const n = Math.min(1, Math.hypot(x, y)); if (n > .05) { const a = Math.atan2(y, x); k.strokeStyle = '#ff5fb4'; k.lineWidth = 5; k.beginPath(); k.arc(o, o, R, a - n * .7, a + n * .7); k.stroke(); }
  trail.forEach(([p, q], i) => { k.fillStyle = `rgba(166,77,255,${(i / trail.length) * .5})`; k.beginPath(); k.arc(o + p * R * .8, o + q * R * .8, 4 + i * .4, 0, 7); k.fill(); });
  k.fillStyle = '#fff'; k.beginPath(); k.arc(o + x * R * .8, o + y * R * .8, 10, 0, 7); k.fill();
}
addEventListener('pointermove', (e) => { if (page !== 'pad' || Pad.kind === 'clavier') return; const b = $('.padstage').getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; Pad.aim = x < 0 || x > 1 || y < 0 || y > 1 || Pad.drag ? [0, 0] : [(x - .5) * 9, (.5 - y) * 7]; }, { passive: true });

// ---------- Clavier et souris ----------
// Ce que chaque bouton fait dans le jeu : les mêmes textes que dans Options du jeu.
const TO_GAME = { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', V: 'View', M: 'Menu', L3: 'LS', R3: 'RS', U: 'DpadUp', D: 'DpadDown', L: 'DpadLeft', R: 'DpadRight' };
let ACTS = null;
async function actions(o) {
  if (ACTS && !o) return ACTS;
  o ||= E().installed ? (await rere.call('viSettings')).value : null; if (!o) return ACTS || [];
  return (ACTS = o.pages.find((p) => p.l === 'Clavier et souris').g.flatMap((g) => g.o.filter((x) => Array.isArray(x.d)).map((x) => ({ id: x.b, name: x.l, help: x.h, group: g.l, d: x.d }))));
}
const does = (p) => (p === 'none' ? 'Ne fait plus rien' : ACTS?.find((a) => a.id === TO_GAME[p])?.name.replace(/^Croix directionnelle \S+( \/ )?/, '') || '');
const HUE = { 'Déplacements': '#4f9bff', 'Combat et actions': '#ff4fa8', 'Véhicules et avions': '#ff9d4d', 'Raccourcis PC': '#4be08a', 'Téléphone et menus': '#b57bff', 'Mini-jeux': '#5fe0e0' };
// Clavier français : [nom pour le jeu, texte, largeur]. Sans nom, la touche ne peut pas servir.
const K = (list) => list.split(' ').map((k) => [k, k, 1]);
const DECK = [
  [['Esc', 'Échap', 1], [null, '', .5], ...K('F1 F2 F3 F4'), [null, '', .5], ...K('F5 F6 F7 F8'), [null, '', .5], ...K('F9 F10 F11 F12'), [null, '', .25], ['0x2D', 'Inser', 1], ['0x24', 'Début', 1], ['0x21', 'Pg ↑', 1]],
  [['0xDE', '²', 1], ['1', '1 &', 1], ['2', '2 é', 1], ['3', '3 "', 1], ['4', "4 '", 1], ['5', '5 (', 1], ['6', '6 -', 1], ['7', '7 è', 1], ['8', '8 _', 1], ['9', '9 ç', 1], ['0', '0 à', 1], ['0xDB', ')', 1], ['0xBB', '=', 1], ['Backspace', 'Retour', 1.5], [null, '', .25], ['0x2E', 'Suppr', 1], ['0x23', 'Fin', 1], ['0x22', 'Pg ↓', 1]],
  [['Tab', 'Tab', 1.5], ...K('A Z E R T Y U I O P'), ['0xDD', '^', 1], ['0xBA', '$', 1], [null, '', 4.25]],
  [['CapsLock', 'Verr. Maj', 1.5], ...K('Q S D F G H J K L M'), ['0xC0', 'ù', 1], ['0xDC', '*', 1], ['Enter', 'Entrée', 1], [null, '', 3.25]],
  [['Shift', 'Maj', 1.25], ['0xE2', '<', 1], ...K('W X C V B N'), ['0xBC', ',', 1], ['0xBE', ';', 1], ['0xBF', ':', 1], ['0xDF', '!', 1], ['Shift', 'Maj', 2.25], [null, '', 1.25], ['Up', '↑', 1], [null, '', 1]],
  [['Ctrl', 'Ctrl', 1.5], [null, 'Win', 1, 1], ['Alt', 'Alt', 1.25], ['Space', 'Espace', 6.25], ['Alt', 'Alt Gr', 1.25], [null, 'Fn', 1, 1], ['Ctrl', 'Ctrl', 2.25], [null, '', .25], ['Left', '←', 1], ['Down', '↓', 1], ['Right', '→', 1]],
];
const MOUSE = { Mouse1: 'Clic gauche', Mouse2: 'Clic droit', Mouse3: 'Clic molette', Mouse4: 'Côté arrière', Mouse5: 'Côté avant', WheelUp: 'Molette haut', WheelDown: 'Molette bas' };
const sameKey = (a, b) => a.toLowerCase() === b.toLowerCase();
async function renderDesk() {
  if (!E().installed) return;
  const o = await call('viSettings'); if (!o || page !== 'pad' || Pad.kind !== 'clavier') return;
  await actions(o); const bound = o.keys, used = (k) => ACTS.filter((a) => bound[a.id].some((x) => sameKey(x, k)));
  const paint = (b, k) => { const u = used(k); b.dataset.key = k; b.onclick = () => { Pad.key = k; Sons.play('clic'); renderDesk(); }; b.setAttribute('aria-pressed', Pad.key === k); b.style.setProperty('--c', u.length ? HUE[u[0].group] || '#fff' : 'rgba(255,255,255,.25)'); b.classList.toggle('lie', u.length > 0); b.title = u.map((a) => a.name).join('\n'); return b; };
  const kb = window.PADS.clavier, pc = (v, t) => `${(v / t) * 100}%`, board = el('div', { className: 'clavier', role: 'group' }, el('img', { src: `${PAD_ART}clavier.webp`, alt: '', draggable: false }));
  board.setAttribute('aria-label', 'Clavier');
  DECK.flat().forEach(([k, t, , dead], i) => {
    if (!k || dead || !kb.keys[i]) return;
    const [x, y, w, h] = kb.keys[i], b = paint(el('button', { className: 'cap' }), k);
    b.setAttribute('aria-label', t.trim() || 'Espace'); Object.assign(b.style, { left: pc(x, kb.w), top: pc(y, kb.h), width: pc(w, kb.w), height: pc(h, kb.h) }); board.append(b);
  });
  const a = window.PADS.souris, art = el('div', { className: 'souris' }, el('img', { src: `${PAD_ART}souris.webp`, alt: '', draggable: false }));
  for (const [k, { box: [x, y, w, h] }] of Object.entries(a.parts)) { const b = paint(el('button', { className: 'spot' }, el('i')), k); b.setAttribute('aria-label', MOUSE[k]); Object.assign(b.style, { left: pc(x, a.w), top: pc(y, a.h), width: pc(w, a.w), height: pc(h, a.h) }); b.style.setProperty('--m', `url(${PAD_ART}souris-${k}.webp)`); art.append(b); }
  art.style.aspectRatio = `${a.w}/${a.h}`;
  const wheel = el('div', { className: 'molette' }, ...['WheelUp', 'WheelDown', 'Mouse4', 'Mouse5'].map((k) => paint(el('button', { className: 'touche' }, el('span', {}, MOUSE[k])), k)));
  const legend = el('div', { className: 'legende' }, ...Object.entries(HUE).map(([t, c]) => { const s = el('span', {}, t); s.style.setProperty('--c', c); return s; }));
  $('#deskview').replaceChildren(board, el('div', { className: 'bas' }, art, el('div', {}, wheel, legend)));
  // Panneau de la touche choisie
  const k = Pad.key, list = k ? used(k) : [], label = (x) => MOUSE[x] || DECK.flat().find((d) => d[0] === x)?.[1] || keyLabel(x);
  const put = async (act, keys, text) => { if (await call('setKey', act.id, keys)) { Sons.play('ok'); if (text) toast(text); } renderDesk(); };
  const pick = el('select', { onchange: () => { const act = ACTS.find((x) => x.id === pick.value); if (act) put(act, [...bound[act.id].slice(act.id === 'AircraftFire' ? 1 : bound[act.id].length > 3 ? 1 : 0), k], `${act.name} : ${label(k)}.`); } }, el('option', { value: '' }, 'Ajouter une action…'),
    ...Object.keys(HUE).map((g) => el('optgroup', { label: g }, ...ACTS.filter((x) => x.group === g && !list.includes(x)).map((x) => el('option', { value: x.id }, x.name)))));
  pick.setAttribute('aria-label', 'Ajouter une action à cette touche');
  $('#padpick').replaceChildren(...(k ? [el('h3', {}, label(k)), el('p', {}, list.length ? 'Cette touche sert à :' : 'Cette touche ne sert à rien pour l’instant.'),
    el('ul', { className: 'sert' }, ...list.map((x) => { const li = el('li', {}, el('span', {}, x.name), link('Retirer', () => put(x, bound[x.id].filter((y) => !sameKey(y, k))))); li.style.setProperty('--c', HUE[x.group]); return li; })), pick]
    : [el('h3', {}, 'Choisis une touche'), el('p', {}, 'Clique dessus, ou appuie dessus sur ton clavier.')]));
  $('#padlayouts').replaceChildren();
  const lost = ACTS.filter((x) => x.d.length && !bound[x.id].length);
  $('#padopts').replaceChildren(...[lost.length ? el('div', { className: 'group' }, el('h3', {}, 'Actions sans touche'), ...lost.map((x) => row(x.name, null, link(`Remettre ${x.d.map(label).join(', ')}`, () => put(x, x.d))))) : null,
    ...Object.keys(HUE).map((g) => el('div', { className: 'group' }, el('h3', {}, g), ...ACTS.filter((x) => x.group === g).map((x) => row(x.name, null, el('div', { className: 'keys' }, ...bound[x.id].map((y) => el('button', { className: 'key', onclick: () => { Pad.key = y; renderDesk(); $('.padside').scrollTop = 0; } }, label(y))), bound[x.id].length ? null : el('span', {}, 'Aucune')))))),
    el('div', { className: 'group' }, el('h3', {}, 'Souris et départ'), row('Sensibilité et visée', 'Dans Options du jeu, page Clavier et souris.', link('Ouvrir', () => openOptions('Clavier et souris'))), row('Remettre toutes les touches', 'Tes touches et ta sensibilité reviennent à celles du départ.', link('Remettre', async () => { if (await ask('Remettre toutes les touches ?', 'Tes touches et ta sensibilité reviennent à celles du départ.', 'Remettre')) { await call('resetKeys'); renderDesk(); } })))].filter(Boolean));
}
const onDesk = (e) => page === 'pad' && Pad.kind === 'clavier' && E()?.installed && !document.querySelector('dialog[open]') && !/^(SELECT|INPUT)$/.test(e.target?.tagName || '');
const glow = (k, on) => $$('#deskview [data-key]').forEach((b) => sameKey(b.dataset.key, k) && b.classList.toggle('press', on));
addEventListener('keydown', (e) => { if (!onDesk(e) || e.repeat) return; const k = e.key === 'Escape' ? 'Esc' : keyName(e); if (!k) return; e.preventDefault(); glow(k, true); if (Pad.key !== k) { Pad.key = k; renderDesk().then(() => glow(k, Pad.down?.has(k))); } (Pad.down ||= new Set()).add(k); });
addEventListener('keyup', (e) => { const k = e.key === 'Escape' ? 'Esc' : keyName(e); Pad.down?.delete(k); if (k) glow(k, false); });
addEventListener('mousedown', (e) => { if (!onDesk(e) || !e.button) return; e.preventDefault(); Pad.key = ['', 'Mouse3', 'Mouse2', 'Mouse4', 'Mouse5'][e.button]; renderDesk(); });
addEventListener('blur', () => { Pad.down?.clear(); $$('#deskview .press').forEach((b) => b.classList.remove('press')); });

// ---------- Page Profil ----------
const hours = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const face = (a, cls) => (S?.streamer ? el('span', { className: `tete ${cls}` }, 'R') : a.discord?.avatar ? el('img', { className: `tete ${cls}`, src: a.discord.avatar, alt: '' }) : el('span', { className: `tete ${cls}` }, [...(a.discord?.name || a.name || '?')][0].toUpperCase()));
const whoAmI = (a) => (S?.streamer ? 'Joueur' : a.discord?.name || a.name || '');
function showAccount() {
  const a = S.account, b = $('#compte');
  b.replaceChildren(face(a, 'mini'), el('span', {}, whoAmI(a) || 'Profil')); b.setAttribute('aria-label', whoAmI(a) ? `Profil de ${whoAmI(a)}` : 'Profil');
}
async function renderAccount() {
  const a = await call('account'); if (!a || page !== 'account') return;
  S.account = { name: a.name, discord: a.discord }; showAccount();
  const total = a.players.reduce((n, p) => n + p.ms, 0), last = Math.max(0, ...a.players.map((p) => p.at)), d = a.discord;
  const reload = async (t) => { if (t) { Sons.play('ok'); toast(t); } renderAccount(); };
  const rename = async () => { const n = await askName('Ton pseudo', 'Il s’affiche dans le launcher.', 'Enregistrer', a.name || d?.name || ''); if (n && await call('setName', n)) reload('Pseudo enregistré.'); };
  const card = $('#acard'); card.style.setProperty('--acc', d?.color || '#ff3d97');
  card.replaceChildren(face(a, 'grand'), el('div', { className: 'qui' }, el('h2', {}, whoAmI(a) || 'Ton profil'), el('p', {}, d ? S.streamer ? 'Connecté avec Discord' : `Connecté avec Discord, @${d.user}` : 'Pas encore connecté à Discord')),
    el('div', { className: 'acts' }, d ? link('Se déconnecter', async () => { if (await call('discordLogout')) reload('Déconnecté de Discord.'); }) : link(a.name ? 'Changer de pseudo' : 'Choisir un pseudo', rename)));
  const stat = (v, t) => el('div', {}, el('strong', {}, v), el('span', {}, t));
  $('#astats').hidden = a.players.length < 2;
  $('#astats').replaceChildren(stat(hours(total), 'de jeu depuis le launcher'), stat(String(a.players.length), a.players.length > 1 ? 'joueurs sur ce PC' : 'joueur sur ce PC'), stat(last ? day(last) : 'Jamais', 'dernière partie'));
  const T = (await rere.call('trophies')).value;
  if (T && page === 'account') { const b = el('button', { className: 'versTrophees', onclick: () => { Sons.play('clic'); go('trophees'); } }, el('img', { src: '../assets/trophees/or.webp', alt: '' }), el('div', {}, el('strong', {}, ((l) => `${l.filter((t) => t.at).length} sur ${l.length}`)(S.menuHere ? T.game : T.list)), el('span', {}, 'trophées gagnés'))); $('#astats').append(b); celebrate(T); }
  const parts = [];
  if (!d) {
    const wait = el('p', { className: 'soft', hidden: true }, 'La page Discord est ouverte dans ton navigateur. '), cancel = link('Annuler', () => call('discordCancel')); wait.append(cancel);
    const b = el('button', { className: 'discord', onclick: async () => { if (!a.clientId) { const f = $('#discordid'); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.focus({ preventScroll: true }); return toast('Il manque encore le numéro de ton application Discord : suis les 3 étapes.', true); } b.disabled = true; wait.hidden = false; const ok = await call('discordLogin'); if (page === 'account') { if (ok) reload('Connecté avec Discord.'); else { b.disabled = false; wait.hidden = true; } } } }, 'Se connecter avec Discord');
    parts.push(el('div', { className: 'group' }, el('h3', {}, 'Discord'), el('p', { className: 'soft' }, 'Ton nom et ta photo Discord s’affichent dans RéRéLab, et GTA 6 s’affiche sur ton profil Discord quand tu joues. Le launcher ne voit jamais ton mot de passe.'), a.clientId ? null : el('p', { className: 'alerte' }, 'Pas encore possible : Discord demande un numéro d’application, à créer une seule fois. Les 3 étapes sont juste en dessous.'), b, wait));
  }
  if (a.ownId && !d) {
    const i = el('input', { value: a.clientId, placeholder: '17 à 20 chiffres', id: 'discordid', spellcheck: false, onchange: async () => { if (await call('setDiscordId', i.value)) reload(i.value.trim() ? 'Identifiant enregistré.' : 'Identifiant retiré.'); } }); i.setAttribute('aria-label', 'Application ID');
    parts.push(el('div', { className: 'group' }, el('h3', {}, a.clientId ? 'Application Discord' : '3 étapes, à faire une seule fois'), el('ol', { className: 'etapes' },
      el('li', {}, el('span', {}, 'Ouvre le site Discord pour développeurs et crée une application nommée RéRéLab Launcher, avec ton logo en icône. '), link('Ouvrir le site', () => call('open', 'discordDev'))),
      el('li', {}, el('span', {}, 'Dans OAuth2, active « Public Client » et ajoute cette adresse dans Redirects : '), el('code', {}, a.redirect), link('Copier', async () => { if (await call('copyRedirect')) toast('Adresse copiée.'); })),
      el('li', {}, el('span', {}, 'Colle ici « Application ID » : '), i))));
  }
  if (a.players.length) {
    const box = el('div', { className: 'fiches' }); showStats(box);
    parts.unshift(el('div', { className: 'sousfiches' }, el('h3', {}, a.players.length > 1 ? 'Statistiques des joueurs' : 'Statistiques'), link('Changer de joueur', () => { game = 'vi'; go('home'); go('profile'); })), box);
  }
  $('#alist').replaceChildren(...parts);
}

// ---------- Page Mod menu ----------
const SHOTS = [['petit', 'Petit', 'Rangé sur le côté : tu vois tout le jeu. Il s’ouvre avec R1 + flèche gauche à la manette.'], ['compteurs', 'Compteurs', 'Un compteur pour chaque véhicule, en bas à droite dès que tu montes dedans.'], ['reglages', 'Réglages', 'Petit ou grand, à gauche ou à droite, de 70 à 150 %.'], ['accueil', 'Accueil', 'Tes favoris, ta santé, ton argent et la police d’un coup d’œil.'], ['modes', 'Modes', '6 modes tout prêts, et les tiens en un clic.'], ['joueur', 'Joueur', 'Noclip, invincible, super saut, jamais recherché, argent.'], ['tenues', 'Tenues', '257 tenues pour Lucia et Jason.'],
  ['garage', 'Garage', '329 véhicules : regarde-les tourner devant toi, prends-les en photo et garde les tiens.'], ['atelier', 'Atelier', '8 styles tout prêts, peinture, néons, plaque et pièces.'], ['armes', 'Armes', '106 armes et des modes de tir.'], ['lieux', 'Carte', '152 lieux, ton repère et tes endroits.'], ['monde', 'Monde', 'Heure, météo, circulation et ralenti.'], ['fluidite', 'Fluidité', 'Tes images par seconde, et la foule qui s’allège toute seule.']];
// Numéro enregistré, nom court, nom complet. Les numéros sont ceux du menu, en jeu.
const PADS = { 4: [0, 'R1 + flèche gauche', 'R1 + flèche gauche (RB + gauche)'], 0: [1, 'L2 + R2', 'L2 + R2 (LT + RT)'], 1: [2, 'les deux sticks enfoncés', 'Les deux sticks enfoncés'], 2: [3, 'Create + R1', 'Create + R1 (View + RB)'], 3: [4, '', 'Aucun'] }, PAD_ORDER = [4, 0, 1, 2, 3];
let mmShot = 0, mmKey = false;
function showShot(i) {
  mmShot = i; const [f, , t] = SHOTS[i], im = $('#mmimg');
  im.src = `../assets/menu/${f}.webp`; im.classList.remove('entre'); void im.offsetWidth; im.classList.add('entre'); $('#mmcap').textContent = t;
  $$('#mmtabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
async function renderMenu() {
  const m = await call('modMenu'); if (!m || page !== 'menu') return;
  if (!$('#mmtabs').children.length) { $('#mmtabs').replaceChildren(...SHOTS.map(([, n], i) => el('button', { onclick: () => { Sons.play('clic'); showShot(i); } }, n))); showShot(0); }
  const s = $('#mmswitch'); s.setAttribute('aria-checked', m.on); s.disabled = false;
  s.onclick = async () => { if (await call('setModMenu', !m.on)) { Sons.play('ok'); toast(m.on ? 'Mod menu coupé.' : 'Mod menu activé.'); } renderMenu(); };
  $('#mmstate').textContent = m.on ? 'Activé' : 'Coupé'; $('#menu').classList.toggle('coupe', !m.on);
  $('#mmtext').textContent = m.running && m.live === 'ok' ? `Le menu est prêt : ${m.key.name} au clavier${m.look.manette === 3 ? '' : `, ${PADS[m.look.manette][1]} à la manette`}.` : m.running && m.live === 'wait' ? 'Le menu attend que le jeu soit chargé.'
    : m.running && m.live === 'conflict' ? 'Un autre mod occupe déjà la place. Coupe les autres mods, puis relance le jeu.' : m.running && m.live === 'error' ? 'Le menu n’a pas reconnu cette version du jeu.'
    : m.running && m.on !== !!m.live ? 'Le jeu tourne déjà : ton choix comptera au prochain lancement.' : m.on ? `Il se lance avec GTA 6. En jeu : ${m.key.name} au clavier${m.look.manette === 3 ? '' : `, ${PADS[m.look.manette][1]} à la manette`}.` : 'GTA 6 se lancera sans le menu.';
  $('#mmadd').hidden = !m.installed; $('#mmadd').disabled = m.running;
  const k = el('button', { className: `key${mmKey ? ' attend' : ''}`, disabled: m.running, onclick: () => { mmKey = !mmKey; renderMenu(); } }, mmKey ? 'Appuie…' : m.key.name); k.setAttribute('aria-label', 'Touche du menu');
  const o = el('button', { className: 'switch', role: 'switch', onclick: async () => { await call('setVi', '@disableNativeMods', !m.alone); renderMenu(); } }); o.setAttribute('aria-checked', !m.alone); o.setAttribute('aria-label', 'Autres mods');
  const L = m.look, put = async (v) => { if (await call('setMenuLook', v)) Sons.play('clic'); renderMenu(); };
  const pick = (name, list, now, set) => { const x = el('select', { disabled: m.running, onchange: () => set(Number(x.value)) }, ...list.map((t, i) => el('option', { value: i, selected: i === now }, t))); x.setAttribute('aria-label', name); return x; };
  const size = el('output', {}, `${L.taille} %`), bar = el('input', { type: 'range', min: 70, max: 150, step: 5, value: L.taille, disabled: m.running, oninput: () => { size.textContent = `${bar.value} %`; fillBar(); }, onchange: () => put({ taille: Number(bar.value) }) });
  const fillBar = () => bar.style.setProperty('--v', `${(bar.value - 70) / .8}%`); fillBar(); bar.setAttribute('aria-label', 'Grandeur du menu');
  $('#mmopts').replaceChildren(...[row('Touche du menu', 'Pour l’ouvrir et le fermer dans le jeu.', k),
    row('À la manette', 'Tiens le premier, puis appuie sur le deuxième.', pick('Boutons de manette', PAD_ORDER.map((k) => PADS[k][2]), PADS[L.manette][0], (i) => put({ manette: PAD_ORDER[i] }))),
    row('Version du menu', 'En jeu, Triangle ou Y passe de l’un à l’autre.', pick('Version du menu', ['Petit, à gauche', 'Petit, à droite', 'Grand, au centre'], L.petit ? L.droite : 2, (i) => put(i < 2 ? { petit: 1, droite: i } : { petit: 0 }))),
    row('Grandeur', 'Se règle aussi en jeu.', el('span', { className: 'taille' }, bar, size)), m.installed && m.others.length ? row('Tous tes autres mods', m.rested.length ? `${m.rested.join(', ')} : en pause, car ton menu fait la même chose. Rien n’est supprimé.` : 'Coupe-les si le menu ne s’ouvre pas : rien n’est supprimé.', o) : null,
    ...(m.installed && !m.alone ? m.others.map((x) => { const b = el('button', { className: 'switch', role: 'switch', disabled: m.running, onclick: async () => { if (await call('toggleGameMod', x.file, !x.on)) { Sons.play('clic'); toast(x.on ? `${x.name} est en pause.` : `${x.name} est relancé.`); } renderMenu(); } }); b.setAttribute('aria-checked', x.on); b.setAttribute('aria-label', x.name); const l = row(x.name, x.on ? 'Actif' : 'En pause', b); l.classList.add('modjeu'); return l; }) : [])].filter(Boolean));
}
/** Ajoute des mods du jeu, après un rappel : un mod est un vrai programme. */
async function addGameMods(files) {
  if (!files?.length || !await ask(files.length > 1 ? 'Ajouter ces mods ?' : 'Ajouter ce mod ?', 'Un mod est un vrai programme : ajoute seulement ceux en qui tu as confiance. Aucun mod déjà installé n’est remplacé.', 'Ajouter')) return;
  const ok = []; for (const f of files) { const r = await call('addGameMod', f); if (r) ok.push(...r); }
  if (ok.length) { Sons.play('ok'); toast(`Ajouté : ${ok.join(', ')}`); } renderMenu();
}
addEventListener('keydown', async (e) => {
  if (!mmKey || page !== 'menu') return; e.preventDefault(); mmKey = false;
  if (e.key !== 'Escape' && await call('setMenuKey', e.keyCode)) { Sons.play('ok'); toast('Touche enregistrée.'); } renderMenu();
}, true);
setInterval(() => { if (page === 'menu' && !mmKey && !document.hidden && E()?.running) renderMenu(); }, 3000);
