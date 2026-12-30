'use strict';
// Page Vidéos : les lecteurs officiels de YouTube, chargés seulement quand on clique.
const TRAILERS = [
  { id: 'QdBZY2fkU-0', name: 'Trailer 1', info: 'Décembre 2023', time: '1:31' },
  { id: 'VQRLujxTm3c', name: 'Trailer 2', info: '6 mai 2025', time: '2:47' },
  { id: 'tJbzMqJGH4k', name: 'An Extended Look', info: '27 août 2026, gameplay officiel sur PS5', time: '26 min' },
  { id: 'rz1B4B2yBZY', name: 'Launch Trailer', info: '15 octobre 2026', time: '1:30' },
  { id: '_yl5ELcmugI', name: 'Out Now', info: '10 novembre 2026', time: '0:30' },
];
const GAMEPLAY = [
  { id: 'vAIbb6_H1iU', name: 'Je découvre GTA 6', info: 'Let’s play français nº 1' },
  { id: 'LKjTp1DE3E8', name: 'Un goût de paradis', info: 'Let’s play français nº 1' },
  { id: 'tgn9PQSjTHs', name: '1 h de gameplay', info: 'En français' },
  { id: 'roWA-IaDx80', name: 'Welcome to Vice City', info: 'En français, prologue et chapitre 1' },
  { id: 'R45Sqqv7kRw', name: 'Le début du jeu en 4K', info: 'PS5 Pro, sans commentaire' },
  { id: 'ou4vff0wxhM', name: 'Chapitre 1 complet', info: 'Sans commentaire' },
];
const Videos = { now: TRAILERS.at(-2), mine: [] };
try { Videos.mine = JSON.parse(localStorage.getItem('videos')) || []; } catch {}
const youtubeId = (s) => /(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})(?![\w-])/.exec(s)?.[1];
const thumb = (v, size) => el('img', { src: `https://i.ytimg.com/vi/${v.id}/${size}.jpg`, alt: '', loading: 'lazy', draggable: false, onerror: (e) => e.target.remove() });

function stopVideo() { $('#vplayer iframe')?.remove(); document.body.classList.remove('lecture'); }
function showVideo(v, play) {
  stopVideo(); Videos.now = v;
  $('#vname').textContent = v.name; $('#vinfo').textContent = v.info;
  if (play) {
    Sons.stop(0.4); document.body.classList.add('lecture');
    $('#vplayer').replaceChildren(el('iframe', { src: `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1`, allow: 'autoplay; fullscreen; encrypted-media', allowFullscreen: true, title: v.name }));
  } else {
    const b = el('button', { className: 'lire', onclick: () => showVideo(v, true) }, Object.assign(thumb(v, 'hqdefault'), { className: 'affiche' }), el('img', { src: '../assets/icones/video.webp', alt: '', className: 'go' }));
    b.setAttribute('aria-label', `Lire ${v.name}`); $('#vplayer').replaceChildren(b);
  }
  $$('#vlist [data-video]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.video === v.id));
}
function renderVideos() {
  const item = (v, i, own) => {
    const b = el('button', { className: 'vid', onclick: () => { Sons.play('clic'); showVideo(v, true); } }, el('span', { className: 'vig' }, thumb(v, 'mqdefault'), v.time ? el('em', {}, v.time) : null), el('span', { className: 'txt' }, el('strong', {}, v.name), el('small', {}, v.info)));
    b.dataset.video = v.id;
    return own ? el('div', { className: 'mavid' }, b, link('Enlever', () => { Videos.mine.splice(i, 1); keepVideos(); })) : b;
  };
  const input = el('input', { placeholder: 'Colle un lien YouTube', spellcheck: false }); input.setAttribute('aria-label', 'Lien YouTube');
  const add = el('form', { className: 'vadd', onsubmit: async (e) => {
    e.preventDefault(); const id = youtubeId(input.value); if (!id) return toast('Ce n’est pas un lien de vidéo YouTube.', true);
    if (Videos.mine.some((v) => v.id === id)) return toast('Cette vidéo est déjà dans ta liste.');
    const t = await call('videoTitle', id); if (!t) return;
    Videos.mine.push({ id, name: t.name, info: t.by }); keepVideos(); Sons.play('ok'); toast('Vidéo ajoutée.');
  } }, input, el('button', { className: 'link' }, 'Ajouter'));
  const group = (title, ...kids) => el('div', {}, el('h3', {}, title), ...kids);
  $('#vlist').replaceChildren(group('Trailers GTA 6', ...TRAILERS.map((v) => item(v))), group('Gameplay', ...GAMEPLAY.map((v) => item(v))), group('Mes vidéos', ...Videos.mine.map((v, i) => item(v, i, true)), add));
  if (!$('#vplayer iframe')) showVideo(Videos.now);
}
function keepVideos() { localStorage.setItem('videos', JSON.stringify(Videos.mine)); renderVideos(); }
document.getElementById('vopen').onclick = () => { stopVideo(); showVideo(Videos.now); call('openVideo', Videos.now.id); };

// L'affiche de l'accueil suit doucement la souris.
let glide = 0;
addEventListener('pointermove', (e) => {
  if (page !== 'home' || glide || S?.effects === 'light') return;
  glide = requestAnimationFrame(() => { glide = 0; const s = document.body.style; s.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); s.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3)); });
}, { passive: true });
