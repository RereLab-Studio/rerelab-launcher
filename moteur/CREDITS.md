# Credits

**RéRé Engine 2** by RereLab is a modified version, made on 30 December 2026, of **Bedrock 0.9.1-1** by **sanzaru-js** and its contributors, under the same license (GPL-3.0-or-later). RereLab is not affiliated with them. See [MODIFICATIONS.txt](MODIFICATIONS.txt). The rest of this page is the original one.

Bedrock is a modified version, made in December 2026, of **VODKA 0.9.1** by **skuza** and its contributors. Its processor work also draws on **[PengVIn](https://git.gtahub.st/joshdude/PengVIn)** by **joshdude**. Both are licensed under GPL-3.0-or-later, and Bedrock keeps the same license. See [LICENSE](LICENSE).

VODKA has been discontinued. It is named on this page to credit its authors, as the license requires. Bedrock is not affiliated with it. Elsewhere in this source tree "upstream" means VODKA, and "upstream #123" is an issue or pull request number from its former repository.

[CHANGELOG.md](CHANGELOG.md) lists what Bedrock changes. Comments in the source name the author of each adapted part.

## Projects this code comes from

- **VODKA** by skuza and contributors is the direct base of Bedrock.
- **PengVIn** by joshdude (GPL-3.0-or-later) provided processor work, Linux PCIe and Resizable BAR diagnostics, log search that ignores ANSI escape sequences, the sharded texture layout cache and, from version 0.3.2, the fixes behind the guards of the title's job events, of its scripts at the end of a session, of the points it measures a vehicle from, of the ambient entries a clear of the world meets too early and of the tasks it destroys while they are updated.
- **larp (CNF build)** by [roystonfernz21](https://github.com/roystonfernz21) and contributors was the source base of VODKA.
- **[VIctory](https://github.com/Marvisak/VIctory)** by Marvisak and contributors is the original Xbox Series compatibility layer. **[XCL](https://github.com/ivall/xcl)** by ivall and contributors served as a reference for the title's behavior.
- **[LarpCity](https://github.com/larpcity/larp)** contributors (GPL-3.0-or-later) provided dozens of processor, graphics, ray tracing, shader and correctness improvements, native mod loading and the original Linux scripts.
- **[larp-more-better](https://github.com/larp-more-better/larp-more-better)** (GPL-3.0-or-later) and **EmanuelErnesto** provided single-pass texture detiling, direct DirectStorage reads, small-buffer packing, streaming category floors, graphics presets, resource cleanup, frame timing, descriptor waits and, from version 0.8.1, the scaled depth bias of the title's 16-bit depth with stencil (`LARP_D16_BIAS`, which it ported from Beer) and the guards against three faults of the title: a child that is gone, a pool with no room left and a list of records that outgrows its memory.
- **[LarpCeption](https://github.com/larpalpatin/LarpCeption)** by larpalpatin, with REA's `super4-gpu-only` (GPL-3.0-or-later), originated the dynamic scheduling, the lighting splits and the phase 11 split. They came here through **[larp-frontier](https://git.gtahub.st/cuddlyblanket/larp-frontier)** by cuddlyblanket and larp-more-better.
- **The zeros behind discarded textures where textures share memory** adapt `LARP_DISCARD_ZERO` of larp-more-better. Which textures the game reads that way, and which it writes whole (`barriers/discards/whole.rs`), comes from the tables of PengVIn by joshdude (both GPL-3.0-or-later).
- **The waits between the threads of a group that share memory without a barrier** (`crates/larp-shader/src/emit/lower/one_wave.rs`) follow the idea of `one_wave_lds_meetings` in larp-more-better 0.8.1 (GPL-3.0-or-later).
- **mythical** (GPL-3.0-or-later) wrote the screen-space reflection ray pre-pass and the idle LDS read rules.
- **The eight slots for the game's audio commands** (`apps/larp/src/audio_cmd_ring.rs`) come from larp-more-better 0.9.1 (GPL-3.0-or-later).
- **The patience with a graphics card that is only overloaded** adapts `SubmissionStall` of larp-more-better (GPL-3.0-or-later, commit eb5ba05).
- **The second try for a texture there was no memory for** (`BEDROCK_MEMOIRE_REESSAI`, `crates/larp-gpu/src/cardmem/giveback.rs`) adapts `cardmem/commit.rs` of larp-more-better 0.9.1 (GPL-3.0-or-later).
- **VGLALALA** (ddxsuperman) and the contributors of **vodka-rdna** provided the basis of the experimental Radeon support, and ray tracing lifetime, barrier and video memory work.
- **[Clancy](https://github.com/ka1qux/clancy-larp)** by ka1qux provided the translation manifest framework, the per-profile output digests and the script frame layout. **LinkoArts** contributed the entity search recovery of the script guard.
- **[Tequila](https://github.com/recompdev/tequila)** by recompdev and Xmarc (GNU GPL) provided scheduling, pipeline retention, long-frame diagnostics, shadow rendering, upscaler fallback work, the end of a first start whose driver is stuck, the quicker search for room for streamed models (`FreeUnits`), the save rename that waits for another program, the zero that a script reads from an object which is gone, the guard of a motion task's lock, the short sleeps of a load that end sooner (with larp-more-better), the larger limit for kept textures (with nerofrizzy), the first use of pipelines during the start (`LARP_PSO_PREBIND=drawn`), the stacks of a long frame (`LARP_HITCH_STACKS`), the ideas behind the wait for descriptor slots, and parts of three programs in `shaders/replace`.
- **Dagorhir** (AGPL-3.0-or-later) gave one idea: that the list of `LARP_PSO_PREBIND=drawn` needs its two descriptor heaps as well. No code of it is used.
- **[FFmpeg](https://ffmpeg.org)** (LGPL-2.1-or-later, used here under GPL-3.0-or-later as that license allows): the XMA sound decoder follows its `wmaprodec.c`, and its tables are converted from `wmaprodata.h` (`crates/larp-formats/src/xma.rs` and `xma/tables.rs`). FFmpeg itself is not included.
- **[Whiskey](https://github.com/nerofrizzy/Whiskey)** v0.1.1 by frizzynero (nerofrizzy) provided the shader cache write fallback, the sun-shadow tile packing and paired shadow shaders.
- **[jaxe](https://git.gtahub.st/MrEikka/jaxe)** by MrEikka (GPL-3.0) provided the source of XeSS frame generation, the cube range checks (via ByBogdy) and the half-float rounding (ported by notgoodatstocks).
- **[Yotikz](https://github.com/Kosko4578/yotikz)** by yotikz_0 (GPL-3.0-or-later) provided the idea of a pipeline list that comes with the layer for a PC's first start, and that of threads that join only while the title waits for its pipelines. It also provided the fix for small squares under decals, with the same rule for burning objects (`TILE_PER_PIXEL` in `crates/larp-shader/src/emit/by_hash.rs`), and the work behind the copies of the saves before each game.
- **[Darner](https://git.gtahub.st/TrustNo1/Darner)** by TrustNo1 and contributors provided mouse and keyboard bindings, 1:1 mouse look, map and menu hooks, the post-processing switches (originally by way of **VIda** by Zelbrad and **VI-Patch** by ZiZc3) and the benchmark baseline. Controls also draw on **CNF-Mouse-Keyboard** and **NativeKeyboardandMouse** by Night6767.
- **[Community Enhanced larp](https://github.com/gamingwithhomie/larp)** by gamingwithhomie and contributors provided save recovery, indirect-record validation, texture decoding, buffer readback, upload deduplication and screen-effect switches.
- **OceanDrive** by SpaYco and contributors (GPL-3.0) provided background pipeline compilation, slow pipeline diagnostics, the Series S upscaler fallback and the NVIDIA shader-heap profile setup.
- **GIMZZY** (`GimzzyLarpSrcV3.0.0`, GPL-3.0-or-later) provided the audio crackling fixes, memory leak fixes, submission overlap work and several shader passes.
- **DropItLikeItsHot** by RicerBoy, **MiniXS** by Androtim and **Boxon** by CaullenOmdahl (all GPL-3.0-or-later) provided culling waits, descriptor fixes, write watching and worker scheduling.
- **[VI-Ultrawide](https://github.com/outcome/VI-Ultrawide)** v0.1.9 by outcome (commit 2368fc4) is the ultrawide support, built into `bedrock.exe` from its source. Thanks to outcome for the mod.
- **Frame Warp** adapts work by tomk134 (**vodka-fw**, GPL-3.0-or-later), lixonik and `chasmlol/reflex2-framewarp-reshade`. Raw reflections were contributed by tomk134, based on larp-more-better and **Beer** from the Foxhound fork (GPL-3.0-or-later).
- **GPU replay** was informed by [ReVIctory](https://github.com/ReTerryDavis/ReVIctory) by zeex64, [butucas-build](https://github.com/lennix1337/butucas-build) by lennix1337, [miranda](https://github.com/OBERON-gg/miranda) by OBERON-gg with rrxlb's fix, and VIda.
- **The wait of the phone's photo for its flash** and **the steady cull area** come from PengVIn 0.3.2 by joshdude (GPL-3.0-or-later). **The probe of the foam and ripples on small waters** comes from larp-more-better 0.8.1 (GPL-3.0-or-later; its #217, by Phantom).
- **The wait of the automatic exposure for its cleared histogram** (`BEDROCK_ATTENTE_EXPOSITION`) comes from Tequila 0.7.1 by recompdev, which adapted it from larp-more-better 0.6.1 (both GPL-3.0-or-later).
- **Mods that load once the game is mapped and hooked** (`BEDROCK_MODS_APRES`) follow Tequila 0.7.1 by recompdev (its #36, by Ememas07). **The marks where the lanes of a wave read different views**, in four programs of `shaders/replace`, come from Tequila 0.7.1 as well (both GPL-3.0-or-later).
- **The game's asynchronous compute with more than five recording threads** (`BEDROCK_CALCUL_A_PART`) follows PengVIn 0.3.2 by joshdude (GPL-3.0-or-later): which arrays of the game have to grow, and to what size.
- **The reads ahead in the game's own code** (`BEDROCK_LECTURES_AVANCE`) come from PengVIn 0.3.2 by joshdude (GPL-3.0-or-later): the way to do it, the writer of the instructions and 31 of the 49 places.
- **The larger main heap and memory of a frame** (`BEDROCK_TAS_PRINCIPAL`, `BEDROCK_MEMOIRE_IMAGE`) follow PengVIn 0.3.2 by joshdude (`main_heap.rs`, `spare.rs`). The functions of the game that make and share out the memory of a frame were found by larp-more-better (`poolfix.rs`). Both are GPL-3.0-or-later.
- **VIctory Suspect 2.3.0** by DKSus17 and contributors (GPL-3.0) gave the idea and the facts behind four changes, whose code is written anew: the mirror's constants for the later parts of the split lighting (`BEDROCK_LIGHTING_MIRROR_PARTS`; it has them from recompdev's Tequila and larp-more-better), the guard for a type search that finds nothing (`BEDROCK_GUARD_KIND`; from Polka by tomk134), the lights that DLSS 5 turned grey (`BEDROCK_NR_LIGHTS`; from the Coroq contributors) and the look at every path of a save that another program holds up (`BEDROCK_SAUVEGARDE_PATIENCE`).
- **QFV 0.4.0** (GPL-3.0-or-later): the wait for memory of a frame that is not made yet (`BEDROCK_GUARD_FRAMES`), the second search that the guard for a type search covers (`BEDROCK_GUARD_KIND`), and the saves written before the game stops itself (`BEDROCK_SAUVEGARDE_FIN`).

## Included files with their own license

| Work | License | Text in the source tree |
| --- | --- | --- |
| D3D12 Memory Allocator, by AMD | MIT | `crates/larp-gpu/d3d12ma/LICENSE.txt` and `NOTICES.txt` |
| NVIDIA Image Scaling SDK 1.0.3 | MIT | `crates/larp-gpu/src/nis/LICENSE.txt` |
| Archivo font, by the Archivo Project Authors | SIL OFL 1.1 | `crates/larp-overlay/assets/OFL.txt` and `launcher/src/fonts/OFL.txt` |
| libdeflate 1.27, by Eric Biggers and Google | MIT | `third-party/libdeflate-1.27/COPYING` |
| Opus 1.5.2, by Xiph.Org and others | BSD 3-Clause | `third-party/opus-1.5.2/COPYING` |
| tstack agent workflows, by Theo Browne | MIT | `.agents/skills/TSTACK-LICENSE.txt` |

A packaged build repeats the first three in its `licenses` folder. libdeflate and Opus are built into `bedrock.exe`, and their notices follow here.

### libdeflate

```text
Copyright 2016 Eric Biggers
Copyright 2024 Google LLC

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation files
(the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of the Software,
and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Opus

```text
Copyright 2001-2023 Xiph.Org, Skype Limited, Octasic,
                    Jean-Marc Valin, Timothy B. Terriberry,
                    CSIRO, Gregory Maxwell, Mark Borgerding,
                    Erik de Castro Lopo, Mozilla, Amazon

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

- Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.

- Redistributions in binary form must reproduce the above copyright
notice, this list of conditions and the following disclaimer in the
documentation and/or other materials provided with the distribution.

- Neither the name of Internet Society, IETF or IETF Trust, nor the
names of specific contributors, may be used to endorse or promote
products derived from this software without specific prior written
permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
``AS IS'' AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER
OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

The patent licenses of Opus are named at the end of `third-party/opus-1.5.2/COPYING`.

## Downloaded separately

These are not part of Bedrock and are not included with it: [Universal MFG-Unlocker](https://github.com/dashdogy/MFG-Unlocker) by dashdogy, `dlssg_for_sm86` by sdli1995, [openNR](https://github.com/clshortfuse/openNR) by clshortfuse with binaries packaged by ShyVortex, and the runtimes of Microsoft, NVIDIA, AMD, Intel and SDL.

## People

Everyone else credited in the changelog, README and guides of VODKA for code, fixes, translations, tests or reports. Names are the handles they used there.

1tsethan, 41437y, 60un, 8yteWizard, adwen-007, affluentlizard, Agellar, Aintor, akaydesu, AlanLivingston, Alexofbulgaria, all3n1k, allanmst4-source, Altroo, amazedturnip, ancodctrl, andrewpozdnakov7-jpg, Anon0ne, aqu1nex, Arkenoz, Assaf112, Baboi2, bakdakonusuruz, bangforyourbuck-sudo, Bauboy, BeBanana1, Bebew31, BigBungus1234, black-reaper000, blurzzd, bmarcnhii1-max, BoogieWoogie23, borxR, brunofgmag, Bud-Open, Bungeetaco, BUZZARDGTA, byburak3525, Catts1, cergo666, cesar51, challi1337, CHampppppppp, Cheetostain, ChildishKauai, chooranBaba, christopear, Christopher Sundeby, ChuangHoward902, conewaffler, cool_fox, CoverRat, CreativeNa, Cuk-o, CUWF, Dark3581, DarlingLucia, Davery239, DavidAlexIlie, dazacode, ddm-j, deebsy, DeerL1o, dekrom, DevilRange, dim-ghub, dliedke, DoMaBOY, DriifterSelf, druvrmenon, dsh38, EdouardSence, Elijah-J, endcerro, ending3729, enzofrnt, erdtreefaithful, erfet, Excaliburcccc, ExzoTikStyle, eyyun, fablinoo, faisalkindi, fantastic-candy, Fentom, Finesse9x, Foam0, FrancescoGelosoEterea, FrancescoGrazioso, freasy, freyandere, fromthemoonx, fuloskop, Gaetarra, geektechniquestudios, ghosted111, Git-Uzair, giuseppe99barchetta, HabibX34, HadesX23, HailLucifer666, hajrs, harkis123, hasmangreg, Heyguys34, hodenbaer, Hoernchen, HombaGay420, Htaie, huesss, Ibn-batutta, icalx212, iceboerg00, ifaftertime, iGlideForever, ilovetoscam, Ioneelll, iPixzl, Iridreth, itzdaimy, ivorycrayon, iws322112, j5bak928-a11y, Jaerin, James-bb-ALT, JamesCicada, Jardiim, jarifais, Jarvis-69, jermsjerms, jokinclown1, joldibaev, JonasGMorsch, jordykoppen, JoshTheGameDev, jstBRA, justlacia, justr4mzi, Jx275, Kal0s-design, KelboLive, Kelvaroq, kench3n, kenmadev, KetcappDev, kGierek, Ki4o112, KleynArt, Koaio, kstaff123, KurepaBoss, lanjak, LarpedChimera, LeagueRaINi, lemonteaau, lenigmacedo, liam-mcelhaney122, liandraraiane, likecrank-dotcom, LiquidChrist, LOLQQ1, Lucaslenny22, lucasreis1, luciforge-sh, ly05010419, lysergia25, m0rsec, man4red, manustik, MarkPorohnja, marquezinii, Mattouriste, maxdoorman, maxxcleiton, MaybeMeibeMaybi, mdwitr0, megafist-dragon, megumiss, mfolofy, MiB119, mihalij, mirjomi, mito551, mlmarcus, morphberry, motixo, mpea3, MrHumanRebel, mynzjerko, NAJEMWEHBE, NebulaeTUT, necrobytes, Nerr, Neutralepflaume, Nickollasgarroio, Nik1313132, NotADeveloperAtAll, NotAkshaltz, nuntax, nvdw1, Obuk0, OmarAlaaeldein, openmubr, OpusOfRivia, otormund, oVolkra, PandaChanMan, pedrovl97-netizen, phantrieu2006-blip, Pharex38, pitxyqq, PoolBoyVI, popgirl993, portastorta, PowerGame2002, Proudnoob4, pskocir, QuantumOracle, qwe4559999, R0hl1k, rdj415, ReVictory-RDNA3, rinsrevenge, ripsnortntear, rison1337, Robilol, rodziggy, Rohan03x, rtho782, RussianSanta12, ryakos, s3lverd, sabir00311, sanleesam, Sans0001010, SASKOMANDO, Schiffer, screw-44, Selene0623, SergeAx, shadow9owo, shiroaki193, Shura1337, Shweepsi, silverspell03, SixEyedVixen, slashkeyvalue, SlickAmogus, SlyWater, smasimar, SnakeD, somacoder, soothad, SousaTrashBin, sov87, SovietBearz0r, Strykus, subbon, suicidal, switchboy, tckqt, Testgithub-cpu, theolindqvistcode, thesedperson, TibixDev, timorjay, ToLIManl, troyhayes, uttogg, v8816, Vados2343, vanya890, vaststudios, victorportelada, VictoryX-dev, Vikitore11, vMohammad24, Vukolak, weedude12, wh0am-i, x0sman, xdNevermore, XH4, xicvz, XiRIseven, xiuyanawa, XmYx, Xyzstk, yadavsachinX, Yahiake, YCX81, Yoshi-233, YusufDemirtasGit, zaafonin, ZakME, Zedjones, zeldapkmn, ZerefDragnee1l, Zerohoon00.
