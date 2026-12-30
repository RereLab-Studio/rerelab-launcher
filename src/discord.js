'use strict';
// Connexion Discord : la page s'ouvre dans le navigateur, le launcher ne voit jamais le mot de passe.
// Il lit seulement le nom et la photo, puis rend l'accès à Discord : aucun jeton n'est gardé.
const http = require('http');
const crypto = require('crypto');
const { UserError } = require('./lib');
const PORT = 47831, REDIRECT = `http://127.0.0.1:${PORT}/discord`;
const b64 = (b) => b.toString('base64url');
const page = (title, text) => `<!doctype html><html lang="fr"><meta charset="utf-8"><title>RéRéLab</title><body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 50% 40%,#2a1048,#07040d 60%);color:#fff;font:18px system-ui"><h1 style="font-size:40px;margin:0 0 12px">${title}</h1><p style="margin:0;color:#cfc8dc">${text}</p></body></html>`;
let current = null;
const stop = () => current?.(new UserError('Connexion annulée.'));

/** Attend le retour de Discord sur ce PC et rend le code reçu. */
function waitCode(state, ms, opened) {
  return new Promise((ok, no) => {
    let timer;
    const end = (f, v) => { if (!current) return; current = null; clearTimeout(timer); srv.close(); srv.closeAllConnections?.(); f(v); };
    const srv = http.createServer((q, r) => {
      const u = new URL(q.url, REDIRECT), send = (code, t, x) => { r.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' }); r.end(page(t, x)); };
      if (u.pathname !== '/discord') return send(404, 'Page introuvable', '');
      if (u.searchParams.get('state') !== state) return send(400, 'Lien périmé', 'Relance la connexion depuis le launcher.');
      const code = u.searchParams.get('code');
      if (code) { send(200, 'C’est bon !', 'Tu peux fermer cette page et revenir dans RéRéLab.'); setTimeout(() => end(ok, code), 150); }
      else { send(200, 'Connexion annulée', 'Tu peux fermer cette page.'); setTimeout(() => end(no, new UserError('Connexion annulée.')), 150); }
    });
    current = (e) => end(no, e);
    srv.once('error', () => end(no, new UserError('Le launcher ne peut pas recevoir la réponse de Discord. Redémarre-le, puis réessaie.')));
    srv.listen(PORT, '127.0.0.1', () => { opened().catch((e) => end(no, e)); });
    timer = setTimeout(() => end(no, new UserError('Discord n’a pas répondu à temps. Réessaie.')), ms);
  });
}
async function login({ clientId, open, fetch, site = 'https://discord.com', cdn = 'https://cdn.discordapp.com', wait = 300000 }) {
  if (!/^\d{17,20}$/.test(clientId || '')) throw new UserError('Il manque l’identifiant de ton application Discord.');
  stop();
  const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(18)), signal = () => AbortSignal.timeout(15000);
  const ask = `${site}/oauth2/authorize?${new URLSearchParams({ client_id: clientId, response_type: 'code', scope: 'identify', redirect_uri: REDIRECT, state, code_challenge_method: 'S256', code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()) })}`;
  const code = await waitCode(state, wait, () => open(ask));
  const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString(), signal: signal() });
  let me, avatar = null;
  try {
    const t = await fetch(`${site}/api/v10/oauth2/token`, form({ client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: verifier }));
    if (!t.ok) throw new UserError(t.status === 401 ? 'Discord refuse la connexion. Active « Public Client » dans ton application Discord.' : 'Discord a refusé la connexion. Vérifie l’adresse de redirection de ton application.');
    const token = (await t.json()).access_token;
    const r = await fetch(`${site}/api/v10/users/@me`, { headers: { Authorization: `Bearer ${token}` }, signal: signal() });
    if (!r.ok) throw new UserError('Discord n’a pas donné ton profil. Réessaie.');
    me = await r.json();
    if (/^\d+$/.test(me.id) && /^(a_)?[0-9a-f]{32}$/.test(me.avatar || '')) {
      const p = await fetch(`${cdn}/avatars/${me.id}/${me.avatar}.png?size=256`, { signal: signal() }).catch(() => null), b = p?.ok ? Buffer.from(await p.arrayBuffer()) : null;
      if (b && b.length < 2e6 && b.subarray(0, 4).toString('hex') === '89504e47') avatar = `data:image/png;base64,${b.toString('base64')}`;
    }
    await fetch(`${site}/api/v10/oauth2/token/revoke`, form({ client_id: clientId, token, token_type_hint: 'access_token' })).catch(() => {});
  } catch (e) { if (e instanceof UserError) throw e; throw new UserError('Discord ne répond pas. Vérifie ta connexion internet.'); }
  const text = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, 40);
  return { id: String(me.id), name: text(me.global_name || me.username) || 'Joueur', user: text(me.username), color: Number.isInteger(me.accent_color) ? `#${me.accent_color.toString(16).padStart(6, '0')}` : null, avatar };
}
module.exports = { login, stop, REDIRECT };
