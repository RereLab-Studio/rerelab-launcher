'use strict';
// Explique pourquoi le jeu s'est fermé, à partir de son journal, du code de fin et de crashes.log.
const RULES = [
  // [motif, titre, explication, [action, texte du bouton]]
  // Avant tout le reste : c'est la première erreur qui compte, les suivantes en découlent.
  [/unhandled exception 0x[0-9a-f]+ at RereLab-Menu\.dll/i, 'Le mod menu a fait fermer le jeu', 'Ta carte graphique et ta mémoire ne sont pas en cause. Lance une partie sans mods, puis mets le launcher à jour.', ['clean', 'Partie sans mods']],
  [/commit limit (was )?reached|os error 1455|paging file is too small|out of memory|bad_?alloc|\bcode 0xc0000017\b/i, 'Windows n’a plus assez de mémoire',
    'Ferme les gros logiciels ouverts. Dans la fenêtre qui s’ouvre, va dans Avancé, puis Mémoire virtuelle, et coche la gestion automatique.', ['memory', 'Ouvrir le réglage']],
  [/needs a newer NVIDIA driver|update your (nvidia|graphics) driver/i, 'Le pilote de ta carte graphique est trop vieux', 'Installe la dernière version, puis redémarre le PC.', ['driver', 'Télécharger le pilote']],
  [/requires Direct3D 12|requires Shader Model|could not initialize Direct3D 12|0x887a0004|0x887e0003/i, 'La carte graphique n’a pas pu démarrer le jeu', 'Installe le dernier pilote de ta carte graphique, puis redémarre le PC.', ['driver', 'Télécharger le pilote']],
  [/device (was )?removed|0x887a000[567]|DXGI_ERROR_DEVICE/i, 'La carte graphique a décroché', 'Elle était trop chargée ou son pilote a planté. Le mode Fluide la soulage. Si ça recommence, mets aussi ton pilote à jour.', ['fluide', 'Mode Fluide']],
  [/panicked at/i, 'Le moteur du jeu s’est arrêté tout seul', 'Relance le jeu. Si ça recommence, vérifie les fichiers de RéRé Engine.', ['repair', 'Réparer']],
  [/could not load the DLL|error 126\b|\bcode 0xc0000135\b|\bcode 0xc000007b\b|\bcode 0xc0000142\b/i, 'Un fichier du moteur manque', 'Le launcher peut remettre les fichiers qui manquent.', ['repair', 'Réparer']],
  [/appdata0\.rpf|(corrupt|truncated)[^\n]{0,40}\.rpf/i, 'Un fichier de GTA 6 est abîmé', 'Vérifie le dossier du jeu. Il faudra peut-être recopier le jeu en entier.', ['game', 'Vérifier mon jeu']],
  [/exception 0xc0000005|\bcode 0xc0000005\b/i, 'Le jeu a planté pendant la partie', 'C’est souvent un manque de mémoire ou des graphiques trop lourds. Ta partie d’avant le lancement est gardée dans Mon jeu.', ['fluide', 'Mode Fluide']],
  [/exception 0x80000003|\bcode 0x80000003\b/i, 'Le jeu s’est arrêté sur une erreur interne', 'Vérifie d’abord que les fichiers du jeu sont complets.', ['game', 'Vérifier mon jeu']],
];
const hex = (code) => (typeof code === 'number' ? `0x${(code >>> 0).toString(16).padStart(8, '0')}` : '');
/** Renvoie null si rien ne montre un vrai plantage : fermer la fenêtre du jeu n'en est pas un. */
function explain({ code, signal, ms, log = '', crashes = '', guard = true }) {
  if (code === 0 && !signal) return null;
  // Un message du journal ne compte que vers la fin : au début, il peut s'agir d'un simple avertissement.
  const text = `${log.slice(-16000)}\n${crashes}\ncode ${hex(code)}`, severe = typeof code === 'number' && (code >>> 0) >= 0x80000000;
  if (!severe && !crashes && ms >= 60000) return null;
  const r = RULES.find(([re]) => re.test(text));
  // La première aide pour une carte qui décroche : sa protection. Ensuite, le mode Fluide.
  if (r && !guard && r[1] === 'La carte graphique a décroché') return { title: r[1], message: 'Le jeu calcule tout comme sur la console, et ta carte ou son pilote n’a pas suivi. La protection limite les calculs les plus risqués. La partie suivante refait les shaders.', fix: { id: 'protect', label: 'Activer la protection' }, code: hex(code) };
  const [, title, message, fix] = r || [0, 'Le jeu s’est fermé tout seul', 'Relance-le une fois. Si ça recommence, vérifie les fichiers de RéRé Engine.', ['repair', 'Réparer']];
  return { title, message, fix: { id: fix[0], label: fix[1] }, code: hex(code) };
}
module.exports = { explain };
