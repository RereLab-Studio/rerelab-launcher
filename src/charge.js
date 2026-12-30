'use strict';
/**
 * Lit le journal du jeu pendant son démarrage, pour l'écran de chargement.
 * Le moteur y écrit combien de shaders sont en file, combien il en reste, et quand la file est vide.
 */
const fsp = require('fs/promises');

/** Met à jour l'état avec un morceau de journal. */
function read(s, text) {
  for (const line of text.split('\n')) {
    let m;
    if (/pipelines: those of the title's creations/.test(line) && (m = line.match(/\bqueued=(\d+)/))) { s.total = Math.max(s.total, Number(m[1])); s.step = 'shaders'; }
    else if ((m = line.match(/without a host pipeline \((\d+) being made\)/))) {
      const left = Number(m[1]);
      if (s.step !== 'pret') { if (left > s.total) s.total = left; if (s.total) s.done = Math.max(s.done, s.total - left); if (left) s.step = 'shaders'; }
    } else if (/startup queue drained|render phases are built/.test(line)) { s.done = s.total; s.step = 'pret'; }
    else if (s.step === 'moteur' && /swap chain: presenting/.test(line)) s.step = 'image';
  }
  return s;
}

/** Suit le journal jusqu'à ce que le jeu soit prêt, ou qu'il n'avance plus. */
function watch(file, { stall = 60000, silence = 30000, every = 400, max = 45 * 60000 } = {}) {
  const s = { step: 'moteur', done: 0, total: 0 }, t0 = Date.now();
  let at = 0, rest = '', moved = t0, last = '', busy = false, over = false;
  const tick = async () => {
    if (busy || over) return; busy = true;
    let f;
    try {
      f = await fsp.open(file, 'r');
      const { size } = await f.stat(), n = Math.min(size - at, 4 << 20);
      if (n > 0) {
        const b = Buffer.alloc(n), { bytesRead } = await f.read(b, 0, n, at); at += bytesRead;
        const cut = b.subarray(0, bytesRead).lastIndexOf(10) + 1;  // lignes entières seulement
        if (cut) { read(s, rest + b.toString('utf8', 0, cut)); rest = b.toString('utf8', cut, bytesRead); } else rest += b.toString('utf8', 0, bytesRead);
      }
    } catch { /* journal pas encore là */ } finally { await f?.close().catch(() => {}); busy = false; }
    const now = `${s.step}${s.done}`; if (now !== last) { last = now; moved = Date.now(); }
    if (s.step === 'pret' || Date.now() - moved > (s.total ? stall : silence) || Date.now() - t0 > max) stop();
  };
  const timer = setInterval(tick, every);
  const stop = () => { over = true; clearInterval(timer); };
  return { status: () => ({ ...s, ms: Date.now() - t0, over }), stop };
}
module.exports = { read, watch };
