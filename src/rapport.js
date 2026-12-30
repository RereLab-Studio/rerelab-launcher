'use strict';
// Rapport de bug : un fichier ZIP sur l'ordinateur. Rien n'est envoyé.
const zlib = require('zlib');
/** ZIP simple : [nom, texte ou données]. */
function zip(files, date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1), day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts = [], dir = []; let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), d = Buffer.from(data), z = zlib.deflateRawSync(d), h = Buffer.alloc(30);
    [[0x04034b50, 0, 4], [20, 4, 2], [0x800, 6, 2], [8, 8, 2], [time, 10, 2], [day, 12, 2], [zlib.crc32(d), 14, 4], [z.length, 18, 4], [d.length, 22, 4], [n.length, 26, 2]].forEach(([v, o, s]) => h.writeUIntLE(v, o, s));
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(h, n, z); dir.push(c, n); at += 30 + n.length + z.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...dir, e]);
}
/** Retire du texte ce qui dit qui tu es : dossier personnel, nom de session, adresses mail. */
function hide(text, { home, user }) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let t = String(text);
  if (home) for (const h of new Set([home, home.replace(/\\/g, '\\\\'), home.replace(/\\/g, '/')])) t = t.replace(new RegExp(esc(h), 'gi'), '<dossier personnel>');
  if (user && user.length > 2) t = t.replace(new RegExp(`(?<![\\p{L}\\d])${esc(user)}(?![\\p{L}\\d])`, 'giu'), '<nom>');
  return t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<mail>');
}
module.exports = { zip, hide };
