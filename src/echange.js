'use strict';
// Lancé à part pendant une mise à jour : il attend que le launcher soit fermé, échange les fichiers, puis le rouvre.
// Au moindre problème, l'ancien fichier est remis à sa place. Il n'efface rien : il change seulement des noms.
process.noAsar = true;
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const j = JSON.parse(process.env.RERE_MAJ), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const alive = () => { try { process.kill(j.pid, 0); return true; } catch { return false; } };
// Windows garde parfois un fichier quelques secondes après la fermeture.
const again = async (f) => { for (let i = 0; ; i++) { try { return f(); } catch (e) { if (i >= 40) throw e; await wait(500); } } };
(async () => {
  let said = 'ok';
  try {
    for (let i = 0; i < 80 && alive(); i++) await wait(250);
    if (sha(j.next) !== j.sha) throw new Error('fichier abîmé');
    const aside = `${j.app}.ancien`;
    await again(() => fs.renameSync(j.app, aside));
    try { await again(() => fs.renameSync(j.next, j.app)); } catch (e) { fs.renameSync(aside, j.app); throw e; }
    // L'ancienne version devient celle où l'on peut revenir.
    await again(() => fs.renameSync(aside, j.keep));
  } catch (e) { said = String(e.message || e); }
  try { fs.writeFileSync(j.report, said); } catch {}
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.RERE_MAJ;
  spawn(j.exe, j.args, { detached: true, stdio: 'ignore', env, cwd: path.dirname(j.exe) }).unref();
})();
