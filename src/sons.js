'use strict';
/** Sons et effets du launcher. Rien ne joue si le son est coupé ou si la fenêtre est cachée. */
const Sons = (() => {
  let ctx, out, begin = 0, on = true, vol = 0.6, amb = null, want = 0, lastHover = 0;
  const cache = {};
  const ready = () => {
    if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination); }
    out.gain.value = vol * vol;
    if (ctx.state === 'suspended') ctx.resume();
    return on && vol > 0 && !document.hidden;
  };
  function tone(type, from, to, len, gain, at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  let noiseBuf;
  function noise(from, to, len, gain, at = 0) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, len + 0.02);
  }
  const FX = {
    clic: () => { tone('triangle', 1500, 520, 0.05, 0.28); noise(5200, 2600, 0.035, 0.12); },
    page: () => { noise(700, 4200, 0.16, 0.2); tone('sine', 420, 760, 0.1, 0.12); },
    grand: () => { tone('sine', 150, 42, 0.42, 0.8); noise(400, 5200, 0.34, 0.3); tone('sawtooth', 220, 880, 0.24, 0.07); },
    survol: () => tone('sine', 2100, 1800, 0.022, 0.045),
    ok: () => { tone('sine', 660, 660, 0.13, 0.2); tone('sine', 990, 990, 0.26, 0.2, 0.09); },
    non: () => { tone('square', 190, 150, 0.12, 0.09); tone('square', 150, 110, 0.18, 0.09, 0.11); },
  };
  const play = (n) => { if (ready()) FX[n](); };
  function stop(fade = 0.5) {
    want++;
    if (!amb) return;
    const { s, g } = amb, t = ctx.currentTime; amb = null;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + 0.05);
  }
  /** Ambiance d'un onglet : la course pour DreamRP, 30 secondes de musique pour GTA 6. */
  async function ambiance(kind) {
    stop(0.35);
    if (!ready()) return;
    const mine = want;
    if (!cache[kind]) {
      const r = await dream.call('sound', kind);
      if (!r.value) return;
      const b = new Uint8Array(r.value);
      try { cache[kind] = await ctx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } catch { return void (kind === 'musique' && toast('Cette musique ne peut pas être lue. Choisis un autre fichier.', true)); }
    }
    if (mine !== want || !ready()) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), d = cache[kind].duration, t = ctx.currentTime;
    const from = kind === 'musique' ? Math.max(0, Math.min(begin, d - 30)) : 0, len = Math.min(d - from, 30);
    // La musique monte doucement, passe son meilleur moment, puis s'éteint doucement.
    const [up, down] = kind === 'musique' ? [Math.min(3, len / 4), Math.min(5, len / 3)] : [0.05, 0.05];
    s.buffer = cache[kind]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75, t + up);
    g.gain.setValueAtTime(0.75, t + len - down); g.gain.linearRampToValueAtTime(0.0001, t + len);
    s.connect(g).connect(out); s.start(t, from, len); amb = { s, g, kind }; s.onended = () => { if (amb?.s === s) amb = null; };
  }
  function config(c) { on = c.on; vol = c.volume; begin = c.music ? c.start || 0 : 0; if (out) out.gain.value = vol * vol; if (!on || !vol) stop(0.1); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(0.3); });

  // Effets visuels au clic : un éclat incliné dans le bouton et des traits de lumière autour.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function burst(x, y, big) {
    if (calm.matches || document.body.dataset.effects === 'light') return;
    const box = document.createElement('div'); box.className = big ? 'eclat grand' : 'eclat'; box.style.left = `${x}px`; box.style.top = `${y}px`;
    for (let i = 0, n = big ? 14 : 7; i < n; i++) { const r = document.createElement('i'); r.style.setProperty('--a', `${(360 / n) * i + Math.random() * 18}deg`); r.style.setProperty('--d', `${(big ? 90 : 34) + Math.random() * (big ? 70 : 18)}px`); if (i % 4 === 1) r.className = 'r'; box.append(r); }
    document.body.append(box); setTimeout(() => box.remove(), 700);
  }
  const target = (e) => e.target.closest?.('button:not(:disabled)');
  addEventListener('click', (e) => {
    const b = target(e); if (!b || b.closest('.win')) return;
    const big = b.classList.contains('big');
    if (!b.closest('.games')) play(big ? 'grand' : b.closest('nav,.dock,.rail') ? 'page' : 'clic');
    const r = b.getBoundingClientRect(), mouse = e.clientX || e.clientY;
    burst(mouse ? e.clientX : r.left + r.width / 2, mouse ? e.clientY : r.top + r.height / 2, big);
    if (!calm.matches && b.matches('.tag,.dock button,.presets button,.modes button')) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 450); }
  }, true);
  let over = null;
  addEventListener('pointerover', (e) => { const b = target(e); if (b === over) return; over = b; if (b && ctx && performance.now() - lastHover > 70) { lastHover = performance.now(); play('survol'); } });
  return { play, stop, ambiance, config, forget: (k) => delete cache[k], length: () => cache.musique?.duration || 0, playing: () => amb?.kind || null, state: () => ({ on, vol, ctx: ctx?.state }) };
})();
