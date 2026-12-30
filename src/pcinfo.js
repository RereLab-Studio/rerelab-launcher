'use strict';
// Fiche du PC. Tout reste sur l'ordinateur : rien n'est envoyé.
const SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$k='HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*'
$c=Get-CimInstance Win32_Processor | Select-Object -First 1
$b=Get-CimInstance Win32_BaseBoard | Select-Object -First 1
$i=Get-CimInstance Win32_BIOS | Select-Object -First 1
$o=Get-CimInstance Win32_OperatingSystem
@{
 cpu=@{name=$c.Name;cores=$c.NumberOfCores;threads=$c.NumberOfLogicalProcessors;mhz=$c.MaxClockSpeed;l3=$c.L3CacheSize}
 gpus=@(Get-ItemProperty $k | Where-Object {$_.DriverDesc} | ForEach-Object {@{name=$_.DriverDesc;vram=[string]$_.'HardwareInformation.qwMemorySize';driver=$_.DriverVersion;date=$_.DriverDate}})
 ram=@(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {@{gb=$_.Capacity/1GB;mhz=$_.ConfiguredClockSpeed;type=[int]$_.SMBIOSMemoryType;maker=$_.Manufacturer}})
 board=@{maker=$b.Manufacturer;model=$b.Product;bios=$i.SMBIOSBIOSVersion}
 disks=@(Get-PhysicalDisk | ForEach-Object {@{name=$_.FriendlyName;type=[string]$_.MediaType;bus=[string]$_.BusType;gb=$_.Size/1GB}})
 volumes=@(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {@{letter=$_.DeviceID;gb=$_.Size/1GB;free=$_.FreeSpace/1GB}})
 os=@{name=$o.Caption;build=$o.BuildNumber}
} | ConvertTo-Json -Depth 4 -Compress`;

const DDR = { 20: 'DDR', 21: 'DDR2', 24: 'DDR3', 26: 'DDR4', 34: 'DDR5', 30: 'LPDDR4', 35: 'LPDDR5' };
const list = (x) => [].concat(x ?? []).filter(Boolean);
const clean = (s) => String(s || '').replace(/\(R\)|\(TM\)|\bCPU\b|@.*$/g, '').replace(/\s+/g, ' ').trim();
const round = (n) => (n >= 1000 ? `${(n / 1024).toFixed(1).replace('.', ',')} To` : `${Math.round(n)} Go`);

/** Met les données brutes en forme : { gpu, vramGb, sections:[{title, name, facts:[[nom, valeur]]}] } */
function format(raw, display) {
  const gpus = list(raw.gpus).map((g) => ({ ...g, vramGb: Number(g.vram) ? Number(g.vram) / 2 ** 30 : null })).sort((a, b) => (b.vramGb || 0) - (a.vramGb || 0));
  const ram = list(raw.ram), total = ram.reduce((a, m) => a + Number(m.gb || 0), 0), c = raw.cpu || {}, b = raw.board || {}, o = raw.os || {};
  const f = (...x) => x.filter((p) => p[1]);
  const sections = [];
  for (const g of gpus) sections.push({ key: 'gpu', title: 'Carte graphique', name: clean(g.name), facts: f(['Mémoire vidéo', g.vramGb && round(g.vramGb)], ['Pilote', g.driver], ['Date du pilote', String(g.date || '').replace(/^(\d+)-(\d+)-(\d+)$/, (_, m, d, y) => `${d.padStart(2, 0)}/${m.padStart(2, 0)}/${y}`)]) });
  sections.push({ key: 'cpu', title: 'Processeur', name: clean(c.name), facts: f(['Cœurs', c.cores], ['Threads', c.threads], ['Fréquence de base', c.mhz && `${(c.mhz / 1000).toFixed(1).replace('.', ',')} GHz`], ['Cache L3', c.l3 && `${Math.round(c.l3 / 1024)} Mo`]) });
  if (total) sections.push({ key: 'ram', title: 'Mémoire vive', name: `${Math.round(total)} Go ${DDR[ram[0].type] || ''}`.trim(), facts: f(['Barrettes', ram.map((m) => `${Math.round(m.gb)} Go`).join(' + ')], ['Vitesse', ram[0].mhz && `${ram[0].mhz} MT/s`], ['Marque', clean(ram[0].maker)]) });
  if (b.model) sections.push({ key: 'board', title: 'Carte mère', name: clean(b.model), facts: f(['Marque', clean(b.maker)], ['BIOS', b.bios]) });
  for (const d of list(raw.disks)) sections.push({ key: 'disk', title: 'Disque', name: clean(d.name), facts: f(['Type', [/ssd|hdd/i.test(d.type) && d.type, /nvme|sata|usb/i.test(d.bus) && d.bus].filter(Boolean).join(' ')], ['Taille', d.gb && round(d.gb)]) });
  const vol = list(raw.volumes);
  if (vol.length) sections.push({ key: 'volumes', title: 'Espace libre', name: vol.map((v) => `${v.letter} ${round(v.free)}`).join(', '), facts: vol.map((v) => [v.letter, `${round(v.free)} libres sur ${round(v.gb)}`]) });
  if (display) sections.push({ key: 'display', title: 'Écran', name: `${display.width} x ${display.height}`, facts: f(['Fréquence', display.hz && `${Math.round(display.hz)} Hz`], ['Échelle', display.scale && `${Math.round(display.scale * 100)} %`]) });
  if (o.name) sections.push({ key: 'os', title: 'Système', name: o.name.replace('Microsoft ', ''), facts: f(['Build', o.build]) });
  return { gpu: gpus[0] ? clean(gpus[0].name) : null, vramGb: gpus[0]?.vramGb ?? null, driver: gpus[0]?.driver || null, cpu: clean(c.name), ramGb: total || null, build: Number(o.build) || null, sections };
}
module.exports = { SCRIPT, format };
