'use strict';
// Logique du launcher, sans dépendance à Electron pour pouvoir être testée seule.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

class UserError extends Error {}

async function walk(dir, base = dir, out = []) {
  for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, base, out);
    else if (e.isFile()) out.push({ path: p, rel: path.relative(base, p), name: e.name, size: (await fsp.stat(p)).size });
  }
  return out;
}

/** Prépare une source (.zip, dossier ou fichier) dans tmp et appelle fn(dossier). */
async function withSource(src, tmpRoot, unzip, fn) {
  const st = await fsp.stat(src).catch(() => { throw new UserError('Ce fichier est introuvable.'); });
  if (st.isDirectory()) return fn(src);
  if (/\.(rar|7z)$/i.test(src)) throw new UserError('Les fichiers .rar et .7z ne sont pas pris en charge. Extrais l’archive, puis dépose le dossier ici.');
  if (!/\.zip$/i.test(src)) throw new UserError('Format non reconnu. Dépose un fichier .zip ou un dossier.');
  await fsp.mkdir(tmpRoot, { recursive: true });
  const tmp = await fsp.mkdtemp(path.join(tmpRoot, 'import-'));
  try {
    try { await unzip(src, { dir: tmp }); } catch { throw new UserError('Cette archive est abîmée ou protégée par un mot de passe.'); }
    return await fn(tmp);
  } finally { await fsp.rm(tmp, { recursive: true, force: true }); }
}

// ---------- PC ----------
/** Compare le PC à ce que RéRéLab conseille pour GTA 6. */
function gradePc({ ramGb, freeGb, windowsBuild, vramGb }) {
  const level = (v, min, rec) => (v == null ? 'unknown' : v >= rec ? 'good' : v >= min ? 'ok' : 'low');
  return { ram: level(ramGb, 15, 30), vram: level(vramGb, 7.5, 11.4), disk: level(freeGb, 15, 40), os: windowsBuild == null ? 'unknown' : windowsBuild >= 19041 ? 'good' : 'low' };
}

module.exports = { UserError, gradePc, withSource, walk };
