# RereLab 3.9.4: reply to the Gate Rubric v4 audit of 3.9.1

Thank you for the detailed audit. 3.9.4 changes the engine itself, not only the launcher. Here is each point, then what is still open.

**1. Provenance and source**
- The two DLLs without source (mod menu and trophies) are not in the public 3.9.4 package.
- `MFGUnlocker.dll`, `nvngx_latewarp.dll` and `nvngx_dlssnr.dll` are removed too: we could not find a licence or an official source to redistribute them. Frame Warp and DLSS 5 Neural Rendering need the user's own copy.
- The other DLSS, Streamline, FSR, XeSS, Direct3D 12, SDL3 and Electron files are the publishers' own. Their SHA-256 match the official releases or the hashes pinned in Bedrock's scripts. Their licences are in the package.
- The engine is a modified Bedrock 0.9.1-1 (GPL-3.0-or-later), itself based on VODKA 0.9.1. The exact source, the patch against the original and the build commands are in `code-source-RereLab.zip`. `MODIFICATIONS.txt` lists the changes with their dates.
- Shipped `RereLab GTA6.exe`, SHA-256: `3b95ee907ec864434c1fbac8702b4cdb03cac501cc20078c6c3b1a33ef14bf07`

**2. AMD glass and ray tracing**
- The glass prepass and the ray dispatches now run by default on every AMD card.
- The old protection is opt-in. The launcher offers it only after a graphics card crash.
- The cap of 65,536 geometries per bottom level is now 2^24, the Direct3D 12 limit.

**3. Texture quality**
- Streamed textures are never lowered by default (`streaming pressure: off` in the log).
- Lowering them is an option. The launcher's comfort presets turn it on, and the user picks those presets.

**4. Loops**
- Translated game shaders have no iteration limit by default (`loop guard: none`). The 65,536 guard is opt-in with `LARP_LOOP_GUARD=1`.
- The layer's own helper shaders keep a guard of 65,536.

**5. Frame counter, resolution and filtering**
- `POST_REARM_GRACE` is removed. The counter shows only frames that were presented.
- A fresh install starts at 3840x2160, without automatic resolution or 16x AF. An update keeps the user's own choices.

**What stays, so that you can judge it**
- *Empty top level.* An empty structure is given when a view names no valid structure. A ray against it is a miss, like a null acceleration structure in Direct3D 12. `dispatches_given_an_empty_structure` was 0 in all three runs.
- *Rays sent before the first build.* While entering the city, the game sent rays to structures it had not built yet: 522 dispatches in run 1, 0 in run 2, 654 in run 3, within about 10 seconds. They read that structure's own address, which starts empty, so they miss. No build had been refused.
- *One rewritten shader.* `4e816e1ef600ddcf` (full-resolution traced shadows of local lights) still uses the rewritten file from upstream Bedrock, because its translation cannot trace rays on PC. All other rewritten shaders are off by default.
- *NVIDIA driver profile.* The installer runs upstream's `nvprofile` command. For this program only, it raises the driver's shader heap limit, to avoid a device reset. It does not change image quality.

**In-game runs** (RTX 5080, Ryzen 7 7800X3D, 2560x1440, title build 1.0.2.1)

| Run | Console | Shaders ready | In the city | On foot | Driving |
|---|---|---|---|---|---|
| 1, new engine, partly filled cache | Series X | 839 s | 882 s | 38.3 FPS* | 23.5 FPS* |
| 2, warm | Series X | 40 s | 78 s | 45.0 FPS | 28.6 FPS |
| 3, warm | Series S | 15 s | 52 s | 44.9 FPS | 39.9 FPS |

*Run 1 used another place and heavier settings, so its FPS cannot be compared with run 2. FPS are rendered frames, without generated ones.*

In all three runs: no crash, no device removed, no ERROR line, and 0 dropped dispatches, 0 refused builds, 0 lowered textures. There was one hitch of about 1 second when entering the city.

**Not covered yet**
- No start from an empty shader cache, on either console.
- No run on an AMD card. The AMD changes are checked in code only.
- No missions and no long session.

---

# RereLab 3.9.4 : réponse à l'audit Gate Rubric v4 de la 3.9.1

Merci pour cet audit détaillé. La 3.9.4 change le moteur lui-même, pas seulement le launcher. Voici chaque point, puis ce qui reste ouvert.

**1. Origine et code source**
- Les deux DLL sans code source (mod menu et trophées) ne sont pas dans la version publique 3.9.4.
- `MFGUnlocker.dll`, `nvngx_latewarp.dll` et `nvngx_dlssnr.dll` sont retirées aussi : nous n'avons pas trouvé de licence ou de source officielle pour les redistribuer. Frame Warp et le Neural Rendering de DLSS 5 demandent la propre copie de l'utilisateur.
- Les autres fichiers DLSS, Streamline, FSR, XeSS, Direct3D 12, SDL3 et Electron sont ceux des éditeurs. Leurs SHA-256 sont ceux des versions officielles ou des scripts de Bedrock. Leurs licences sont dans le zip.
- Le moteur est une version modifiée de Bedrock 0.9.1-1 (GPL-3.0 ou ultérieure), lui-même basé sur VODKA 0.9.1. Le code exact, les différences avec l'original et les commandes de fabrication sont dans `code-source-RereLab.zip`. `MODIFICATIONS.txt` liste les changements avec leurs dates.
- `RereLab GTA6.exe` livré, SHA-256 : `3b95ee907ec864434c1fbac8702b4cdb03cac501cc20078c6c3b1a33ef14bf07`

**2. Verre et rayons sur AMD**
- Le verre et les rayons sont calculés d'origine sur toutes les cartes AMD.
- L'ancienne protection est une option. Le launcher ne la propose qu'après un plantage de la carte graphique.
- La limite de 65 536 géométries par structure passe à 2^24, la limite de Direct3D 12.

**3. Qualité des textures**
- Les textures ne sont jamais baissées d'origine (`streaming pressure: off` dans le journal).
- Les baisser est une option. Les modes de confort du launcher l'activent, et c'est l'utilisateur qui les choisit.

**4. Boucles**
- Les shaders traduits du jeu n'ont plus de limite d'origine (`loop guard: none`). La garde à 65 536 est une option, `LARP_LOOP_GUARD=1`.
- Les shaders propres au moteur gardent une limite de 65 536.

**5. Compteur, résolution et filtrage**
- `POST_REARM_GRACE` est supprimé. Le compteur ne montre que les images présentées.
- Une nouvelle installation démarre en 3840x2160, sans résolution automatique ni filtrage 16x. Une mise à jour garde les choix de l'utilisateur.

**Ce qui reste, pour que vous puissiez juger**
- *Structure vide.* Elle est donnée quand une vue ne désigne aucune structure valable. Un rayon n'y touche rien, comme avec une structure nulle en Direct3D 12. `dispatches_given_an_empty_structure` était à 0 dans les trois essais.
- *Rayons lancés avant la première construction.* En entrant en ville, le jeu a lancé des rayons vers des structures qu'il n'avait pas encore construites : 522 à l'essai 1, 0 à l'essai 2, 654 à l'essai 3, en 10 secondes environ. Ils lisent l'adresse de cette structure, vide au départ, et ne touchent donc rien. Aucune construction n'avait été refusée.
- *Un shader réécrit.* `4e816e1ef600ddcf` (ombres des lumières locales en pleine résolution) utilise encore le fichier réécrit de Bedrock, car sa traduction ne peut pas lancer de rayons sur PC. Tous les autres shaders réécrits sont coupés d'origine.
- *Profil du pilote NVIDIA.* L'installateur lance la commande `nvprofile` de Bedrock. Pour ce programme seulement, elle augmente la mémoire réservée aux shaders dans le pilote, pour éviter un plantage de la carte. Elle ne change pas la qualité de l'image.

**Essais en jeu** : voir le tableau en anglais. Dans les trois : aucun plantage, aucun « device removed », aucune ligne ERROR, 0 calcul abandonné, 0 construction refusée, 0 texture baissée. Un gel d'environ 1 seconde en entrant en ville.

**Pas encore couvert**
- Aucun départ avec un cache de shaders vide, sur aucune des deux consoles.
- Aucun essai sur carte AMD : ces changements sont vérifiés dans le code seulement.
- Aucune mission et aucune longue partie.
