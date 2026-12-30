'use strict';
const p = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), level = ['bronze', 'argent', 'or', 'platine'].includes(p.get('level')) ? p.get('level') : 'bronze';
$('t').className = level; $('i').src = `../assets/trophees/${level}.webp`; $('n').textContent = p.get('name'); $('h').textContent = p.get('how');
$('l').textContent = p.get('back') ? 'Bon retour' : { bronze: 'Trophée Bronze', argent: 'Trophée Argent', or: 'Trophée Or', platine: 'Trophée Platine' }[level];
const got = Number(p.get('got')), of = Number(p.get('of'));
if (got > 0 && of >= got) { // où tu en es sur les 55
  $('p').hidden = false; $('p').querySelector('em').textContent = `${got} sur ${of}`; const b = $('p').querySelector('s');
  b.style.setProperty('--d', `${Math.max(0, got - 1) / of * 100}%`); b.style.setProperty('--a', `${got / of * 100}%`);
}
if (['or', 'platine'].includes(level) && !p.get('back') && !matchMedia('(prefers-reduced-motion:reduce)').matches) { // confettis
  const c = $('c'), x = c.getContext('2d'), r = devicePixelRatio, W = innerWidth, H = innerHeight; c.width = W * r; c.height = H * r; x.scale(r, r);
  const col = level === 'or' ? ['#ffc13d', '#fff0c2', '#ff9a4d', '#ff3d97'] : ['#35d6e8', '#ffffff', '#8b5cff', '#ff3d97'];
  const all = Array.from({ length: level === 'or' ? 46 : 80 }, (_, i) => { const a = -Math.PI * Math.random(), f = 120 + Math.random() * 260; return { x: W - 420, y: 90, vx: Math.cos(a) * f + 60, vy: Math.sin(a) * f * .8, r: Math.random() * 6, w: 5 + Math.random() * 5, k: col[i % 4] }; });
  let t0 = 0, last = 0; requestAnimationFrame(function draw(t) {
    t0 ||= t; const age = (t - t0) / 1000 - .55, dt = Math.min(.04, (t - last) / 1000); last = t; x.clearRect(0, 0, W, H); if (age > 3) return;
    if (age > 0) for (const q of all) { q.vy += 260 * dt; q.vx *= .985; q.x += q.vx * dt; q.y += q.vy * dt; q.r += 6 * dt; x.save(); x.globalAlpha = Math.max(0, Math.min(1, (3 - age) / 1)); x.translate(q.x, q.y); x.rotate(q.r); x.scale(1, Math.cos(q.r * 2)); x.fillStyle = q.k; x.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); x.restore(); }
    requestAnimationFrame(draw);
  });
}
const v = Math.min(1, Number(p.get('son')) || 0);
if (v) { // petit carillon qui monte, plus riche pour les grands trophées
  const c = new AudioContext(), out = c.createGain(); out.gain.value = .16 * v; out.connect(c.destination);
  ({ bronze: [659, 988], argent: [659, 880, 1319], or: [523, 659, 784, 1047], platine: [523, 659, 784, 1047, 1319, 1568] })[level].forEach((f, i) => [1, 2.01].forEach((k, j) => {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .3 + i * .1; o.type = 'sine'; o.frequency.value = f * k;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(j ? .25 : .9, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + 1.3); o.connect(g).connect(out); o.start(t); o.stop(t + 1.4);
  }));
}
