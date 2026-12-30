'use strict';
// Santé du PC : ce qui peut faire ramer ou planter GTA 6, avec le réglage Windows qui corrige. On ne change jamais rien tout seul.
const SCRIPT = (drive) => `
$ErrorActionPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$o=Get-CimInstance Win32_OperatingSystem
$c=Get-CimInstance Win32_ComputerSystem
$v=Get-CimInstance Win32_VideoController | Where-Object {$_.CurrentRefreshRate -gt 0} | Select-Object -First 1
$media=$null
if('${drive}'){ $n=(Get-Partition -DriveLetter '${drive}').DiskNumber; $media=[string](Get-PhysicalDisk | Where-Object {$_.DeviceId -eq [string]$n} | Select-Object -First 1).MediaType }
@{
 ram=$o.TotalVisibleMemorySize/1MB; commit=$o.TotalVirtualMemorySize/1MB; commitFree=$o.FreeVirtualMemory/1MB; auto=$c.AutomaticManagedPagefile
 power=[string](powercfg /getactivescheme); battery=[int](Get-CimInstance Win32_Battery | Select-Object -First 1).BatteryStatus
 hags=(Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers').HwSchMode
 gamemode=(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\GameBar').AutoGameModeEnabled
 hz=$v.CurrentRefreshRate; maxhz=$v.MaxRefreshRate; media=$media
} | ConvertTo-Json -Compress`;
const go = (n) => `${Math.round(n)} Go`, SAVER = 'a1841308-3541-4fab-bc81-f71556f20b4a';
/** Les constats, du plus gênant au moins gênant : [identifiant, état, titre, explication, bouton]. */
function judge(raw, pc = {}, now = Date.now()) {
  const out = [], add = (id, state, title, text, fix) => out.push({ id, state, title, text, fix: state === 'good' ? null : fix || null }), n = (x) => (x == null || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
  const r = raw || {}, commit = n(r.commit), ram = n(r.ram), free = pc.freeGb, m = String(pc.driverDate || '').match(/^(\d+)-(\d+)-(\d+)$/);
  if (commit) {
    const low = commit < 32, title = 'Mémoire de Windows';
    add('memory', low ? 'low' : 'good', title, low ? `${go(commit)} en tout, fichier d’échange compris. En dessous de 32 Go, GTA 6 peut se fermer tout seul. ${r.auto === false ? 'Coche la gestion automatique dans Mémoire virtuelle.' : 'Agrandis la mémoire virtuelle si le jeu plante.'}` : `${go(commit)} en tout, fichier d’échange compris.`, ['memory', 'Régler']);
  }
  if (ram) add('ram', ram < 15 ? 'low' : 'good', 'Mémoire vive', ram < 15 ? `${go(ram)}. Ferme les gros logiciels avant de jouer.` : `${go(ram)}.`);
  if (free != null) add('disk', free < 10 ? 'low' : free < 30 ? 'ok' : 'good', 'Place sur le disque du jeu', free < 30 ? `Il reste ${go(free)}. Garde au moins 30 Go pour les shaders et les sauvegardes.` : `${go(free)} libres.`, ['storage', 'Faire de la place']);
  if (/ssd|hdd/i.test(r.media || '')) add('ssd', /hdd/i.test(r.media) ? 'low' : 'good', 'Type de disque', /hdd/i.test(r.media) ? 'GTA 6 est sur un disque dur classique. Déplace-le sur un SSD : les textures arriveront beaucoup plus vite.' : 'GTA 6 est sur un SSD.');
  if (m) { const months = (now - new Date(+m[3], +m[1] - 1, +m[2])) / 2.63e9; add('driver', months > 6 ? 'ok' : 'good', 'Pilote de la carte graphique', months > 6 ? `Il a ${Math.floor(months)} mois. Un pilote récent corrige des plantages.` : 'Il est récent.', ['driver', 'Mettre à jour']); }
  if (r.power) { const slow = String(r.power).toLowerCase().includes(SAVER); add('power', slow ? 'low' : 'good', 'Alimentation', slow ? 'Windows est en économie d’énergie. Choisis Performances élevées.' : 'Windows ne bride pas ton PC.', ['power', 'Changer']); }
  if (n(r.battery) === 1) add('battery', 'low', 'Batterie', 'Ton PC est sur batterie. Branche-le pour avoir toute sa puissance.');
  if (n(r.hags) !== null) add('hags', n(r.hags) === 2 ? 'good' : 'ok', 'Planification de la carte graphique', n(r.hags) === 2 ? 'Activée. Les images générées peuvent marcher.' : 'Coupée. Il faut l’activer pour générer des images avec DLSS.', ['graphics', 'Activer']);
  add('gamemode', n(r.gamemode) === 0 ? 'ok' : 'good', 'Mode Jeu de Windows', n(r.gamemode) === 0 ? 'Coupé. Il empêche Windows de lancer des mises à jour pendant la partie.' : 'Activé.', ['gamemode', 'Activer']);
  const hz = n(r.hz), max = n(r.maxhz);
  if (hz) add('screen', max > hz + 5 ? 'ok' : 'good', 'Fluidité de l’écran', max > hz + 5 ? `Il est à ${hz} Hz, mais semble pouvoir monter à ${max} Hz.` : `${hz} Hz.`, ['screen', 'Vérifier']);
  const rank = { low: 0, ok: 1, good: 2 };
  out.sort((a, b) => rank[a.state] - rank[b.state]);
  const low = out.filter((x) => x.state === 'low').length, ok = out.filter((x) => x.state === 'ok').length;
  return { list: out, score: out.length ? Math.max(5, Math.round(100 - low * 20 - ok * 6)) : null };
}
const FIX = { memory: null, storage: 'ms-settings:storagesense', power: 'ms-settings:powersleep', graphics: 'ms-settings:display-advancedgraphics', gamemode: 'ms-settings:gaming-gamemode', screen: 'ms-settings:display-advanced' };
module.exports = { SCRIPT, judge, FIX };
