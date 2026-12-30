![RéRéLab Launcher](presentation/banniere.jpg)

<div align="center">

# RéRéLab Launcher

**Un seul launcher Windows pour préparer, régler et lancer GTA 6.**<br>
Il trouve ton jeu, l'adapte à ton PC, garde tes sauvegardes et ajoute un mod menu pour le mode histoire.

<a href="https://github.com/RereLab-Studio/rerelab-perso"><img src="presentation/telecharger.png" width="380" alt="Télécharger le zip"></a>

[Télécharger](#-télécharger) · [Vidéo](#-vidéo) · [À lire avant](#%EF%B8%8F-à-lire-avant) · [Mod menu](#-le-mod-menu-est-déjà-inclus) · [Fonctions](#-fonctions) · [Photos](#-photos) · [Crédits](#-crédits-et-licences)

</div>

## 📦 Télécharger

Le zip complet (launcher et moteur, 611 Mo) est dans le dépôt privé [rerelab-perso](https://github.com/RereLab-Studio/rerelab-perso), avec les étapes d'installation. Il s'ouvre seulement avec le compte RereLab-Studio.

## 🎬 Vidéo

[![Voir la vidéo de présentation](presentation/video.jpg)](presentation/rerelab-launcher.mp4)

Clique sur l'image pour voir la présentation (1 min 02).

## ⚠️ À lire avant

- **Le jeu n'est pas inclus.** Il te faut ta propre copie de GTA 6.
- **Le moteur RéRé Engine n'est pas dans ce dépôt**, il est dans le zip.
- Le launcher fonctionne **uniquement sous Windows**.
- Un **mod menu est déjà inclus et activé** au départ. Tu peux le couper, voir juste en dessous.
- Le serveur RéRéLab sur FiveM n'est pas encore ouvert.

## 🧰 Le mod menu est déjà inclus

Tu n'as rien à installer : le mod menu se lance avec GTA 6. Il sert **seulement en mode histoire** et ne marche pas en ligne.

| Action | Clavier | Manette |
|---|---|---|
| Ouvrir ou fermer le menu | `F5` | `R1` + flèche gauche |
| Noclip | `F6` | |
| Réglages du jeu | `F10` | |
| Images par seconde | `F9` | |

### Comment le désactiver

1. Ferme GTA 6.
2. Ouvre le launcher et choisis l'onglet **GTA 6**.
3. En bas de l'accueil, clique sur **Mod menu**.
4. Clique sur l'interrupteur **Activé**. Il passe sur **Coupé**.
5. Clique sur **Jouer** : GTA 6 se lance sans le menu.

![L'interrupteur du mod menu sur Coupé](presentation/desactiver-mod-menu.jpg)

Pour le remettre, clique à nouveau sur l'interrupteur. Tu peux aussi arriver sur cette page par **Réglages > Touches en jeu > Mod menu > Changer**.

> **Tu utilises un autre mod menu ?** Coupe d'abord celui-ci : deux menus en même temps peuvent se gêner.

## ✨ Fonctions

| | |
|---|---|
| 🔎 **Recherche du jeu** | Trouve GTA 6 sur tes disques, même si le fichier a été renommé. |
| ⚡ **RéRé Shaders** | Prépare les images du jeu à l'avance pour limiter les saccades. |
| 🎛️ **Modes graphiques** | Fluide, Équilibré, Beau, Ultra fluide ou Ultra tranquille. |
| 🖥️ **Rendu console** | PS5 Pro, Series X ou Series S, avec des conseils selon ta carte graphique. |
| 🎮 **Commandes** | Chaque bouton se change : manette Xbox, manette PS5, clavier et souris. |
| 💾 **Sauvegardes** | Ta partie est copiée avant chaque lancement, avec un profil par joueur. |
| 🏆 **Trophées** | 55 trophées et ta progression. |
| 📊 **Statistiques** | Temps de jeu par jour, plus longue partie, avancée de l'histoire. |
| 🩺 **Santé du PC** | Repère ce qui peut faire ramer ou planter le jeu. |
| 🛠️ **Dépannage** | Explique un plantage, propose une solution et remet tes réglages d'avant. |
| 🎨 **Styles** | 9 tenues pour le logo selon les saisons, couleurs et fonds au choix. |
| 🔴 **Mode streamer** | Cache ton nom, tes dossiers et le mod menu en live. |
| 🌍 **Langues** | Français, anglais, espagnol et allemand. |

**Dans le mod menu :** 329 véhicules, 257 tenues, 106 armes, 152 lieux, heure, météo, circulation et un compteur par véhicule.

## 📸 Photos

| | |
|---|---|
| ![Accueil GTA 6](presentation/01-accueil.jpg) Accueil GTA 6 | ![Onglet FiveM](presentation/02-fivem.jpg) Onglet FiveM |
| ![Mon jeu](presentation/03-mon-jeu.jpg) Mon jeu | ![RéRé Shaders](presentation/04-shaders.jpg) RéRé Shaders |
| ![Options du jeu](presentation/05-reglages.jpg) Options du jeu | ![Mod menu](presentation/08-mod-menu.jpg) Mod menu |
| ![Manette](presentation/06-manette-ps5.jpg) Manette | ![Clavier et souris](presentation/07-clavier-souris.jpg) Clavier et souris |
| ![Compteurs](presentation/09-compteurs.jpg) Compteurs | ![Statistiques](presentation/10-statistiques.jpg) Statistiques |
| ![Trophées](presentation/11-trophees.jpg) Trophées | ![Styles](presentation/12-styles.jpg) Styles |

![Santé du PC](presentation/13-mon-pc.jpg)

Les photos et la vidéo montrent le launcher avec des données d'exemple.

## 👩‍💻 Pour les développeurs

- `src/` : le code (`main.js` pour le programme, `app.js` et `pages.js` pour les pages).
- `assets/` : images, sons, polices, mod menu et trophées.
- `presentation/` : photos et vidéo.

Avec Node.js installé (commandes pas encore essayées depuis ce dépôt) :

    npm install
    npx electron .

## 📜 Crédits et licences

- **RéRé Engine** est une version modifiée de Vodka, de skuza et de ses contributeurs, sous licence GPL-3.0 ou ultérieure.
- **Mod menu** : base VI-Trainer, d'IkBrian. Listes de gta6master, d'oakboat, et de menyoo-dx12, de joeplenty. Dear ImGui, d'Omar Cornut. Licence MIT.
- **Trophées du jeu** : méthode de SumoNoir Achievements, de SumoNoir, licence MIT.
- **Idées** pour la santé du PC, les trophées du launcher et le rapport de bug : LarpMoreBetter, GPL-3.0 ou ultérieure.
- **Voiture 3D** : Car Concept, par Eric Chadwick (Darmstadt Graphics Group) d'après Unity Fan, licence CC BY 4.0, modifiée.
- **Icônes et polices** : Lucide (ISC), Inter, Archivo, Barlow, B612 et Josefin Sans (SIL OFL 1.1).

Les textes des licences sont dans `assets/menu/licences` et `assets/polices`.

Projet non officiel, sans lien avec Rockstar Games.
