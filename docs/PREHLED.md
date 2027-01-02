# Přehled assetů a zvuků

Stav k 30. 12. 2026, main `cec1c7d`. Sestaveno skriptem z obsahu repa; ručně jen poznámky. Po přidání souborů se sestavuje znovu.

V `src/assets` je 462 souborů (obrázky, modely, zvuky, písma), 53,7 MB.

## 3D modely

Než vznikne nový, podívej se sem.

| Soubor | kB | Načítá |
|---|---|---|
| `characters/ondrej.glb` | 875 | `heroModel.ts` |
| `church/chodba.glb` | 369 | `churchView.ts`, `undercroftView.ts` |
| `church/kostel_inner.glb` | 4917 | `churchView.ts`, `undercroftView.ts` |
| `church/kostel_lod.glb` | 3885 | `churchView.ts`, `undercroftView.ts` |
| `church/kostel_outer.glb` | 5504 | `churchView.ts`, `undercroftView.ts` |
| `church/krypta.glb` | 2623 | `churchView.ts`, `undercroftView.ts` |
| `church/portal.glb` | 320 | `churchView.ts`, `undercroftView.ts` |
| `models/cave_dog.glb` | 443 | `creatureSkin.ts` |
| `models/giant_rat.glb` | 447 | `creatureSkin.ts` |
| `models/giant_snake.glb` | 621 | `creatureSkin.ts` |
| `models/giant_toad.glb` | 529 | `creatureSkin.ts` |
| `models/spider_mother.glb` | 606 | `creatureSkin.ts` |
| `models/spiderling.glb` | 623 | `creatureSkin.ts` |
| `models/stone_giant.glb` | 1156 | `creatureSkin.ts` |
| `models/wolf.glb` | 455 | `creatureSkin.ts` |
| `figures/abbot.glb` | 568 | `monasteryFigures.ts` ho nenačítá |
| `figures/augustin.glb` | 2391 | `monasteryFigures.ts` |
| `figures/bernard.glb` | 1855 | `monasteryFigures.ts` |
| `figures/brother.glb` | 615 | `monasteryFigures.ts` |
| `weapons/axe.vox` | 7 | `weaponModels.ts` |
| `weapons/halberd.vox` | 12 | `weaponModels.ts` |

Zbraně s vlastním souborem jsou jen sekera a halapartna. Meč, dýku, hůl, cep a štít staví kód (`firstPersonWeapons.ts`).

## Zvuky

164 souborů WAV, 152 zvukových ID v `src/game/audio/catalog.ts`. Každý soubor je v katalogu a žádný v katalogu nechybí.

| Skupina | Souborů | Jména |
|---|---|---|
| Nepřátelé a zvířata | 87 | `wolf-*`, `spider-*`, `toad-*`, `giant-*`, `dog-*`, `rat-*`, `snake-*`, `wraith-*`, `miner-*`, `minerwraith-*`, `vit-*`, `enemy-*`, `ghost-*`, `spirit-*`, `bite-*`, `animal-*`, `human-*`, `hatch-*` |
| Kočka | 5 | `cat-*` |
| Kroky a pohyb | 14 | `step-*`, `boot-*`, `cloth-*`, `pivot-*`, `stone-*`, `splash-*` |
| Prostředí | 10 | `amb-*`, `drip-*` |
| Zbraně a zásahy | 28 | `flail-*`, `shield-*`, `body-*`, `staff-*`, `dagger-*`, `blade-*`, `weapon-*`, `pick-*`, `metal-*`, `near-*` |
| Akce a předměty | 20 | `parley-*`, `torch-*`, `bandage-*`, `gate-*`, `smoke-*`, `breath-*`, `chalk-*`, `cough-*`, `prayer-*`, `rummage-*` |

Od sestavení tabulky přibyly mimo jiné `flint-strike` a `axe-chop` (karta `TOPENI.md`); 31. 12. je v repu 172 souborů WAV.

Bez souboru: 4 varianty kroku na dubových schodech (`step-oak-1` až `-4`) a kryt modelu kláštera (`model-lid`) vznikají kódem v `audio/synth.ts` při načtení zvuků.

## Soubory, na které hra neodkazuje

Nic jsem nesmazal. Do nasazení se kopírují, telefon je ale nestahuje.

| Co | MB | Poznámka |
|---|---|---|
| `public/assets/aistudio/` | 13,8 | obrázky a textové zálohy starých zdrojáků z AI Studia |
| `src/assets/images/*.jpg` | 2,3 | 4 obrázky; kopíruje je doplněk ve `vite.config.ts` |
| `monastery/figures/abbot.glb` | 0,6 | starší model opata; hra ukazuje `bernard.glb` |

Obrázky bylin, koček a kůže tvorů (`-px.png`) se načítají podle složeného jména, proto se v kódu nedají najít textem. Jsou používané a do tabulky nepatří.

## Co stahuje telefon při startu

Změřeno z `vite build` 30. 12. (po kompresi):

| Soubor | MB přenesených | Z toho vloženo přímo do skriptu (před kompresí) |
|---|---|---|
| `main-*.js` | 17,2 | zvuky 21,5 MB, obrázky 2,3 MB |
| `src-*.js` | 7,7 | obrázky 8,2 MB |
| 2 × CSS | 0,8 | |
| **Celkem** | **asi 26** | 3D modely se stahují až ve chvíli potřeby |

Vkládání zvuků do skriptu je záměr (`audio/bank.ts`: samostatné sestavení, funguje bez internetu). Cena je, že každý nový zvuk nebo obrázek prodlouží první načtení. **Návrh:** toto číslo sledovat při každém dodání a určit strop.
