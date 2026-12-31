<div align="center">

<img src="presentation/banniere.jpg" alt="RéRéLab Launcher">

# RéRéLab Launcher

**Un seul launcher Windows pour préparer, régler et lancer GTA 6.**<br>
Il trouve ton jeu, l'adapte à ton PC et garde tes sauvegardes.

<a href="https://github.com/RereLab-Studio/rerelab-launcher/releases/latest"><img src="presentation/telecharger.png" width="380" alt="Télécharger RéRéLab"></a>

[Installer](#-installer) · [Photos](#-les-menus-en-photos) · [Vidéo](#-vidéo) · [Fonctions](#-fonctions) · [Bientôt](#-bientôt) · [Fidélité](#-fidélité-à-la-console) · [Crédits](#-crédits-et-licences)

🇫🇷 Français · 🇬🇧 English · 🇪🇸 Español · 🇩🇪 Deutsch

</div>

> **English:** RéRéLab is a free, GPL-3.0 Windows launcher for your own copy of GTA 6. It finds the game, tunes it to your PC and keeps your saves. [Console fidelity and audit notes](docs/audit-3.9.4.md).

## 📥 Installer

1. Prends `RereLab X.Y.Z GitHub.zip` dans la [dernière version publiée](https://github.com/RereLab-Studio/rerelab-launcher/releases/latest).
2. Extrais tout le zip, puis lance `INSTALLER.cmd`.
3. Choisis ta propre copie du jeu dans « Mon jeu ».

Au premier lancement, le jeu prépare ses shaders. Ça a pris 14 minutes sur une RTX 5080, et ça peut être plus long sur un autre PC.

## ⚠️ À lire avant

- **Le jeu n'est pas inclus.** Il te faut ta propre copie de GTA 6.
- **Le programme du moteur n'est pas dans ce dépôt.** Il est dans le zip de la version, avec son code source complet. Les changements faits au moteur sont dans [`moteur/`](moteur).
- Le launcher fonctionne **uniquement sous Windows**.
- Cette version n'a **ni mod menu ni suivi des trophées du jeu** : voir [Bientôt](#-bientôt).

## 📸 Les menus en photos

<table>
<tr>
<td width="50%"><img src="presentation/01-accueil.jpg" alt="Accueil"><br><b>Accueil</b><br>Joue, choisis ton mode graphique et ta console en un clic.</td>
<td width="50%"><img src="presentation/03-mon-jeu.jpg" alt="Mon jeu"><br><b>Mon jeu</b><br>Retrouve ton jeu tout seul, avec un profil et des sauvegardes par joueur.</td>
</tr>
<tr>
<td width="50%"><img src="presentation/04-shaders.jpg" alt="RéRé Shaders"><br><b>RéRé Shaders</b><br>Prépare les shaders avant de jouer, pour limiter les saccades.</td>
<td width="50%"><img src="presentation/05-reglages.jpg" alt="Options du jeu"><br><b>Options du jeu</b><br>Toutes les options, avec un conseil selon ta carte graphique.</td>
</tr>
<tr>
<td width="50%"><img src="presentation/06-manette-ps5.jpg" alt="Manettes PS5 et Xbox"><br><b>Manettes PS5 et Xbox</b><br>Chaque bouton se change. Zones mortes, gâchettes et vibrations.</td>
<td width="50%"><img src="presentation/07-clavier-souris.jpg" alt="Clavier et souris"><br><b>Clavier et souris</b><br>Clique sur une touche pour la changer.</td>
</tr>
<tr>
<td width="50%"><img src="presentation/10-statistiques.jpg" alt="Profil et statistiques"><br><b>Profil et statistiques</b><br>Temps de jeu par jour, plus longue partie, avancée de l’histoire.</td>
<td width="50%"><img src="presentation/13-mon-pc.jpg" alt="Santé du PC"><br><b>Santé du PC</b><br>Repère ce qui peut faire ramer ou planter le jeu.</td>
</tr>
<tr>
<td width="50%"><img src="presentation/12-styles.jpg" alt="Styles"><br><b>Styles</b><br>9 tenues pour le logo, des couleurs et des fonds au choix.</td>
<td width="50%"><img src="presentation/14-reglages-en-jeu.jpg" alt="Réglages en jeu (F10)"><br><b>Réglages en jeu (F10)</b><br>Change l’image sans quitter la partie. Aperçu avec des valeurs d’exemple.</td>
</tr>
</table>

Les photos montrent la version 3.9.4 avec des données d'exemple.

## 🎬 Vidéo

[![Voir la vidéo de présentation](presentation/video.jpg)](presentation/rerelab-launcher.mp4)

Clique sur l'image pour voir la présentation (1 min 02). Elle vient de la version 3.7.2 : elle montre encore le mod menu et l'onglet FiveM, absents de cette version.

## ✨ Fonctions

| | |
|---|---|
| 🔎 **Recherche du jeu** | Trouve GTA 6 sur tes disques, même si le fichier a été renommé. |
| ⚡ **RéRé Shaders** | Prépare les images du jeu à l'avance pour limiter les saccades. |
| 🎛️ **Modes graphiques** | Fluide, Équilibré, Beau, Ultra fluide ou Ultra tranquille. |
| 🖥️ **Rendu console** | PS5 Pro, Series X ou Series S, avec des conseils selon ta carte graphique. |
| 🎮 **Commandes** | Chaque bouton se change : manette Xbox, manette PS5, clavier et souris. |
| 💾 **Sauvegardes** | Ta partie est copiée avant chaque lancement, avec un profil par joueur. |
| 🏆 **Trophées** | Les trophées du launcher, pour ton temps de jeu. |
| 📊 **Statistiques** | Temps de jeu par jour, plus longue partie, avancée de l'histoire. |
| 🩺 **Santé du PC** | Repère ce qui peut faire ramer ou planter le jeu. |
| 🛠️ **Dépannage** | Explique un plantage, propose une solution et remet tes réglages d'avant. |
| 🎨 **Styles** | 9 tenues pour le logo selon les saisons, couleurs et fonds au choix. |
| 🔄 **Mise à jour** | Quand une version est publiée ici, un bouton apparaît en haut du launcher. Il la télécharge depuis ce dépôt, vérifie son empreinte SHA-256, puis rouvre le launcher. Le moteur n'est pas compris. |
| 🔴 **Mode streamer** | Cache ton nom et tes dossiers en live. |
| 🌍 **Langues** | Français, anglais, espagnol et allemand. |

## 🔜 Bientôt

Le mod menu et les trophées du jeu ne sont **pas dans le zip public**. Leur code source est à refaire, pour que chacun puisse le lire. Voici à quoi ils ressemblent :

<table>
<tr>
<td width="50%"><img src="presentation/08-mod-menu.jpg" alt="Mod menu : garage"><br><b>Mod menu : garage</b><br>Véhicules, tenues, modes, lieux et météo, en mode histoire.</td>
<td width="50%"><img src="presentation/09-compteurs.jpg" alt="Compteurs de vitesse"><br><b>Compteurs de vitesse</b><br>Un compteur différent pour chaque type de véhicule.</td>
</tr>
<tr>
<td width="50%"><img src="presentation/11-trophees.jpg" alt="Trophées GTA 6"><br><b>Trophées GTA 6</b><br>55 trophées suivis pendant la partie.</td>
</tr>
</table>

## 🎯 Fidélité à la console

Réglages d'origine de RéRé Engine 2.1 (launcher 3.9.4) :

- **Shaders du jeu** : traduits, sans limite sur les boucles. Un seul est réécrit à la main, `4e816e1ef600ddcf` (ombres des lumières locales), car sa traduction ne peut pas lancer de rayons sur PC.
- **Rayons et verre** : calculés sur toutes les cartes, AMD compris. Une structure absente ou pas encore construite par le jeu compte comme vide : le rayon ne touche rien.
- **Textures** : jamais baissées par le moteur. Les modes de confort peuvent les alléger, si tu les choisis.
- **Compteur F9** : seulement les images vraiment affichées.
- **Installation neuve** : Series X, 3840 × 2160, sans résolution automatique, sans filtrage 16x et sans images générées ajoutées par le launcher.

Trois essais en jeu le 31 décembre 2026 (RTX 5080, Ryzen 7 7800X3D, 2560 × 1440) : aucun plantage et aucun calcul de rayons abandonné. Les cartes AMD, les missions et les longues parties ne sont pas encore testées. Détails, en anglais et en français : [docs/audit-3.9.4.md](docs/audit-3.9.4.md).

## 👩‍💻 Pour les développeurs

- `src/` : le code (`main.js` pour le programme, `app.js` et `pages.js` pour les pages).
- `assets/` : images, sons et polices.
- `presentation/` : photos et vidéo.
- `moteur/` : liste et code des changements faits à Bedrock 0.9.1-1.

Avec Node.js installé (commandes pas encore essayées depuis ce dépôt) :

    npm install
    npx electron .

## 🚀 Publier une mise à jour

1. Crée une release avec le tag exact, au format `vX.Y.Z`, ni brouillon ni préversion.
2. Joins `RereLab-mise-a-jour-X.Y.Z.asar`, au même numéro que `package.json`.
3. Si le moteur change aussi, ne joins pas ce fichier : il faut passer par `INSTALLER.cmd`.
4. Chaque launcher à partir de la 3.9.3 propose alors la mise à jour. Il interroge `api.github.com` à l'ouverture, puis au plus toutes les 10 minutes, sans envoyer de nom ni de compte.

## 📜 Crédits et licences

- **Le code du launcher** est sous licence GPL-3.0 ou ultérieure : voir [LICENSE](LICENSE).
- **RéRé Engine** est une version modifiée de Bedrock, de sanzaru-js, et de Vodka, de skuza et de leurs contributeurs, sous licence GPL-3.0 ou ultérieure. Son code source exact est dans `code-source-RereLab.zip`, livré avec le programme. Auteurs et licences : [moteur/CREDITS.md](moteur/CREDITS.md).
- **Dans le zip** : DLSS et Streamline (NVIDIA), FSR (AMD, MIT), XeSS (Intel), Direct3D 12 (Microsoft), SDL3 (zlib) et Electron (MIT), chacun avec sa licence. DLSS 5 Neural Rendering et Frame Warp n'y sont pas.
- **Pas couverts par cette licence** : les images et la musique liées à GTA, les logos des marques et le nom RéRéLab. Ils restent à leurs propriétaires.
- **Idées** pour la santé du PC, les trophées du launcher et le rapport de bug : LarpMoreBetter, GPL-3.0 ou ultérieure.
- **Voiture 3D** : Car Concept, par Eric Chadwick (Darmstadt Graphics Group) d'après Unity Fan, licence CC BY 4.0, modifiée.
- **Icônes et polices** : Lucide (ISC), Inter, Archivo, Barlow, B612 et Josefin Sans (SIL OFL 1.1).

Les textes des licences sont dans `assets/polices`.

Projet non officiel, sans lien avec Rockstar Games.
