'use strict';
// Affiche « Joue à … » sur le profil Discord pendant la partie. Tout passe par l'application Discord de ce PC : rien n'est envoyé ailleurs.
const net = require('net');
const PIPE = (i) => (process.platform === 'win32' ? `\\\\?\\pipe\\discord-ipc-${i}` : `${process.env.DREAM_DISCORD_IPC || '/tmp/discord-ipc-'}${i}`);
const frame = (op, o) => { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); };

/** Ouvre la liaison avec l'application Discord. Rend null si elle est fermée ou si elle refuse. */
function open(clientId, i = 0) {
  if (i > 9) return Promise.resolve(null);
  return new Promise((ok) => {
    const s = net.connect(PIPE(i)); let buf = Buffer.alloc(0), ready = false;
    const fail = (next) => { clearTimeout(t); s.destroy(); ok(next ? open(clientId, i + 1) : null); }, t = setTimeout(() => fail(false), 6000);
    s.on('error', () => { if (!ready) fail(true); });
    s.on('connect', () => s.write(frame(0, { v: 1, client_id: clientId })));
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8) {
        const op = buf.readUInt32LE(0), n = buf.readUInt32LE(4); if (n > 1e6) return s.destroy(); if (buf.length < 8 + n) return;
        let m = {}; try { m = JSON.parse(buf.subarray(8, 8 + n)); } catch { /* message illisible */ } buf = buf.subarray(8 + n);
        if (op === 3) s.write(frame(4, m)); // Discord vérifie que le launcher répond
        else if (op === 2) { s.why = m.message || 'refus'; if (!ready) fail(false); else s.destroy(); }
        else if (m.evt === 'READY' && !ready) { ready = true; clearTimeout(t); ok(s); }
        else if (m.evt === 'ERROR') s.why = m.data?.message || 'erreur';
      }
    });
  });
}
let link = null, wanted = null, timer = null, state = 'off';
async function push() {
  clearTimeout(timer); const w = wanted; if (!w) return;
  if (!link || link.destroyed) { link = await open(w.clientId); if (wanted !== w) { if (!wanted) stop(); return; } }
  if (link) {
    link.write(frame(1, { cmd: 'SET_ACTIVITY', nonce: String(Date.now()), args: { pid: w.pid, activity: { type: 0, details: w.details, state: w.state, timestamps: { start: w.since }, instance: false } } }));
    state = 'on';
  } else state = 'closed';
  timer = setTimeout(push, link ? 60000 : 20000); timer.unref?.(); // Discord peut être ouvert ou relancé pendant la partie
}
/** Commence à afficher la partie. Discord y met tout seul le nom et le logo de l'application. */
function start(o) { wanted = { pid: process.pid, details: 'GTA 6', state: 'Mode histoire', since: Date.now(), ...o }; return push(); }
/** Efface l'affichage : fermer la liaison suffit, Discord retire la partie tout seul. */
function stop() { wanted = null; clearTimeout(timer); state = 'off'; const s = link; link = null; s?.destroy(); }
module.exports = { start, stop, state: () => state, _: { frame } };
