'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
let S, page = 'home', game = 'rp';

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in n ? (n[k] = v) : n.setAttribute(k, v);
  n.append(...kids.filter((x) => x != null)); return n;
}
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast'); t.textContent = msg; t.className = bad ? 'on bad' : 'on';
  if (bad) Sons.play('non'); clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ''), bad ? 6500 : 3200);
}
/** Appelle le launcher ; affiche l'erreur et renvoie undefined si ça échoue. */
async function call(name, ...a) {
  const r = await dream.call(name, ...a);
  if (r.error) { toast(r.error, true); return undefined; }
  return r.value === undefined ? true : r.value;
}
const size = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1).replace('.', ',')} Go` : b >= 2 ** 20 ? `${Math.round(b / 2 ** 20)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);
const gb = (n) => `${Math.round(n)} Go`;
const row = (title, sub, ...acts) => el('div', { className: 'row' }, el('div', {}, el('strong', {}, title), sub ? el('span', {}, sub) : null), el('div', { className: 'acts' }, ...acts));
const link = (label, onclick, bad) => el('button', { className: bad ? 'link bad' : 'link', onclick }, label);
const empty = (title, text, btn) => el('div', { className: 'empty' }, el('strong', {}, title), el('p', {}, text), btn);
const REASONS = {
  gta6: 'C’est un dossier GTA VI. Il n’existe pas de version PC officielle : choisis ton dossier GTA V.',
  notgta: 'GTA V n’est pas dans ce dossier. Choisis celui qui contient GTA5.exe.',
  missing: 'Ce dossier n’existe plus.',
};

const day = (t) => new Date(t).toLocaleDateString(I18N.locale(), { day: 'numeric', month: 'long' });
const E = () => S.engine;
const busy = () => ['running', 'stopping'].includes(E().prepare.state);
const go1 = (b) => (b / 1e9).toFixed(1).replace('.', ',');
const pctOf = (p) => (p?.total ? Math.floor((p.done / p.total) * 100) : 0);
function ask(title, text, yes) {
  const d = $('#ask'); d.querySelector('h3').textContent = title; d.querySelector('p').textContent = text; d.querySelector('.tag span').textContent = yes;
  d.returnValue = ''; d.showModal();
  return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'ok'), { once: true }));
}

let crashSeen = null;
/** Dit simplement ce qui s'est passé, avec un bouton pour corriger. */
async function showCrash(f) {
  const d = $('#crash'); crashSeen = f.at;
  d.querySelector('h3').textContent = f.title; d.querySelector('p').textContent = f.message; d.querySelector('.tag span').textContent = f.fix.label; $('#crashcode').textContent = f.code ? `Code ${f.code}` : '';
  await loadPast(); d.querySelector('[data-aide="past"]').hidden = !PAST.length; if (d.open) return;
  d.returnValue = ''; Sons.play('non'); d.showModal();
  await new Promise((r) => d.addEventListener('close', r, { once: true }));
  if (d.returnValue !== 'ok') return;
  if (f.fix.id === 'repair') return repair();
  if (f.fix.id === 'game') return go('profile');
  if (f.fix.id === 'fluide') return setMood('fluide');
  await call('crashHelp', f.fix.id);
}
$$('[data-aide]').forEach((b) => (b.onclick = async () => {
  const d = $('#crash'), what = b.dataset.aide; d.returnValue = ''; d.close();
  if (what === 'clean') return playVi(true);
  if (what === 'report') return makeReport();
  await loadPast(); if (PAST.length && await call('usePastSettings', PAST[0].id)) { Sons.play('ok'); toast('Tes réglages d’avant sont remis.'); await load(); }
}));
$('#mmadd').onclick = async () => addGameMods(await call('pickGameMods'));
$('#crashlog').onclick = () => call('open', 'gameLog');
const MOOD_TEXT = { fluide: 'Mode Fluide : le jeu ira plus vite.', equilibre: 'Mode Équilibré : fluide et beau.', beau: 'Mode Beau : la plus belle image pour ta carte.', ultra: 'Mode Ultra fluide : beaux détails et FPS au maximum.', calme: 'Mode Ultra tranquille : tous les détails, avec de la marge pour ta carte.' };
async function setMood(id) { if (await call('setMood', id)) { Sons.play('ok'); toast(MOOD_TEXT[id]); } renderMoods(); }
async function renderMoods() {
  const r = E().installed && await dream.call('moods'); if (!r?.value) return;
  $('#console').replaceChildren(el('span', {}, 'Console'), ...[['ps5-pro', 'ps5', 'PS5 Pro', 'La plus belle image. 12 Go de mémoire vidéo conseillés.'], ['series-x', 'xbox', 'Series X', 'Belle image et bonnes textures.'], ['series-s', 'xbox', 'Series S', 'La plus légère, pour gagner en fluidité.']].map(([id, logo, t, h]) => {
    const b = el('button', { title: h, onclick: async () => { if (await call('setConsole', id)) { Sons.play('ok'); toast(`${t} : ${h}`); } renderMoods(); } }, el('span', {}, brand(logo), t)); b.setAttribute('aria-pressed', id === r.value.console); return b; }));
  $('#mood').replaceChildren(el('span', {}, 'Graphiques'), ...r.value.list.map((m) => { const b = el('button', { onclick: () => setMood(m.id) }, el('span', {}, m.name)); b.setAttribute('aria-pressed', m.id === r.value.current); return b; }));
  $$('#choix button').forEach((b) => (b.disabled = E().running || busy()));
}
/** Onglet GTA 6 : à installer, prêt, ou en cours de jeu. */
function renderVi() {
  const v = E(), w = v.installing, big = $('#play'), bar = $('#bar');
  bar.hidden = !w; bar.className = w?.total ? 'bar' : 'bar wait';
  bar.firstElementChild.style.width = w?.total ? `${pctOf(w)}%` : '';
  if (w?.total) bar.setAttribute('aria-valuenow', pctOf(w)); else bar.removeAttribute('aria-valuenow');
  const idle = v.installed && !v.running;
  $('#server').textContent = w ? (w.total ? `Installation : ${pctOf(w)} %, ${go1(w.done)} sur ${go1(w.total)} Go` : 'Préparation de la copie…')
    : !v.installed ? (v.source ? 'Copie le jeu, tes réglages et tes sauvegardes dans RéRéLab.' : v.gameOk ? 'GTA 6 est trouvé. Il manque le moteur pour le lancer.' : 'Il reste à trouver le fichier de GTA 6.')
    : v.stopping ? 'Arrêt du jeu…' : v.running ? 'Le jeu tourne.'
    : !v.gameOk ? 'Il reste à trouver le fichier de GTA 6.'
    : busy() ? 'RéRé Shaders travaille. Tu pourras jouer juste après.'
    : v.failed ? `${v.failed.title}.`
    : v.ready ? 'Tout est prêt.' : 'Lance RéRé Shaders avant de jouer pour limiter les saccades.';
  big.classList.toggle('stop', v.running);
  big.firstElementChild.textContent = w ? 'Installation' : !v.installed ? (v.source ? 'Installer' : v.gameOk ? 'Moteur absent' : 'Rechercher GTA 6') : v.running ? 'Arrêter le jeu' : v.gameOk ? 'Jouer' : 'Rechercher GTA 6';
  big.disabled = !!w || v.stopping || (idle && busy());
  const side = $('#discord');
  const seek = !v.gameOk && !v.running && !(v.failed && idle) && (v.installed || !v.source); // le jeu reste à trouver
  side.hidden = !!w || !seek && !(v.failed && idle) && (v.installed || v.source);
  side.textContent = seek ? 'Choisir le fichier' : v.installed ? 'Comprendre et corriger' : 'J’ai déjà les fichiers';
  side.onclick = () => (seek ? pickVi() : v.installed ? showCrash(v.failed) : pick('old'));
  $('#choix').hidden = !(v.installed && v.gameOk && !w);
  $('#d3').textContent = !v.gameOk ? 'À rechercher' : v.installed ? v.player || 'Joueur 1' : 'Trouvé';
  if (!v.installed) return;
  $$('#choix button').forEach((b) => (b.disabled = v.running || busy()));
  if (v.failed && v.failed.at !== crashSeen && page === 'home' && !document.querySelector('dialog[open]')) showCrash(v.failed);
  const p = v.prepare;
  $('#d1').textContent = busy() ? (p.total ? `${pctOf(p)} %` : 'Recherche…') : p.state === 'failed' ? 'Arrêté avant la fin' : v.ready ? `Prêt depuis le ${day(v.ready.at)}` : 'À lancer';
  $('#d1b').style.width = busy() ? `${pctOf(p)}%` : v.ready ? '100%' : '0';
  $('#d2').textContent = 'Image, son'; dream.call('modMenu').then((r) => { if (r.value) { menuKey = Loader.key = r.value.key.name; $('#d5').textContent = r.value.on ? menuKey : 'Coupé'; } });
}

const CELLS = 60;
let rate = null;
/** Temps restant, calculé sur la vitesse depuis le début de la préparation. */
function remaining(p) {
  const now = Date.now();
  if (!rate || p.done < rate.done) rate = { t: now, done: p.done };
  const n = p.done - rate.done, s = (now - rate.t) / 1000;
  if (n < 20 || s < 8) return null;
  const left = ((p.total - p.done) * s) / n;
  return left < 60 ? 'moins d’une minute' : left < 3600 ? `environ ${Math.round(left / 60)} min` : `environ ${Math.floor(left / 3600)} h ${String(Math.round((left % 3600) / 60)).padStart(2, '0')}`;
}
function renderShaders() {
  const v = E(), p = v.prepare, run = busy(), box = $('#cells');
  const pct = run ? pctOf(p) : v.ready && p.state !== 'failed' ? 100 : 0;
  if (!run) rate = null;
  if (!box.children.length) box.append(...Array.from({ length: CELLS }, () => el('i')));
  const lit = Math.round((pct / 100) * CELLS);
  [...box.children].forEach((c, i) => (c.className = i < lit ? 'on' : i === lit && run ? 'now' : ''));
  box.setAttribute('aria-valuenow', pct);
  $('#shaders').style.setProperty('--p', pct / 100);
  $('#shaders').dataset.run = run;
  $('#spct').replaceChildren(...(run ? (p.total ? [String(pct), el('small', {}, '%')] : ['…']) : [pct === 100 ? 'Prêt' : 'Go']));
  $('#stxt').textContent = p.state === 'stopping' ? 'Arrêt en cours…' : run ? (p.total ? 'Laisse le launcher ouvert, tu peux changer de page.' : 'Recherche des shaders du jeu…')
    : p.state === 'failed' ? 'La préparation s’est arrêtée avant la fin. Relance-la, elle garde ce qui est déjà fait.'
    : v.ready ? `Dernière préparation le ${day(v.ready.at)}. Relance-la après une mise à jour du jeu ou de ta carte graphique.` : 'Prépare les images du jeu à l’avance pour éviter les saccades.';
  const b = $('#sgo'); b.firstElementChild.textContent = run ? 'Arrêter' : v.ready ? 'Relancer' : 'Lancer';
  b.disabled = p.state === 'stopping' || v.running || !v.gameOk; b.classList.toggle('stop', run);
  $('#slog').hidden = p.state !== 'failed'; $('#sbig').hidden = !run; $('#sbig').onclick = bigShaders;
  const left = run && p.total ? remaining(p) : null, n = (x) => x.toLocaleString(I18N.locale());
  $('#sfacts').replaceChildren(...[run && p.total ? ['Préparés', `${n(p.done)} sur ${n(p.total)}`] : null, run && p.total ? ['Temps restant', left || 'calcul en cours'] : null].filter(Boolean).map(([k, x]) => el('div', {}, el('dt', {}, k), el('dd', {}, x))));
  $('#squand').style.display = run ? 'none' : '';
  if ($('#squand').dataset.v !== S.shadersWhen + run) {
    $('#squand').dataset.v = S.shadersWhen + run;
    const c = control('Quand charger les shaders', [['jeu', 'Au lancement du jeu'], ['avant', 'Avant d’allumer le jeu']], S.shadersWhen, async (x) => { await option('shadersWhen', x); renderShaders(); });
    $('#squand').replaceChildren(el('span', {}, 'Quand les charger'), c, el('small', {}, S.shadersWhen === 'avant' ? 'Jouer prépare tout ici d’abord, puis allume le jeu tout seul. Ensuite, il reste environ 15 secondes au démarrage, le temps de les envoyer à ta carte.' : 'Comme aujourd’hui : le jeu s’allume tout de suite et charge ses shaders pendant l’écran de chargement.'));
  }
  if ($('#smodes').dataset.v !== v.mode + run) {
    $('#smodes').dataset.v = v.mode + run;
    $('#smodes').replaceChildren(...[['full', 'Complète', 'Le moins de saccades'], ['balanced', 'Équilibrée', 'Plus courte'], ['fast', 'Rapide', 'La plus courte']].map(([id, t, h]) => {
      const m = el('button', { disabled: run, onclick: async () => { await call('setVi', '@prepareMode', id); await load(); } }, el('strong', {}, t), el('span', {}, h));
      m.setAttribute('aria-pressed', v.mode === id); return m;
    }));
  }
}
/** Écran de chargement pendant le lancement du jeu. La barre suit le journal du jeu, sinon la durée du dernier lancement. */
async function watchLoading() {
  let skip = false; const n = (x) => x.toLocaleString(I18N.locale());
  Loader.show('jeu', { label: 'Voir le jeu', skip: () => { skip = true; } }); setTimeout(freeGpu, 700);
  for (;;) {
    const p = (await dream.call('loadStatus')).value; if (!p) break;
    const real = p.total ? p.done / p.total : 0, guess = p.last > 3000 ? Math.min(.94, p.ms / p.last) : Math.min(.3, p.ms / 60000);
    if (skip || p.over) { if (p.step === 'pret' && !skip) { Loader.progress(1, 'pret'); await new Promise((r) => setTimeout(r, 900)); } await dream.call('loadEnd'); break; }
    Loader.progress(Math.min(.97, Math.max(guess, p.total ? .08 + real * .89 : 0)), p.step, p.total && p.done ? `${n(p.done)} sur ${n(p.total)}` : p.total ? `${n(p.total)} à vérifier` : '');
    await new Promise((r) => setTimeout(r, 300));
  }
  Loader.hide(); await load();
  // La fenêtre est restée ouverte : on repart d'une page neuve, la 3D ayant été rendue à la carte graphique.
  setTimeout(() => again(), 1500);
}
let playAfter = false;  // la préparation a été lancée par le bouton Jouer : le jeu suit tout seul
const bigShaders = () => (playAfter ? Loader.show('shaders', { label: 'Jouer tout de suite', skip: () => call('stopShaders') }) : Loader.show('shaders', { label: 'Réduire', skip: () => Loader.hide() }));
let watching = false;
/** Suit la préparation, même si on change de page. */
async function watchShaders() {
  if (watching) return; watching = true;
  try {
    for (;;) {
      const p = await call('shaderProgress'); if (!p) return;
      E().prepare = p;
      if (!busy()) {
        if (Loader.mode === 'shaders') { if (p.state === 'done') { Loader.progress(1, 'pret'); await new Promise((r) => setTimeout(r, 1300)); } Loader.hide(); }
        const next = playAfter; playAfter = false;
        if (p.state === 'done') { toast('RéRé Shaders est prêt.'); Sons.play('ok'); }
        if (p.state === 'failed') toast(next ? 'La préparation s’est arrêtée. Le jeu fera le reste pendant son chargement.' : 'RéRé Shaders s’est arrêté avant la fin.', true);
        await load(); if (next) await playVi(false, true); return;
      }
      if (page === 'home' && game === 'vi') renderVi();
      if (page === 'shaders') renderShaders();
      if (Loader.mode === 'shaders') { const n = (x) => x.toLocaleString(I18N.locale()), l = p.total ? remaining(p) : null; Loader.progress(p.total ? p.done / p.total : 0, p.total ? 'Préparation des shaders' : 'Recherche des shaders', p.total ? `${n(p.done)} sur ${n(p.total)}${l ? `, ${l}` : ''}` : ''); }
      await new Promise((r) => setTimeout(r, 500));
    }
  } finally { watching = false; }
}
async function installVi() {
  E().installing = { done: 0, total: 0 }; renderVi();
  const t = setInterval(async () => { const r = await dream.call('installProgress'); if (r.value && page === 'home' && game === 'vi') { E().installing = r.value; renderVi(); } }, 400);
  const r = await call('installEngine'); clearInterval(t); await load();
  if (!r) return;
  toast('Installation terminée. Windows peut demander ton accord pour régler la carte graphique.');
  await call('nvidiaProfile');
}

// ---------- Options du jeu ----------
let viPage = 0, viChanged = false;
/** Boutons côte à côte, curseur, liste ou nombre, selon les choix possibles. */
function control(name, choices, value, set) {
  if (!choices) {
    const i = el('input', { type: 'number', step: 'any', value: value ?? '', placeholder: 'Auto', onchange: () => set(i.value.trim() === '' ? null : Number(i.value)) });
    i.setAttribute('aria-label', name); return i;
  }
  const at = choices.findIndex((c) => c[0] === value);
  if (choices.length > 7 && choices.slice(1).every((c) => /^-?[\d.]+%?$/.test(c[0]))) {
    const out = el('output', {}, choices[at]?.[1] ?? value), r = el('input', { type: 'range', min: 0, max: choices.length - 1, value: Math.max(at, 0), oninput: () => { out.textContent = choices[r.value][1]; fill(); }, onchange: () => set(choices[r.value][0]) });
    const fill = () => r.style.setProperty('--v', `${(r.value / (choices.length - 1)) * 100}%`);
    fill(); r.setAttribute('aria-label', name); return el('div', { className: 'slide' }, r, out);
  }
  if (choices.length <= 5 && choices.reduce((a, c) => a + c[1].length, 0) < 44) {
    const box = el('div', { className: 'seg', role: 'group' }); box.setAttribute('aria-label', name);
    box.append(...choices.map(([v, t]) => { const b = el('button', { onclick: () => set(v) }, t); b.setAttribute('aria-pressed', v === value); return b; }));
    return box;
  }
  const s = el('select', { onchange: () => set(choices[s.value][0]) }, at < 0 ? el('option', { value: '', selected: true, disabled: true }, String(value)) : null, ...choices.map(([v, t], i) => el('option', { value: i, selected: i === at }, t)));
  s.setAttribute('aria-label', name); return s;
}
/** Curseur de sensibilité, affiché de 0 à 100. */
function sens(o, value, set) {
  const [min, max, step] = o.r, out = el('output'), r = el('input', { type: 'range', min, max, step, value, oninput: () => fill(), onchange: () => set(Number(r.value)) });
  const fill = () => { const p = Math.round(((r.value - min) / (max - min)) * 100); out.textContent = p; r.style.setProperty('--v', `${p}%`); };
  fill(); r.setAttribute('aria-label', o.l); return el('div', { className: 'slide' }, r, out);
}
const KEY_FR = { Mouse1: 'Clic gauche', Mouse2: 'Clic droit', Mouse3: 'Clic molette', Mouse4: 'Souris 4', Mouse5: 'Souris 5', Space: 'Espace', Shift: 'Maj', Enter: 'Entrée', Esc: 'Échap', Backspace: 'Retour', CapsLock: 'Verr. Maj', Up: '↑', Down: '↓', Left: '←', Right: '→', WheelUp: 'Molette haut', WheelDown: 'Molette bas', LShift: 'Maj gauche', RShift: 'Maj droite', LCtrl: 'Ctrl gauche', RCtrl: 'Ctrl droit', LAlt: 'Alt gauche', RAlt: 'Alt droit' };
const CODES = { PageUp: 33, PageDown: 34, End: 35, Home: 36, Insert: 45, Delete: 46, Semicolon: 186, Equal: 187, Comma: 188, Minus: 189, Period: 190, Slash: 191, Backquote: 192, BracketLeft: 219, Backslash: 220, BracketRight: 221, Quote: 222 };
const HEX = { 33: 'Page haut', 34: 'Page bas', 35: 'Fin', 36: 'Début', 45: 'Inser', 46: 'Suppr' };
const keyLabel = (k) => KEY_FR[k] || (/^0x/.test(k) ? HEX[parseInt(k, 16)] || `Touche ${k.slice(2)}` : k);
/** Nom de touche attendu par le jeu, ou null. */
function keyName(e) {
  const c = e.code, m = { Backspace: 'Backspace', Tab: 'Tab', Enter: 'Enter', NumpadEnter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', CapsLock: 'CapsLock', Space: 'Space', ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down' };
  if (/^Numpad\d$/.test(c)) return `Num${c.slice(6)}`;
  if (/^Digit\d$/.test(c)) return c.slice(5);
  if (/^[a-z]$/i.test(e.key)) return e.key.toUpperCase();
  if (m[c]) return m[c];
  if (/^F([1-9]|1[0-2])$/.test(c)) return c;
  const v = (e.keyCode >= 186 && e.keyCode <= 194) || (e.keyCode >= 219 && e.keyCode <= 223) || e.keyCode === 226 ? e.keyCode : CODES[c];
  return v ? `0x${v.toString(16).toUpperCase().padStart(2, '0')}` : null;
}
let capture = null;
function keyBox(o, keys, set) {
  const listen = (b, i) => {
    capture?.(); b.textContent = 'Appuie sur une touche…'; b.classList.add('wait');
    const end = (k) => {
      capture = null; removeEventListener('keydown', key, true); removeEventListener('mousedown', mouse, true); removeEventListener('wheel', wheel, true);
      if (!k) return void renderOptions();
      const next = keys.filter((x, j) => x !== k || j === i); if (i < keys.length) next[next.indexOf(keys[i])] = k; else if (!next.includes(k)) next.push(k);
      set(next);
    };
    const key = (e) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return end(null); const k = keyName(e); if (k) end(k); };
    const mouse = (e) => { e.preventDefault(); e.stopPropagation(); const eat = (x) => { x.preventDefault(); x.stopPropagation(); }; if (e.button === 0) { addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 400); } setTimeout(() => end(['Mouse1', 'Mouse3', 'Mouse2', 'Mouse4', 'Mouse5'][e.button]), 60); };
    const wheel = (e) => { e.preventDefault(); end(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); };
    capture = () => end(null);
    addEventListener('keydown', key, true); addEventListener('mousedown', mouse, true); addEventListener('wheel', wheel, { capture: true, passive: false });
  };
  const box = el('div', { className: 'keys', role: 'group' }); box.setAttribute('aria-label', o.l);
  keys.forEach((k, i) => {
    const b = el('button', { className: 'key', onclick: () => listen(b, i) }, keyLabel(k)), x = el('button', { className: 'kx', onclick: () => set(keys.filter((_, j) => j !== i)) }, '×');
    x.setAttribute('aria-label', `Retirer ${keyLabel(k)}`); box.append(el('span', { className: 'kc' }, b, x));
  });
  if (keys.length < (o.b === 'AircraftFire' ? 1 : 2)) { const b = el('button', { className: 'key add', onclick: () => listen(b, keys.length) }, keys.length ? '+' : 'Choisir'); b.setAttribute('aria-label', `Ajouter une touche pour ${o.l}`); box.append(b); }
  return box;
}
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function renderOptions() {
  const o = await call('viSettings'); if (!o || page !== 'vi') return;
  const box = $('#vilist'), q = plain($('#visearch').value.trim()), top = box.scrollTop;
  const reset = (label, on, back) => { const x = el('button', { className: 'undo', title: 'Remettre comme au départ', onclick: back }, '↺'); x.setAttribute('aria-label', `Remettre ${label} comme au départ`); x.style.visibility = on ? '' : 'hidden'; return x; };
  const line = (id) => {
    if (typeof id === 'string') {
      const k = id.slice(1), [l, h, c, info] = [o.launchInfo[k][0], o.launchInfo[k][1], o.launchInfo[k][3], o.launchInfo[k][3]];
      const list = Array.isArray(c) ? c : null, on = o.launch[k] !== o.launchDefaults[k];
      return { l, h, on, node: () => row(l, h, reset(l, on, () => put(id, o.launchDefaults[k])), control(l, list && !list.some((x) => x[0] === o.launch[k]) ? [...list, [o.launch[k], String(o.launch[k]).replace('x', ' × ')]] : list, o.launch[k], (v) => put(id, v)), !list && info.unit ? el('span', { className: 'unit' }, info.unit) : null) };
    }
    if (id.b) {
      const v = o.keys[id.b], on = String(v) !== String(id.d), set = (x) => setKey(id.b, x);
      return { l: id.l, h: id.h, on, node: () => row(id.l, id.h, reset(id.l, on, () => set(id.r ? Number(id.d) : id.d)), id.r ? sens(id, Number(v), set) : id.c ? control(id.l, id.c, v, set) : keyBox(id, v, set)) };
    }
    const on = (o.game[id.k] ?? 'default') !== 'default';
    return { l: id.l, h: id.h, on, node: () => row(id.l, id.h, reset(id.l, on, () => put(id.k, 'default')), control(id.l, [['default', 'Auto'], ...id.c], o.game[id.k] ?? 'default', (v) => put(id.k, v))) };
  };
  const setKey = async (k, v) => { await call('setKey', k, v); await renderOptions(); };
  const put = async (k, v) => { await call('setVi', k, v); await renderOptions(); if (k.startsWith('@')) S = (await call('state')) || S; };
  const pages = q || viChanged ? o.pages : [o.pages[viPage]];
  const groups = pages.flatMap((p) => p.g).map((g) => ({ l: g.l, rows: g.o.map(line).filter((x) => !viChanged || x.on).filter((x) => !q || plain(I18N.tr(x.l) + ' ' + I18N.tr(x.h)).includes(q)) })).filter((g) => g.rows.length);
  const n = o.pages.flatMap((p) => p.g).flatMap((g) => g.o).map(line).filter((x) => x.on).length;
  const changedBtn = el('button', { className: 'chg', onclick: () => { viChanged = true; $('#visearch').value = ''; box.scrollTop = 0; renderOptions(); } }, `Modifiés (${n})`); changedBtn.setAttribute('aria-pressed', viChanged && !q);
  $('#virail').replaceChildren(...o.pages.map((p, i) => { const b = el('button', { onclick: () => { viPage = i; viChanged = false; $('#visearch').value = ''; box.scrollTop = 0; renderOptions(); } }, p.l); b.setAttribute('aria-pressed', !q && !viChanged && i === viPage); return b; }), changedBtn);
  const extra = [];
  const cards = (cls, name, list, now, api, best) => { const d = el('div', { className: `presets ${cls}`, role: 'group' }, ...list.map(([id, t, h]) => { const b = el('button', { onclick: async () => { if ((await call(api, id)) !== undefined) toast(`${t} appliqué.`); await renderOptions(); } }, id === best ? el('em', {}, 'Conseillé') : null, el('strong', {}, t), el('span', {}, h)); b.setAttribute('aria-pressed', now === id); return b; })); d.setAttribute('aria-label', name); return d; };
  if (!q && !viChanged && viPage === 0) extra.push(...(o.advice ? [el('div', { className: 'gpu' }, el('div', {}, el('small', {}, 'Ta carte graphique'), el('strong', {}, o.advice.gpu), el('span', {}, `${o.advice.vramGb} Go de mémoire vidéo`)),
    o.console === o.advice.console && o.preset === o.advice.preset && o.game.upscaler === o.advice.upscaler ? el('span', { className: 'badge' }, 'Réglages conseillés') : el('button', { className: 'tag', onclick: async () => { if (await call('setAdvice')) toast('Réglages adaptés à ta carte graphique.'); renderOptions(); } }, el('span', {}, 'Adapter à ma carte')))] : []), el('h3', { className: 'cap' }, 'Graphismes de la console'), cards('consoles', 'Graphismes de la console', o.consoles, o.console, 'setConsole', o.advice?.console), el('h3', { className: 'cap' }, 'Fluidité'), cards('four', 'Fluidité', o.presets, o.preset, 'setViPreset', o.advice?.preset));
  if (!q && !viChanged && o.pages[viPage].l === 'Clavier et souris') extra.push(el('div', { className: 'tools' }, el('p', {}, 'Clique sur une touche pour la changer. Échap annule.'), link('Remettre toutes les touches', async () => { if (await ask('Remettre toutes les touches ?', 'Tes touches et ta sensibilité reviennent à celles du départ.', 'Remettre')) { await call('resetKeys'); renderOptions(); } })));
  box.replaceChildren(...extra, ...groups.map((g) => el('div', { className: 'group' }, el('h3', {}, g.l), ...g.rows.map((x) => x.node()))), ...(groups.length ? [] : [empty('Aucune option trouvée', 'Essaie un autre mot, par exemple « ombres ».')]));
  box.scrollTop = top;
}

// ---------- Mon jeu ----------
let hunting = false, hunted = false;
function showHunt(state, title, text, checks = []) {
  $('#hunt').dataset.state = state; $('#htitle').textContent = title; $('#htext').textContent = text;
  $('#hchecks').replaceChildren(...checks.map(([ok, t]) => el('li', { className: ok ? 'y' : 'n' }, t)));
  $('#hgo span').textContent = state === 'run' ? 'Arrêter' : 'Rechercher GTA 6'; $('#hpick').hidden = state === 'run';
  // L'étape d'après : installer, préparer les shaders, puis jouer.
  const v = E(), n = $('#hnext'), step = state !== 'ok' || v.running ? null : !v.installed ? (v.source ? ['Installer', () => { go('home'); installVi(); }] : null) : busy() ? null : ['Jouer', () => { go('home'); $('#play').click(); }];
  n.hidden = !step; if (step) { n.firstElementChild.textContent = step[0]; n.onclick = step[1]; }
  $('#hgo').className = step ? 'link' : `tag${state === 'run' ? ' stop' : ''}`;
}
const checksOf = (c) => [[true, `Fichier de lancement : ${c.file}, ${size(c.size)}`], [c.data, c.data ? 'Données et shaders du jeu' : 'Données du jeu absentes'], [E().installed || E().source, E().installed || E().source ? 'Moteur RéRé Engine' : 'Moteur RéRé Engine absent']];
async function showGame() {
  const c = await call('checkGame'); if (c === undefined || page !== 'profile' || hunting) return;
  if (!c || c === true) return showHunt('none', 'Où est GTA 6 ?', 'Le launcher peut chercher le fichier du jeu sur tous tes disques.');
  if (c.found && c.renamed) return showHunt('none', 'Jeu trouvé sous un autre nom', `C’est « ${c.file} ». Clique sur Rechercher GTA 6 pour l’utiliser.`, checksOf(c));
  if (!c.found) return showHunt('bad', 'Fichier introuvable', `Il n’est plus dans ${caché(c.dir)}.`);
  if (hunted) { hunted = false; Sons.play('ok'); }
  showHunt('ok', 'OK, c’est le bon fichier', caché(c.dir), checksOf(c));
}
async function hunt() {
  if (hunting) return;
  if (await call('searchGame') === undefined) return;
  hunting = true; let s;
  try {
    for (;;) {
      s = await call('searchStatus'); if (!s || s.state !== 'running') break;
      if (page === 'profile') showHunt('run', 'Recherche de GTA 6…', `${s.seen.toLocaleString(I18N.locale())} dossiers regardés${s.games.length ? `, ${s.games.length} jeu trouvé` : ''}`, s.at ? [[true, caché(s.at)]] : []);
      await new Promise((r) => setTimeout(r, 200));
    }
  } finally { hunting = false; }
  if (!s) return; hunted = true;
  S = (await call('state')) || S;
  if (page !== 'profile') return;
  await renderProfile(s.games);
  if (!s.games.length) toast(s.state === 'partial' ? 'Pas trouvé dans le temps prévu. Choisis le fichier toi-même.' : 'GTA 6 n’a pas été trouvé. Choisis le fichier toi-même.', true);
}
/** Demande un nom de joueur. Renvoie null si on annule. */
function askName(title, text, yes, value = '') {
  const d = $('#player'); d.querySelector('h3').textContent = title; d.querySelector('p').textContent = text; d.querySelector('.tag span').textContent = yes;
  const i = $('#playername'); i.value = value; d.returnValue = ''; d.showModal(); i.select();
  return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'ok' && i.value.trim() ? i.value.trim() : null), { once: true }));
}
$('#playername').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#playerok').click(); } };
function playerCards(list, when) {
  const done = async (t) => { Sons.play('ok'); toast(t); S = (await call('state')) || S; renderProfile(); };
  const card = (p) => {
    const b = el('button', { className: `joueur${p.current ? ' actif' : ''}`, onclick: async () => {
      if (p.current) { const n = await askName('Renommer ce profil', 'Ta partie ne change pas.', 'Renommer', p.name); if (n && n !== p.name && await call('renamePlayer', p.id, n)) done('Profil renommé.'); return; }
      if (await call('usePlayer', p.id)) done(`À toi, ${p.name} ! Ta partie est prête.`);
    } }, el('span', { className: 'init' }, [...p.name][0].toUpperCase()), el('strong', {}, caché(p.name)), el('small', {}, p.at ? `Dernière partie le ${when(p.at)}` : 'Nouvelle partie, à zéro'), el('em', {}, p.current ? 'Profil actif, clique pour renommer' : 'Jouer avec ce profil'));
    if (p.current) b.setAttribute('aria-current', 'true');
    return b;
  };
  const add = el('button', { className: 'joueur plus', onclick: async () => {
    const n = await askName('Nouveau joueur', 'Le jeu recommence à zéro pour ce profil. La partie des autres joueurs est gardée.', 'Créer');
    if (n && await call('newPlayer', n)) done(`Bienvenue ${n} ! Ta nouvelle partie commence à zéro.`);
  } }, el('span', { className: 'init' }, '+'), el('strong', {}, 'Nouveau joueur'), el('small', {}, 'Commence une partie à zéro'));
  return el('div', { className: 'joueurs' }, el('h3', {}, 'Qui joue ?'), el('div', {}, ...list.map(card), add));
}
async function renderProfile(games = []) {
  await showGame();
  const others = games.filter((g) => g.dir !== S.engine.gameDir);
  const found = others.length ? [el('div', { className: 'group' }, el('h3', {}, 'Autres jeux trouvés'), ...others.map((g) => row(caché(g.dir), 'Bon fichier', link('Utiliser', async () => { if (await call('useGameVi', g.dir)) { S = (await call('state')) || S; renderProfile(games); } }))))] : [];
  if (!E().installed) return void $('#plist').replaceChildren(...found);
  const p = await call('profiles'); if (!p || page !== 'profile') return;
  const when = (t) => new Date(t).toLocaleString(I18N.locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  let n = 0;
  const saves = p.saves.map((x) => {
    const r = row(x.current ? 'Partie en cours' : `Partie trouvée ${++n}`, `Dernière partie le ${when(x.at)}`, x.current ? el('span', { className: 'badge' }, 'Utilisé') : el('button', { className: 'tag', onclick: async () => {
      if (!await ask('Utiliser cette partie ?', 'Elle remplace la partie du joueur actuel. L’ancienne est gardée à côté.', 'Utiliser')) return;
      toast('Copie du profil…'); if (await call('useProfile', x.dir)) toast('Profil prêt.'); renderProfile();
    } }, el('span', {}, 'Utiliser')));
    return r;
  });
  $('#plist').replaceChildren(playerCards(p.players, when), ...found, el('div', { className: 'group' }, el('h3', {}, 'Sauvegardes'), link('Reprendre une partie depuis un dossier', async () => { if (await call('pickProfile')) { toast('Profil prêt.'); renderProfile(); } }), ...(saves.length ? saves : [empty('Aucune sauvegarde trouvée', 'Joue une première partie, ou choisis le dossier où elles sont rangées.')])),
    el('div', { className: 'group' }, el('h3', {}, `Copies automatiques de ${p.players.find((x) => x.current)?.name}`), ...(p.backups.length ? p.backups.map((b) => row(`Partie du ${when(b.at)}`, null, link('Reprendre', async () => {
      if (!await ask('Reprendre cette partie ?', 'Ta partie actuelle est copiée avant, tu pourras y revenir.', 'Reprendre')) return;
      if (await call('restoreBackup', b.id)) toast('Partie remise en place.'); renderProfile();
    }))) : [el('p', { className: 'soft' }, 'Une copie est faite avant chaque lancement du jeu. Les dix dernières sont gardées.')])),
    ...(p.names.length > 1 ? [el('div', { className: 'group' }, el('h3', {}, 'Réglages enregistrés'), ...p.names.map((name) => row(name, null, name === p.current ? el('span', { className: 'badge' }, 'Utilisé') : link('Appliquer', async () => { if (await call('applyPreset', name)) { toast(`Réglages « ${name} » appliqués.`); S = (await call('state')) || S; } renderProfile(); }))))] : []));
  return p;
}

function renderHome() {
  const vi = game === 'vi';
  document.body.dataset.game = game;
  Scene.show(game);
  $$('.games [data-game]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.game === game));
  $('#title').replaceChildren(...(vi ? ['GTA 6'] : ['La ville', el('br'), 't’attend.']));
  $('#where').hidden = vi; $('#bar').hidden = true; $('#play').classList.remove('stop');
  $$('[data-for]').forEach((b) => (b.hidden = b.dataset.for !== game || (vi && !E().installed && !['profile', 'videos'].includes(b.dataset.go))));
  $('#play').disabled = vi || !S.joinCode;
  if (vi) { renderMoods(); return renderVi(); }
  $('#choix').hidden = true;
  const g = S.game;
  $('#gname').textContent = g.ok ? g.name : 'GTA V introuvable';
  $('#gpath').textContent = g.ok ? caché(g.dir) : 'Indique où le jeu est installé sur ton PC.';
  $('#gbtn').textContent = g.ok ? 'Changer de dossier' : 'Choisir le dossier';
  $('#play span').textContent = !S.joinCode ? 'À venir' : g.ok ? 'Jouer' : 'Choisir mon jeu';
  $('#discord').hidden = true;
}
async function renderServer() {
  if (game !== 'rp') return;
  const p = $('#server'), i = await call('serverInfo');
  if (!i || game !== 'rp') return;
  p.replaceChildren(...({
    none: ['Le serveur est en construction.'],
    online: [el('b', {}, `${i.players} ${i.players > 1 ? 'joueurs' : 'joueur'}`), i.max ? ` en ville sur ${i.max} places` : ' en ville'],
    offline: ['Le serveur est fermé pour le moment.'],
    unknown: ['État du serveur indisponible. Tu peux quand même essayer de jouer.'],
  }[i.state]));
}
async function renderMods() {
  const m = await call('mods'), box = $('#modlist');
  if (m === undefined) return;
  if (m === null || m === true) return box.replaceChildren(empty('FiveM introuvable', 'Installe FiveM et lance-le une fois. S’il est déjà installé ailleurs, indique son dossier.',
    el('div', { className: 'acts' }, link('Télécharger FiveM', () => call('open', 'fivem')), link('Choisir le dossier', () => pick('fivem')))));
  if (!m.length) return box.replaceChildren(empty('Aucun mod installé', 'Glisse un fichier .rpf ou .zip dans cette fenêtre, ou clique sur Ajouter.'));
  box.replaceChildren(...m.map((x) => {
    const sw = el('button', { className: 'switch', role: 'switch', onclick: async () => { await call('toggleMod', x.file, !x.enabled); renderMods(); } });
    sw.setAttribute('aria-checked', x.enabled); sw.setAttribute('aria-label', `Activer ${x.file}`);
    const r = row(x.file.replace(/\.rpf$/i, ''), `${size(x.size)}, ${x.enabled ? 'activé' : 'désactivé'}`,
      link('Retirer', async () => { if (await call('removeMod', x.file)) toast('Mod envoyé dans la corbeille.'); renderMods(); }, true), sw);
    if (!x.enabled) r.classList.add('off');
    return r;
  }));
}
async function renderVehicles() {
  const v = await call('vehicles'), box = $('#vehlist');
  if (v === undefined) return;
  const none = v === null || v === true;
  $('#resbtn').textContent = none ? 'Dossier du serveur' : 'Changer de serveur';
  $('#ensure').hidden = none || !v.length;
  if (none) return box.replaceChildren(empty('Choisis le dossier du serveur', 'Sélectionne le dossier « resources » de ton serveur FiveM. Les véhicules y seront rangés à part.', link('Choisir le dossier', () => pick('resources'))));
  if (!v.length) return box.replaceChildren(empty('Aucun véhicule installé', 'Glisse un pack .zip dans cette fenêtre. S’il lui manque un fxmanifest.lua, le launcher le crée.'));
  box.replaceChildren(...v.map((x) => {
    const sw = el('button', { className: 'switch', role: 'switch', onclick: async () => { await call('toggleVehicle', x.name, !x.enabled); renderVehicles(); } });
    sw.setAttribute('aria-checked', x.enabled); sw.setAttribute('aria-label', `Activer ${x.name}`);
    const r = row(x.name, [x.models.length ? `Nom en jeu : ${x.models.join(', ')}` : 'Nom en jeu inconnu', size(x.size), x.enabled ? 'activé' : 'désactivé'].join(', '),
    link('Retirer', async () => { if (await call('removeVehicle', x.name)) toast('Véhicule envoyé dans la corbeille.'); renderVehicles(); }, true), sw);
    if (!x.enabled) r.classList.add('off');
    return r;
  }));
}
async function renderPc() {
  const p = await call('pc'); if (!p || page !== 'pc') return;
  const word = { good: 'Très bien', ok: 'Suffisant', low: 'Trop juste' }, G = p.grade;
  const of = { gpu: G.vram, ram: G.ram, volumes: G.disk, os: G.os }, seen = new Set();
  const all = Object.values(G);
  $('#pcsum').textContent = (all.includes('low') ? 'Un point est sous la configuration minimale. Le jeu peut ralentir ou refuser de se lancer.'
    : all.includes('unknown') ? 'Rien de bloquant dans ce qui a pu être lu.' : 'Ton PC a ce qu’il faut pour jouer.') + ` Comparé à ${p.edition || 'GTA V Legacy'} et FiveM. Ces informations restent sur ton PC.`;
  renderHealth();
  $('#pclist').replaceChildren(...p.sections.map((s) => {
    const g = seen.has(s.key) ? null : of[s.key]; seen.add(s.key);
    return el('div', { className: 'spec' }, el('span', { className: 'cat' }, s.title), el('div', {}, el('strong', {}, s.name || 'Inconnu'),
      el('dl', {}, ...s.facts.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v)))))), word[g] ? el('span', { className: `grade ${g}` }, word[g]) : null);
  }));
}
const HEALTH = { good: 'Bon', ok: 'À améliorer', low: 'À corriger' };
let healthRun = 0;
async function renderHealth(given) {
  const box = $('#sante'), n = ++healthRun; if (box.dataset.state !== 'ok') box.replaceChildren(el('div', { className: 'cadran' }, el('strong', {}, '…')), el('div', { className: 'bilan' }, el('h3', {}, 'Santé du PC'), el('p', {}, 'Je regarde ce qui peut faire ramer ou planter GTA 6…')));
  const r = given || await dream.call('health'); if (page !== 'pc' || n !== healthRun) return; const h = r.value;
  if (!h) { box.dataset.state = 'none'; return box.replaceChildren(el('div', { className: 'bilan' }, el('h3', {}, 'Santé du PC'), el('p', {}, 'Windows n’a pas répondu. Réessaie dans un instant.'), link('Réessayer', () => renderHealth()))); }
  const bad = h.list.filter((x) => x.state !== 'good'), dial = el('div', { className: 'cadran' }, el('strong', {}, String(h.score)), el('span', {}, 'sur 100')); dial.style.setProperty('--n', h.score); box.dataset.state = 'ok';
  const line = (x) => { const w = row(x.title, x.text, el('span', { className: `grade ${x.state}` }, HEALTH[x.state]), x.fix ? link(x.fix[1], () => call('fixHealth', x.fix[0])) : null); return w; };
  const more = el('div', { className: 'reste', hidden: bad.length > 0 }, ...h.list.filter((x) => x.state === 'good').map(line)), all = h.list.length - bad.length;
  const show = link(`Voir ce qui va bien (${all})`, () => { more.hidden = !more.hidden; show.textContent = more.hidden ? `Voir ce qui va bien (${all})` : 'Cacher ce qui va bien'; });
  box.replaceChildren(dial, el('div', { className: 'bilan' }, el('h3', {}, 'Santé du PC'), el('p', {}, !bad.length ? 'Tout est bon pour GTA 6.' : `${bad.length} ${bad.length > 1 ? 'points à regarder' : 'point à regarder'}. Le launcher ouvre le bon réglage, c’est toi qui décides.`), link('Vérifier à nouveau', () => { Sons.play('clic'); box.dataset.state = 'wait'; renderHealth(); })),
    el('div', { className: 'points' }, ...bad.map(line), bad.length && all ? show : null, more));
}

// ---------- Trophées ----------
const LEVELS = { bronze: 'Bronze', argent: 'Argent', or: 'Or', mythique: 'Mythique', platine: 'Platine' };
const time = (ms) => (ms < 3600000 ? `${Math.floor(ms / 60000)} min` : `${(Math.floor(ms / 360000) / 10).toLocaleString(I18N.locale())} h`);
let trTab = 'jeu', trWhat = 'tous', trOpen = new Set();
async function renderTrophies() {
  const r = await call('trophies'); if (!r || page !== 'trophees') return; celebrate(r); $('#trnb').textContent = `${r.game.filter((t) => t.at).length} sur 55`;
  const real = trTab === 'jeu', list = real ? r.game : r.list, plat = r.game[0], got = r.game.filter((t) => t.at).length;
  const seg = (box, items, now, set) => $(box).replaceChildren(...items.map(([k, l]) => { const b = el('button', { onclick: () => { set(k); $('#trbox').scrollTop = 0; renderTrophies(); } }, l); b.setAttribute('aria-pressed', k === now); return b; }));
  seg('#trtab', [['jeu', 'GTA 6'], ['launcher', 'Launcher']], trTab, (k) => (trTab = k)); seg('#trwhat', [['tous', 'Tous'], ['reste', 'À gagner'], ['ok', 'Gagnés']], trWhat, (k) => (trWhat = k));
  $('#trsum').textContent = real ? (r.linked === 'echec' ? 'La dernière fois, le launcher n’a pas pu lire tes trophées. Relance GTA 6 et charge ta partie.' : r.linked ? 'Relié à ta partie en cours.' : r.linked === false ? 'La partie se charge…' : !r.game.some((t) => t.at) && r.story ? 'Lance GTA 6 et charge ta partie : ceux déjà gagnés reviennent tout seuls.' : 'Ils se gagnent dans le jeu. Le launcher les note tout seul.') : 'Ceux de RéRéLab, pour ton temps de jeu et ton launcher.';
  const fact = (v, l) => el('div', {}, el('strong', {}, v), el('span', {}, l)), ring = el('div', { className: 'cadran' }, el('strong', {}, `${got}`), el('small', {}, `sur ${r.game.length}`)); ring.style.setProperty('--n', Math.round((got / r.game.length) * 100));
  const count = (k) => r.game.filter((t) => t.level === k && t.at).length;
  $('#trhaut').replaceChildren(...(real ? [
    el('div', { className: 'trhero' }, ring, el('div', { className: 'trfaits' },
      fact(r.story ? `${Math.floor(r.story.pct)} %` : 'Pas de partie', r.story ? `de l’aventure${r.story.name ? `, «\u00a0${r.story.name}\u00a0»` : ''}` : 'Lance le jeu pour commencer'), fact(time(r.time.mine), `de jeu${r.player ? ` pour ${r.player}` : ''}`), fact(time(r.time.longest), 'ta plus longue partie')),
      el('div', { className: 'trcoupes' }, ...['platine', 'or', 'argent', 'bronze'].map((k) => el('span', {}, el('img', { src: `../assets/trophees/${k}.webp`, alt: LEVELS[k] }), String(count(k)))))),
  ] : [el('div', { className: 'trhero' }, el('div', { className: 'trfaits' }, fact(time(r.time.ms), 'de jeu en tout'), fact(String(r.time.launches), 'parties lancées'), fact(String(r.time.days), 'jours de jeu'), fact(`${r.list.filter((t) => t.at).length} sur ${r.list.length}`, 'trophées launcher')))]));
  const show = list.filter((t) => trWhat === 'tous' || (trWhat === 'ok') === !!t.at);
  $('#trlist').replaceChildren(...(show.length ? show : [null]).map((t) => {
    if (!t) return empty(trWhat === 'ok' ? 'Aucun trophée pour le moment' : 'Tout est gagné', trWhat === 'ok' ? (real ? 'Lance une partie. Les trophées que tu as déjà gagnés reviennent au chargement de ta sauvegarde.' : 'Joue un peu, ils arrivent vite.') : 'Bravo.');
    const secret = t.hidden && !t.at && !trOpen.has(t.id), p = t.pct !== undefined ? t.pct / 100 : t.done / t.goal, num = (v) => (t.unit === 'h' ? time(v) : String(v));
    const c = el('div', { className: `trophee ${t.level}${t.at ? ' gagne' : ''}${t === plat ? ' grand' : ''}` }, el('img', { src: `../assets/trophees/${t.level}.webp`, alt: LEVELS[t.level], loading: 'lazy' }),
      el('div', { className: 'txt' }, el('strong', {}, secret ? 'Trophée caché' : t.name), el('p', {}, secret ? 'Il peut révéler l’histoire.' : t.how),
        t.at ? el('span', { className: 'quand' }, t.at && !t.old ? `Gagné le ${day(t.at)}` : 'Gagné') : p > 0 ? el('div', { className: 'avance' }, el('i', {}, el('b', {})), el('span', {}, t.pct !== undefined ? `${t.pct} %` : `${num(t.done)} sur ${num(t.goal)}`)) : null),
      secret ? el('button', { className: 'link', onclick: () => { trOpen.add(t.id); renderTrophies(); } }, 'Révéler') : null);
    c.style.setProperty('--p', p); return c;
  }));
}
let party = Promise.resolve();
/** Annonce chaque trophée gagné, l'un après l'autre. */
function celebrate(r) {
  const list = r.fresh.length > 4 ? [{ level: 'or', name: `${r.fresh.length} trophées retrouvés`, title: 'Bon retour' }] : r.fresh;
  for (const t of list) party = party.then(async () => {
    const b = $('#gagne'); b.className = t.level; b.replaceChildren(el('img', { src: `../assets/trophees/${t.level}.webp`, alt: '' }), el('div', {}, el('small', {}, t.title || `Trophée ${LEVELS[t.level]}`), el('strong', {}, t.name)));
    Sons.play('ok'); b.classList.add('on'); await new Promise((k) => setTimeout(k, 3600)); b.classList.remove('on'); await new Promise((k) => setTimeout(k, 450));
  });
}
async function checkTrophies() { if (document.body.classList.contains('charge') || E()?.running) return; const r = await dream.call('trophies'); if (r.value) { $('#trnb').textContent = `${r.value.game.filter((t) => t.at).length} sur 55`; celebrate(r.value); } }

async function renderGraphics() {
  const g = await call('graphics'); if (!g || page !== 'graphics') return;
  const box = $('#gfxlist'), label = (id) => g.presets.find((p) => p[0] === id)[1];
  $('#gfxsum').textContent = `${g.gpu ? `Profil conseillé pour ta ${g.gpu}` : 'Profil conseillé'} : ${label(g.recommended)}.`;
  $('#presets').hidden = g.missing; $('#gfxback').hidden = !g.backup;
  if (g.missing) return box.replaceChildren(empty('Lance FiveM une première fois', 'FiveM crée ses réglages au premier lancement. Reviens ensuite ici.'));
  $('#presets').replaceChildren(...g.presets.map(([id, name]) => {
    const b = el('button', { onclick: async () => { if (await call('setPreset', id)) toast(`Profil ${name} appliqué. Il sera pris en compte au prochain lancement.`); renderGraphics(); } }, name, id === g.recommended ? el('span', {}, 'conseillé') : null);
    b.setAttribute('aria-pressed', g.preset === id); return b;
  }));
  const top = box.scrollTop;
  box.replaceChildren(...g.options.map((o) => {
    const known = o.choices.some((c) => c[0] === g.values[o.id]);
    const s = el('select', { onchange: async () => { await call('setGraphic', o.id, Number(s.value)); renderGraphics(); } }, known ? null : el('option', { value: '', selected: true, disabled: true }, 'Personnalisé'), ...o.choices.map(([v, t]) => el('option', { value: v, selected: v === g.values[o.id] }, t)));
    s.setAttribute('aria-label', o.name); return row(o.name, o.cost, s);
  }));
  box.scrollTop = top;
}
function soundRows() {
  const snd = el('button', { className: 'switch', role: 'switch', onclick: () => setSound('on', !S.sound.on) });
  snd.setAttribute('aria-checked', S.sound.on); snd.setAttribute('aria-label', 'Sons du launcher');
  const vo = el('output'), vol = el('input', { type: 'range', min: 0, max: 100, value: Math.round(S.sound.volume * 100), onchange: async () => { await setSound('volume', vol.value / 100); Sons.play('clic'); } });
  const fill = () => { vol.style.setProperty('--v', `${vol.value}%`); vo.textContent = vol.value; };
  vol.oninput = () => { fill(); Sons.config({ ...S.sound, volume: vol.value / 100 }); }; fill(); vol.setAttribute('aria-label', 'Volume');
  const changed = async () => { Sons.forget('musique'); await load(); await Sons.ambiance('musique'); if (page === 'settings') renderSettings(); };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, last = Math.max(0, Math.floor(Sons.length() - 30));
  return [row('Sons du launcher', 'Clics, voiture de course, sirènes et musique.', el('div', { className: 'slide' }, vol, vo), snd),
    row('Musique de l’onglet GTA 6', S.sound.music || 'Musique RéRéLab, 30 secondes', link('Écouter', () => (Sons.playing() ? Sons.stop() : Sons.ambiance('musique').then(() => page === 'settings' && renderSettings()))), S.sound.music ? link('Remettre celle de RéRéLab', async () => { if (await call('resetMusic')) changed(); }) : null, link('Choisir ma musique', async () => { if (await call('pickMusic')) { toast('Musique enregistrée.'); changed(); } })),
    S.sound.music ? row('Début de l’extrait', 'Choisis ton moment préféré. 30 secondes sont jouées à partir de là.', last ? (() => {
      const o = el('output', {}, mmss(S.sound.start)), r = el('input', { type: 'range', min: 0, max: last, value: Math.min(S.sound.start, last), onchange: async () => { await setSound('start', Number(r.value)); Sons.ambiance('musique'); } });
      const f = () => { r.style.setProperty('--v', `${(r.value / last) * 100}%`); o.textContent = mmss(r.value); }; r.oninput = f; f(); r.setAttribute('aria-label', 'Début de l’extrait'); return el('div', { className: 'slide' }, r, o);
    })() : el('span', {}, Sons.length() ? 'Musique jouée en entier' : 'Clique d’abord sur Écouter')) : null];
}
async function repair() {
  toast('Vérification des fichiers…');
  const t = setInterval(async () => { const r = await dream.call('repairProgress'); if (r.value) toast(r.value.step === 'copy' ? 'Préparation de la copie de réparation…' : `Vérification : ${pctOf(r.value)} %`); }, 700);
  const r = await call('repairEngine'); clearInterval(t);
  if (!r || r === true) return;
  if (r.lost) return toast(`${r.lost} fichiers n’ont pas pu être remis. Clique sur Réinstaller.`, true);
  Sons.play('ok'); toast(r.reinstalled ? 'RéRé Engine a été réinstallé.' : r.fixed ? `Réparé : ${r.fixed} ${r.fixed > 1 ? 'fichiers remis' : 'fichier remis'}.` : `Tout est bon, ${r.checked} fichiers vérifiés.`); await load();
}
let setPage = 0;
const bouton = (name, on, set) => { const b = el('button', { className: 'switch', role: 'switch', onclick: set }); b.setAttribute('aria-checked', on); b.setAttribute('aria-label', name); return b; };
const option = async (k, v) => { await call('setOption', k, v); await load(); };
const kbd = (...k) => el('div', { className: 'touchesjeu' }, ...k.map((x) => el('kbd', {}, x)));
/** Les pages des réglages : nom, puis des groupes de lignes. */
function settingPages(key) {
  const join = el('input', { value: S.joinCode ? `cfx.re/join/${S.joinCode}` : '', placeholder: 'cfx.re/join/…', spellcheck: false, id: 'join' });
  join.setAttribute('aria-label', 'Lien du serveur');
  join.onchange = async () => { if (await call('setJoin', join.value.trim())) { toast('Lien enregistré.'); await load(); } };
  const style = (k, v) => { Look.change(k, v); dream.call('didStyle'); renderSettings(); }, v = E();
  return [
    ['Général', [['Au quotidien', [
      S.atStart === null ? null : row('Ouvrir avec Windows', 'Le launcher démarre en même temps que ton PC.', bouton('Ouvrir avec Windows', S.atStart, () => option('atStart', !S.atStart))),
      v.installed && v.gameOk ? row('Raccourci Jouer à GTA 6', 'Une icône sur ton bureau qui lance directement le jeu.', link('Créer', async () => { if (await call('gameShortcut')) { Sons.play('ok'); toast('Raccourci créé sur ton bureau.'); } })) : null,
      row('Fermer le launcher en jeu', 'Libère de la mémoire pendant la partie.', bouton('Fermer le launcher en jeu', S.closeOnPlay, () => option('closeOnPlay', !S.closeOnPlay))),
      row('Écran d’ouverture', 'Le logo 3D animé quand tu ouvres le launcher.', bouton('Écran d’ouverture', Look.set.ouverture, () => style('ouverture', !Look.set.ouverture)))]],
      ['Live et vidéos', [row('Mode streamer', 'Ton live et tes vidéos ne montrent ni le mod menu ni les annonces, et ton nom et tes dossiers sont cachés ici. Fais un essai dans OBS avant ton live. F10 est dessiné par le jeu : il reste filmé.', bouton('Mode streamer', S.streamer, () => option('streamer', !S.streamer)))]],
      ['Mes réglages', [row('Garder mes réglages', 'Le launcher, les options du jeu, les touches et le mod menu, dans un seul fichier. Sans ton nom ni ton compte.', link('Enregistrer', exportSettings)), row('Remettre mes réglages', 'Depuis un fichier que tu as gardé.', link('Choisir le fichier', importSettings))]],
      ['Communauté', [row('Serveur Discord RéRéLab', 'Viens parler avec les autres joueurs.', discordButton()),
      row('GTA 6 sur ton profil Discord', S.discordReady ? 'Pendant la partie, tes amis voient que tu joues avec RéRéLab Launcher.' : 'Il manque le numéro de ton application Discord, à mettre dans Profil.', ...(S.discordReady ? [bouton('GTA 6 sur ton profil Discord', S.discordGame, () => option('discordGame', !S.discordGame))] : [link('Ouvrir Profil', () => go('account'))]))]]]],
    ['Apparence', [['Langue', [row('Langue du launcher', 'Change aussi celle du mod menu.', flags())]], ['Style', [
      row('Style du launcher', `${Look.set.mode === 'saisons' ? 'Selon la saison' : 'Fixe'} : ${Look.LIST[Look.now()][0]}`, link('Changer de style', () => go('style'))),
      row('Décor animé', 'Neige, confettis ou feuilles selon le style.', bouton('Décor animé', Look.set.decor, () => style('decor', !Look.set.decor)))]],
      ['Affichage', [
        row('Taille de l’interface', 'Pratique sur un très grand écran.', control('Taille de l’interface', [[.9, 'Petite'], [1, 'Normale'], [1.1, 'Grande'], [1.25, 'Très grande']], S.zoom, (x) => option('zoom', x))),
        row('Effets visuels', 'Le mode léger remplace la 3D par une image fixe, pour les petits PC.', control('Effets visuels', [['auto', 'Auto'], ['full', 'Complets'], ['light', 'Légers']], S.effects, (x) => option('effects', x))),
        row('Image de l’onglet GTA 6', { default: 'Affiche complète', scene: 'Scène RéRéLab', custom: 'Ton image', '3d': 'Décor 3D animé' }[S.viImage], control('Image de l’onglet GTA 6', [['default', 'Affiche'], ['scene', 'Scène'], ['3d', 'Décor 3D'], ...(S.viImage === 'custom' ? [['custom', 'La mienne']] : [])], S.viImage, async (x) => { if (x === 'custom') return; await call('setViImage', x); await viImage(); await load(); }),
          link('Choisir une image', async () => { if ((await call('pickViImage')) === 'ok') { await viImage(); await load(); toast('Image enregistrée.'); } }))]]]],
    ['Sons', [['Sons du launcher', soundRows()]]],
    ['Jeux', [['GTA 6', [
      row('Fichier du jeu', v.gameDir ? caché(v.gameDir) : 'À rechercher', link(v.gameOk ? 'Mon jeu' : 'Rechercher', () => go('profile'))),
      row('Options du jeu', 'Graphismes, son, clavier et souris.', link('Ouvrir', () => go('vi'))),
      row('Commandes', 'Manette Xbox, manette PS5, clavier et souris.', link('Ouvrir', () => go('pad')))]],
      ['FiveM', [
        row('Dossier du jeu', S.game.ok ? caché(S.game.dir) : 'Aucun', link('Détecter', detect), link('Choisir', () => pick('game'))),
        row('Dossier de FiveM', S.fivemDir ? caché(S.fivemDir) : 'Introuvable', link('Choisir', () => pick('fivem'))),
        row('Lien du serveur', 'Le bouton Jouer rejoint cette adresse.', join)]]]],
    ['Touches en jeu', [['Pendant la partie', [
      row('Mod menu', 'Ouvre et ferme le menu, en mode histoire. Sur certains claviers portables, ajoute Fn.', kbd(key), link('Changer', () => go('menu'))),
      row('Dans le mod menu', 'Flèches pour bouger, Entrée pour choisir, Retour ou Échap pour revenir. La souris marche aussi.', kbd('↑', '↓', 'Entrée', 'Échap')),
      row('Noclip', 'Traverse les murs et vole. Le menu doit être activé.', kbd('F6')),
      row('Réglages du jeu', 'Le panneau RéRéLab, sans quitter la partie.', kbd('F10')),
      row('Images par seconde', 'Affiche ou cache le compteur.', kbd('F9')),
      row('Compteur des véhicules', 'Il s’affiche en bas à droite quand tu montes dedans. Place, grandeur, km/h ou mph : dans le mod menu, page Réglages.', link('Voir', () => go('nouveautes')))]]]],
    ['Chargement', [['Écran de chargement', [
      row('Annonces des trophées', 'Une petite carte apparaît en haut à droite de l’écran quand tu gagnes un trophée en jeu.', S.gameToasts ? link('Voir un exemple', () => call('tryToast')) : null, bouton('Annonces des trophées', S.gameToasts, () => option('gameToasts', !S.gameToasts))),
      row('Shaders', 'Avant d’allumer le jeu : Jouer les prépare ici d’abord, puis le jeu démarre tout seul.', control('Quand charger les shaders', [['jeu', 'Au lancement du jeu'], ['avant', 'Avant d’allumer le jeu']], S.shadersWhen, (x) => option('shadersWhen', x))),
      row('Protection de la carte graphique', 'Au lancement, un mode DLSS trop lourd pour ta carte (Native, Ultra qualité) est baissé. C’est lui qui faisait tomber le jeu à 3 FPS.', bouton('Protection de la carte graphique', S.guardUltra, () => option('guardUltra', !S.guardUltra))),
      row('Écran de chargement', 'Tes images en plein écran et la barre des shaders au lancement de GTA 6.', bouton('Écran de chargement', S.loadScreen, () => option('loadScreen', !S.loadScreen))),
      row('Aperçu', 'Regarde les images sans lancer le jeu.', link('Voir', previewLoading)),
      row('Tes images de chargement', Loader.count ? `${Loader.count} image${Loader.count > 1 ? 's' : ''}. Seules les tiennes s’affichent.` : 'Ajoute les tiennes : elles remplacent celles de RéRéLab.',
        Loader.count ? link('Tout retirer', async () => { if (await call('clearLoadImages')) { await loadImages(); renderSettings(); } }, true) : null, link('Ajouter', async () => { if (await call('addLoadImages')) { await loadImages(); renderSettings(); } }))]],
      ['RéRé Shaders', [row('Préparation des shaders', v.ready ? `Faite le ${day(v.ready.at)}` : 'Pas encore faite', link('Ouvrir', () => go('shaders')))]]]],
    ['Moteur', [['RéRé Engine', [
      !v.installed && v.repairable ? row('RéRé Engine', 'Le programme du jeu a disparu. Si ton antivirus l’a supprimé, regarde pourquoi avant de réparer.', link('Réparer', repair)) : null,
      !v.installed && !v.repairable ? row('RéRé Engine', 'Pas encore installé.', link('Installer', () => { game = 'vi'; go('home'); })) : null,
      v.installed ? row('RéRé Engine', v.themed ? 'Installé' : 'Installé, avec les menus d’origine en jeu.', link('Réparer', repair), link('Ouvrir le dossier', () => call('open', 'engine')), link('Réinstaller', async () => { if (await ask('Réinstaller RéRé Engine ?', 'Tes sauvegardes et tes réglages enregistrés restent en place. RéRéLab utilise sa propre copie des fichiers.', 'Réinstaller')) { game = 'vi'; go('home'); installVi(); } })) : null,
      v.twoMenus ? row('Menu en jeu, F9 et F10', v.oldMenu ? 'Ancien style.' : 'Nouveau style RéRéLab. Si le jeu ne démarre plus, reviens à l’ancien.', link(v.oldMenu ? 'Mettre le nouveau' : 'Revenir à l’ancien', async () => { if (await call('swapMenu')) { Sons.play('ok'); toast('Menu changé pour le prochain lancement.'); await load(); } })) : null,
      row('Journal du jeu', 'Utile si le jeu se ferme tout seul.', link('Ouvrir', () => call('open', 'gameLog')))]]]],
    ['Dépannage', [['Si le jeu pose problème', [
      v.installed ? row('Partie sans mods', 'Lance GTA 6 une fois sans le mod menu ni tes autres mods. Si ça marche, un mod était en cause.', link('Lancer', () => playVi(true))) : null,
      row('Santé du PC', 'Mémoire, pilote, disque, alimentation : ce qui peut faire ramer le jeu.', link('Vérifier', () => go('pc'))),
      row('Rapport de bug', 'Met les journaux dans un ZIP sur ton bureau, sans ton nom ni ton dossier personnel. Rien n’est envoyé.', link('Créer', makeReport)),
      CACHE ? row('Shaders gardés', `${size(CACHE)}. Si l’image a des bugs ou des saccades, vide-les : le jeu les refait tout seul.`, link('Vider', clearShaders, true)) : null].filter(Boolean)],
      v.installed ? ['Réglages d’avant', PAST.length ? PAST.slice(0, 8).map((p) => row(p.why, `Avant le changement du ${day(p.at)} à ${new Date(p.at).toLocaleTimeString(I18N.locale(), { hour: '2-digit', minute: '2-digit' })}`, link('Remettre', async () => { if (await call('usePastSettings', p.id)) { Sons.play('ok'); toast('Anciens réglages remis.'); await loadPast(); } }))) : [row('Rien pour l’instant', 'À chaque changement des options du jeu, le launcher garde tes réglages d’avant ici.')]] : null,
      v.oldName ? ['Nom RéRéLab', [row('Nom du programme du jeu', 'Le jeu porte encore son ancien nom dans le Gestionnaire des tâches. Windows te demandera ton accord pour ta carte graphique.', link('Renommer', renameGame))]] : null].filter(Boolean)],
    ['À propos', [['RéRéLab Launcher', [row('Version', S.version, link('Nouveautés', () => go('nouveautes'))), row('Modèle 3D de la voiture', S.carCredit),
      row('Revenir au style de départ', 'Remet le style, les couleurs et le décor. Tes jeux et sauvegardes ne bougent pas.', link('Remettre', () => { Look.reset(); Sons.play('ok'); toast('Style de départ remis.'); renderSettings(); })),
      el('button', { className: 'fine', onclick: () => $('#credits').showModal() }, 'Crédits')]]]],
  ];
}
let menuKey = 'F5', PAST = [], CACHE = null;
async function loadPast() { const r = await dream.call('pastSettings'); PAST = r.value || []; CACHE = (await dream.call('cacheSize')).value ?? null; if (page === 'settings') renderSettings(); }
async function makeReport() { toast('Je prépare le rapport…'); const f = await call('report'); if (f) { Sons.play('ok'); toast(`${f} est sur ton bureau.`); } }
async function clearShaders() {
  if (!await ask('Vider les shaders gardés ?', 'Ils partent dans la corbeille. La prochaine partie sera plus longue à charger, le temps de les refaire. Tes sauvegardes ne bougent pas.', 'Vider')) return;
  if (await call('clearCache')) { Sons.play('ok'); toast('C’est vidé. Lance RéRé Shaders pour les refaire tranquillement.'); } await loadPast(); await load();
}
async function renameGame() {
  toast('Windows va te demander ton accord…'); if (await call('renameGame')) { Sons.play('ok'); toast('Tout porte maintenant le nom RéRéLab.'); } await load();
}
function renderSettings() {
  const box = $('#setlist'), q = plain($('#setsearch').value.trim()), top = box.scrollTop, pages = settingPages(menuKey);
  $('#setver').textContent = `RéRéLab Launcher ${S.version}`;
  $('#setrail').replaceChildren(...pages.map(([l], i) => { const b = el('button', { onclick: () => { setPage = i; $('#setsearch').value = ''; Sons.play('clic'); renderSettings(); box.scrollTop = 0; } }, l); b.setAttribute('aria-pressed', !q && i === setPage); return b; }));
  const groups = (q ? pages : [pages[setPage]]).flatMap((p) => p[1]).map(([l, rows]) => [l, rows.filter((r) => r && (!q || plain(I18N.tr(l) + ' ' + I18N.walk(r).textContent).includes(q)))]).filter(([, r]) => r.length);
  box.replaceChildren(...groups.map(([l, r]) => el('div', { className: 'group' }, el('h3', {}, l), ...r)), ...(groups.length ? [] : [empty('Aucun réglage trouvé', 'Essaie un autre mot, par exemple « musique ».')]));
  box.scrollTop = top;
}
$('#setsearch').oninput = () => renderSettings();
function previewLoading() {
  let v = 0; const end = () => { clearInterval(t); Loader.hide(); }; Loader.show('jeu', { label: 'Fermer l’aperçu', skip: end });
  const t = setInterval(() => { v += .012; Loader.progress(v, v < .15 ? 'moteur' : v < 1 ? 'shaders' : 'pret'); if (v >= 1.05) end(); }, 300);
}
/** Bouton du serveur Discord. L'adresse n'est jamais affichée. */
function discordButton() { const b = $('[data-discord]').cloneNode(true); b.onclick = joinDiscord; return b; }
async function joinDiscord() { Sons.play('ok'); if (await call('open', 'discord')) toast('Discord s’ouvre…'); }
$$('[data-discord]').forEach((b) => (b.onclick = joinDiscord));

// ---------- Style ----------
function renderStyle() {
  const id = Look.now(), [name, , , , when] = Look.LIST[id], f = $('#stfilm'), set = Look.set;
  if (f.getAttribute('src') !== Look.film(id)) f.src = Look.film(id);
  $('#stnom').textContent = name; $('#stquand').textContent = set.mode === 'saisons' ? `Style de saison, ${when.toLowerCase()}.` : 'Style choisi par toi.';
  const put = (k, v) => { Look.change(k, v); dream.call('didStyle'); Sons.play('clic'); renderStyle(); }, press = (b, on) => { b.setAttribute('aria-pressed', on); return b; };
  const pick = el('input', { type: 'color', value: set.perso, oninput: () => { set.fond = 'perso'; Look.change('perso', pick.value); }, onchange: () => renderStyle() }); pick.setAttribute('aria-label', 'Ma couleur');
  const top = $('#stpanel').scrollTop;
  $('#stpanel').replaceChildren(
    el('div', { className: 'group' }, el('h3', {}, 'Style du logo'), row('Suivre les saisons', 'Le logo change de tenue tout seul, à Noël, à Halloween ou en été.', bouton('Suivre les saisons', set.mode === 'saisons', () => { if (set.mode === 'saisons') Look.change('id', id); put('mode', set.mode === 'saisons' ? 'fixe' : 'saisons'); })),
      el('div', { className: 'styles', role: 'group' }, ...Object.entries(Look.LIST).map(([k, s]) => { const b = press(el('button', { onclick: () => { Look.change('id', k); put('mode', 'fixe'); } }, el('img', { src: Look.still(k), alt: '', loading: 'lazy' }), el('strong', {}, s[0]), el('small', {}, s[4])), k === id); b.style.setProperty('--s1', s[1]); return b; }))),
    el('div', { className: 'group' }, el('h3', {}, 'Couleurs'), el('div', { className: 'palettes', role: 'group' }, ...[['vice', 'Vice City', 'Rose, orange, violet et turquoise.'], ['style', 'Celles du logo', 'Elles suivent le style choisi.']].map(([k, l, d]) => { const b = press(el('button', { onclick: () => put('couleurs', k) }, el('i'), el('strong', {}, l), el('small', {}, d)), set.couleurs === k); b.dataset.p = k; b.style.setProperty('--s1', Look.LIST[id][1]); b.style.setProperty('--s2', Look.LIST[id][2]); return b; }))),
    el('div', { className: 'group' }, el('h3', {}, 'Couleur du fond'), el('div', { className: 'fonds', role: 'group' }, ...Look.FONDS.map(([k, l, c]) => { const b = press(el('button', { onclick: () => put('fond', k) }, el('i'), l), set.fond === k); b.style.setProperty('--c', c); return b; }), (() => { const l = el('label', { className: set.fond === 'perso' ? 'actif' : '' }, pick, 'Ma couleur'); return l; })())),
    el('div', { className: 'group' }, el('h3', {}, 'Ambiance'), row('Décor animé', Look.LIST[id][3] ? 'Neige, confettis, pétales ou feuilles selon le style.' : 'Le style Classique n’en a pas.', bouton('Décor animé', set.decor, () => put('decor', !set.decor)))));
  $('#stpanel').scrollTop = top;
}

const RENDER = { style: renderStyle, home: () => { renderHome(); renderServer(); }, mods: renderMods, vehicles: renderVehicles, graphics: renderGraphics, pc: renderPc, settings: () => { renderSettings(); loadPast.once ||= loadPast(); }, shaders: renderShaders, vi: renderOptions, profile: () => renderProfile(), pad: renderPad, account: renderAccount, videos: renderVideos, menu: renderMenu, trophees: renderTrophies, nouveautes: renderNews };
$$('#padkind button').forEach((b) => (b.onclick = () => { Pad.kind = b.dataset.kind; localStorage.setItem('manette', Pad.kind); Pad.sel = null; Sons.play('clic'); renderPad(); }));

async function loadImages() { const r = await dream.call('loadImages'); Loader.images(r.value || []); }
async function viImage() {
  const r = await dream.call('viImage'), v = typeof r.value === 'string' ? r.value : '', b = document.body.classList;
  b.toggle('scenevi', v === 'decor'); b.toggle('affichevi', v === 'affiche');
  if (v === 'decor' && !$('#art img')) $('#art').append(el('img', { src: '../assets/chargement/couple.webp', alt: '' }));
  Scene.custom(r.value || null);
}
function showSound(c) { Sons.config(c); const m = $('#mute'); m.setAttribute('aria-pressed', !c.on); m.setAttribute('aria-label', c.on ? 'Couper le son' : 'Remettre le son'); }
async function setSound(k, v) { const c = await call('setSound', k, v); if (c) { S.sound = c; showSound(c); } if (page === 'settings') renderSettings(); }
/** Rend la mémoire vidéo du décor 3D et des flocons : le jeu en a plus besoin que nous. */
function freeGpu() {
  const c = $('#scene'); try { (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
  for (const x of [c, $('#decor')]) x.width = x.height = 1;
}
/** Les langues : un bouton avec drapeau par langue. */
function flags() {
  return el('div', { className: 'langues', role: 'group' }, ...I18N.LIST.map(([k, name]) => { const b = el('button', { innerHTML: I18N.flag(k), onclick: () => speak(k) }, el('span', {}, name)); b.setAttribute('translate', 'no'); b.lang = k; b.setAttribute('aria-pressed', k === I18N.lang); return b; }));
}
async function speak(k) {
  if (k === I18N.lang) return langMenu(false);
  Sons.play('ok'); if ((await dream.call('setOption', 'lang', k)).error) return;
  localStorage.setItem('langue', k); document.body.classList.add('change'); setTimeout(again, 220);
}
function showFlag() { const b = $('#langbtn'); if (!b.firstChild) b.innerHTML = I18N.flag(I18N.lang) + `<span translate="no">${I18N.lang.toUpperCase()}</span>`; }
function langMenu(on) {
  $('#langmenu')?.remove(); $('#langbtn').setAttribute('aria-expanded', !!on); if (!on) return;
  const m = flags(), r = $('#langbtn').getBoundingClientRect(); m.id = 'langmenu'; m.style.top = `${r.bottom + 8}px`; m.style.right = `${innerWidth - r.right}px`; document.body.append(m); (m.querySelector('[aria-pressed=true]') || m.firstChild).focus({ focusVisible: false });
}
$('#langbtn').onclick = (e) => { e.stopPropagation(); Sons.play('clic'); langMenu(!$('#langmenu')); };
addEventListener('click', (e) => { if ($('#langmenu') && !$('#langmenu').contains(e.target)) langMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#langmenu')) { e.preventDefault(); e.stopPropagation(); langMenu(false); $('#langbtn').focus(); } }, true);
function comeBack() { try { const r = JSON.parse(sessionStorage.getItem('retour') || 'null'); sessionStorage.removeItem('retour'); if (r && r[0] !== 'home' && RENDER[r[0]]) { setPage = r[1] || 0; go(r[0]); } } catch {} }
/** Recharge la page là où l'on était, sans l'écran d'ouverture. */
function again() { try { sessionStorage.setItem('retour', JSON.stringify([page, setPage])); } catch {} location.hash = 'sans'; dream.call('again'); }
async function load() { S = await call('state'); if (S.lang !== I18N.lang) { localStorage.setItem('langue', S.lang); return again(); } showFlag(); Scene.mode(S.engine?.running ? 'light' : S.effects); document.body.dataset.effects = S.effects; showSound(S.sound); document.body.dataset.streamer = !!S.streamer; showAccount(); RENDER[page](); }
const trail = [];  // pages d’où l’on vient, pour le bouton Retour
function back() { go(trail.pop() || 'home', true); }
function go(p, returning) {
  if (p === 'home') trail.length = 0; else if (!returning && p !== page && page !== 'home') trail.push(page);
  $('#back').hidden = p === 'home';
  if (page === 'videos' && p !== page) stopVideo();
  if (p !== page) loadPast.once = null;
  page = p; document.body.dataset.page = p;
  $$('main section').forEach((s) => (s.hidden = s.id !== p));
  Scene.refresh(); if (S) RENDER[p]();
}
$('#back').onclick = () => { Sons.play('clic'); back(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && page !== 'home' && !document.querySelector('dialog[open]') && !/^(INPUT|SELECT)$/.test(e.target.tagName)) back(); });
addEventListener('mouseup', (e) => { if (e.button === 3 && page !== 'home' && !(page === 'pad' && Pad.kind === 'clavier')) back(); });
async function pick(kind) {
  const r = await call({ game: 'pickGame', fivem: 'pickFiveM', resources: 'pickResources', old: 'pickOld' }[kind]);
  if (!r) return;
  if (kind === 'game' && !r.ok) return toast(REASONS[r.reason], true);
  toast('Dossier enregistré.'); await load();
}
async function detect() {
  const g = await call('detectGame'); if (!g) return;
  if (!g.length) toast('GTA V n’a pas été trouvé. Choisis son dossier.', true);
  else toast(g.length > 1 ? `${g.length} installations trouvées.` : 'GTA V trouvé.');
  await load();
}
async function install(kind, paths) {
  for (const p of paths) {
    toast('Installation en cours…');
    const r = await call(kind === 'mod' ? 'installMod' : 'installVehicle', p);
    if (!r) break;
    toast(`Installé : ${r.join(', ')}`);
  }
  RENDER[page]();
}

$$('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
// « Mon jeu » cherche GTA 6 tout de suite s'il n'est pas encore trouvé.
$('#monjeu').onclick = () => { go('profile'); if (!E().gameOk) hunt(); };
$$('.games [data-game]').forEach((b) => (b.onclick = () => { game = b.dataset.game; dream.call('setTab', game); Sons.ambiance(game === 'vi' ? 'musique' : 'course'); RENDER.home(); if (game === 'vi') load(); }));
$$('[data-win]').forEach((b) => (b.onclick = () => call(b.dataset.win)));
$$('[data-pick]').forEach((b) => (b.onclick = () => pick(b.dataset.pick)));
$$('[data-open]').forEach((b) => (b.onclick = () => call('open', b.dataset.open)));
$$('[data-add]').forEach((b) => (b.onclick = async () => { const f = await call('pickPackage', b.dataset.add); if (f && f.length) install(b.dataset.add, f); }));
$('#gfxback').onclick = async () => { if (await call('restoreGraphics')) toast('Anciens réglages remis.'); renderGraphics(); };
$('#copy').onclick = async () => { if (await call('copyEnsure')) toast('Ligne copiée.'); };
$('#play').onclick = async () => {
  if (game === 'vi') {
    const v = E();
    if (!v.installed && !v.source && v.gameOk) {
      if (await ask('Il manque le moteur', 'GTA 6 est bien trouvé. Pour le lancer, il faut aussi le dossier de RéRé Engine. Il n’est pas fourni avec le launcher.', 'J’ai déjà les fichiers')) pick('old');
      return;
    }
    if (!v.installed && v.source) return void installVi();
    if (v.running) {
      if (!await ask('Arrêter le jeu ?', 'Ce qui n’est pas sauvegardé sera perdu.', 'Arrêter')) return;
      E().stopping = true; renderVi();
      if (await call('stopVi')) toast('Le jeu est arrêté.');
      return void load();
    }
    if (!v.gameOk) { go('profile'); return void hunt(); }
    return playVi();
  }
  if (!S.game.ok) return pick('game');
  const b = $('#play'); b.disabled = true;
  if (await call('play')) { Sons.stop(2.5); Scene.launch(); toast('FiveM se lance…'); }
  setTimeout(() => page === 'home' && renderHome(), 4000);
};
const DLSS = { native: 'Native', 'ultra quality': 'Ultra qualité', quality: 'Qualité', balanced: 'Équilibré', performance: 'Performance' };
async function playVi(clean, ready) {
  if (page !== 'home' || game !== 'vi') { game = 'vi'; go('home'); }
  $('#play').disabled = true;
  if (!clean && !ready && (await call('shadersDue')) && (playAfter = true) && ((await call('prepareShaders')) || (playAfter = false))) { await load(); bigShaders(); return void watchShaders(); }
    const r = await call('playVi', !!clean); if (r) { Sons.stop(2.5); if (r.loading) watchLoading(); else Scene.launch(); if (!r.loading || !r.saved) toast(r.saved ? 'Partie sauvegardée. GTA 6 se lance…' : 'GTA 6 se lance, mais la copie de ta partie a échoué.', !r.saved); if (r.lower) toast(`Le mode « ${DLSS[r.lower.from]} » dépasse la mémoire de ta carte : je lance en « ${DLSS[r.lower.to]} » pour rester fluide.`); }
  return load();
}
/** Ouvert depuis le raccourci « Jouer à GTA 6 » : on lance dès que tout est prêt. */
async function directPlay() {
  directPlay.on = true;
  while (!S) await new Promise((r) => setTimeout(r, 100));
  const v = E(); game = 'vi'; go('home');
  if (v.installed && !v.running && v.gameOk && !v.installing) await playVi();
}

$('#sgo').onclick = async () => {
  if (busy()) await call('stopShaders'); else if (!await call('prepareShaders')) return;
  await load(); if (busy()) bigShaders(); watchShaders();
};
$('#slog').onclick = () => call('open', 'shaderLog');
$('#credfolder').onclick = () => call('open', 'engine');
$('#visearch').oninput = () => renderOptions();
$('#hgo').onclick = () => (hunting ? call('stopSearch') : hunt());
async function pickVi() {
  const c = await call('pickGameVi'); if (!c) return;
  S = (await call('state')) || S; Sons.play('ok'); toast('OK, c’est le bon fichier');
  if (page === 'profile') renderProfile(); else renderHome();
}
$('#hpick').onclick = pickVi;

$('#majbtn').onclick = installUpdate;
$('#mute').onclick = () => setSound('on', !S.sound.on);

let gitKind;
$$('[data-git]').forEach((b) => (b.onclick = () => { gitKind = b.dataset.git; $('#giturl').value = ''; $('#git').returnValue = ''; $('#git').showModal(); }));
$('#giturl').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#gitok').click(); } };
$('#git').onclose = async () => {
  const u = $('#giturl').value.trim(); if ($('#git').returnValue !== 'ok' || !u) return;
  toast('Téléchargement en cours…');
  const r = await call('installGithub', gitKind, u);
  if (r) toast(`Installé : ${r.join(', ')}`);
  RENDER[page]();
};
const dropKind = () => ({ mods: 'mod', vehicles: 'vehicle', menu: E()?.installed && 'jeu' }[page]);
let depth = 0;
addEventListener('dragenter', (e) => { e.preventDefault(); if (dropKind()) { depth++; $('#drop').hidden = false; } });
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('#drop').hidden = true; } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault(); depth = 0; $('#drop').hidden = true;
  const files = [...e.dataTransfer.files].map((f) => dream.pathOf(f)).filter(Boolean);
  if (dropKind() === 'jeu') addGameMods(files); else if (dropKind()) install(dropKind(), files);
});

/** Écran d'ouverture : le logo 3D tourne pendant que le launcher charge. Un clic ou une touche le passe. */
const Intro = (() => {
  const box = $('#intro'), bar = box.querySelector('.jauge i'), t0 = performance.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gone = false; box.classList.toggle('calme', calm); if (calm) { const v = box.querySelector('video'); v.autoplay = false; v.addEventListener('loadeddata', () => (v.currentTime = 9), { once: true }); }
  if (!Look.set.ouverture || location.hash === '#sans') setTimeout(() => leave());
  const leave = () => {
    if (gone) return; gone = true;
    // Le grand logo rejoint celui de l'en-tête.
    const a = box.querySelector('.logo').getBoundingClientRect(), b = $('.brand img').getBoundingClientRect();
    if (a.width && b.width) box.style.setProperty('--vers', `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.y + b.height / 2 - a.y - a.height / 2}px) scale(${b.width * 1.5 / a.width})`);
    box.classList.add('fin'); setTimeout(() => box.remove(), calm ? 0 : 720);
  };
  const step = (v, text) => { bar.style.transform = `scaleX(${v})`; if (text) $('#introtext') && ($('#introtext').textContent = text); };
  box.onclick = leave; addEventListener('keydown', leave, { once: true });
  return { step, end() { const rest = calm ? 0 : Math.max(260, 2650 - (performance.now() - t0)); setTimeout(() => step(1, 'C’est prêt'), rest - 260); setTimeout(leave, rest); } };
})();
(async () => {
  // D'abord l'écran, ensuite le reste : le décor 3D se prépare quand tout est déjà utilisable.
  const art = viImage(); Intro.step(.25, 'Ouverture'); await load(); game = S.tab; Intro.step(.55, 'Chargement de tes réglages'); go('home'); comeBack(); await art;
  document.documentElement.dataset.pret = Math.round(performance.now());
  if (E().installed) dream.call('gameStatus').then((g) => { if (g.value && page === 'home' && game === 'vi') { Object.assign(E(), g.value); renderVi(); } });
  // Le décor 3D se prépare derrière l'écran d'ouverture. Trop long : on entre quand même, il apparaîtra ensuite.
  Intro.step(.75, 'Préparation du décor'); window.__decor = 1; Scene.wake();
  const until = performance.now() + 2500, needs = game === 'rp' && S.effects !== 'light';
  (function wait() { if (needs && !Scene.ready && !Scene.dead && performance.now() < until) return setTimeout(wait, 60); Intro.end(); })();
  loadImages(); setTimeout(startNews, 900); setTimeout(checkTrophies, 3500); setInterval(checkTrophies, 45000);
  // Après la mise à jour, un seul accord Windows suffit pour que le jeu porte aussi le nom RéRéLab.
  if (E().oldName && !localStorage.getItem('nomjeu')) setTimeout(async () => {
    if (document.querySelector('dialog[open]') || E().running) return; localStorage.setItem('nomjeu', '1');
    if (await ask('Dernière étape : le nom du jeu', 'Le programme du jeu va s’appeler RereLab GTA6. Windows te demandera ton accord pour ta carte graphique. Tes shaders et tes sauvegardes restent en place.', 'Continuer')) renameGame();
  }, 4500);
  if (S.game.reason === 'none') { await call('detectGame'); await load(); } if (busy()) watchShaders();
  // Le jeu peut s'ouvrir ou se fermer sans passer par ce bouton.
  setInterval(async () => {
    if (page !== 'home' || game !== 'vi' || document.hidden || !E().installed || E().stopping || E().installing) return;
    const g = await dream.call('gameStatus'); if (g.value && page === 'home' && game === 'vi') { Object.assign(E(), g.value); renderVi(); }
  }, 2500);
  setInterval(() => page === 'home' && !document.hidden && renderServer(), 60000); })();
