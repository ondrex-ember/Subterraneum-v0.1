# Subterraneum: rozcestník goldenů

Stav k 30. 12. 2026. Autor potvrdil, že main `cec1c7d` na telefonu drží. S opravami pravidel R1 a R2 (čekají na commit): typová kontrola čistá, testy 769 / 769, build prošel.

**Golden = data + karta + hlídač + náhled.** Rámec: `claude/poradek-a-goldeny-navrh.md` (Projekt, návrh).
Pořadí prací: `ROADMAP.md`. Modely a zvuky: `PREHLED.md`.

## Než začneš něco nového
1. Najdi oblast v tabulce a přečti kartu.
2. Díl nebo zvuk vezmi hotový; nový jen když chybí.
3. ID se jen přidávají, nepřejmenovávají.

## Oblasti

**(P)** = dokument je jen v Projektu, v repu není.

| Oblast | Karta | Kde to žije | Hlídač | Stav |
|---|---|---|---|---|
| Mapa | `JADRO-MAPY.md`, `jadro-mapy.json` | `precinctData.ts`, `maps/precinct-edits.json` | `precinctLock.test.ts` | **uzamčeno** |
| Hlášky | `HLASKY-NPC.md` | `speech.ts`, `Banderole.tsx` | `speech.test.ts`, `banderole.test.ts` | **golden** |
| Uložená hra | `SAVEGAME-ZASADY.md` (P), `CLAUDE.md` | `saveState.ts`, `qa/ulozene-hry/` | `savedGames.test.ts` | zásada platí, hotový krok 1 z 5 |
| D&D a boj | `PRAVIDLA-DND.md` | `dndRules.ts`, `engine.ts` | `rulesGolden.test.ts`, `dndRules.test.ts`, `combatParity.test.ts` | **golden**, otevřený strop bonusu (R4) |
| Progrese | `PRAVIDLA-DND.md` §2 | `engine.ts` (strop úrovně 3) | `rulesGolden.test.ts`, `partyGear.test.ts`, `expeditionResult.test.ts` | rozšíření čeká na uložené hry |
| Předměty, zbraně | `zbrane-navrh.md`, `zbrane-projekt.md` (P) | `itemCatalog.ts`, `weaponModels.ts`, `voxFile.ts`, `assets/subterraneum/weapons/` | `cabinets.test.ts` | v main, `weapons.json` chybí |
| Crafting | **chybí** | `survivalRecipes.ts` | neurčen | v main |
| Questy | `QUEST-GENERATOR-SPEC.md`, `-REVIZE.md` (P) | `src/game/quests/` | `quests/*.test.ts` | v main |
| Jeskyně a světy | `JESKYNE-GENERATOR.md` (P) | `src/game/world/` | `world/*.test.ts` | v main, světy 1. etapa |
| Nepřátelé a modely | `GRAFICKY-STANDARD.md` (P), `PREHLED.md` | `creatureSkin.ts`, `assets/subterraneum/models/` | `creatureModels.test.ts` | standard čeká na schválení |
| Stavby a díly | `stavby-koncept.md` (P) | `assets/subterraneum/cloister/`, `cemetery/`, `tools/export_*.py` | **chybí** | návrh |
| Zvuky | `PREHLED.md` (soupis) | `audio/catalog.ts`, `assets/subterraneum/audio/` | `audioEvents.test.ts` | v main |
| Nebe a počasí | `navrh-pocasi-cas-rocni-doby.md` (P) | `sky.ts`, `outdoorSky.ts`, `astro.ts` | `sky`, `outdoorSky`, `astro` testy | v main, kroky 1–3 |
| Pohyb | `schody-a-vyskovy-pohyb-navrh.md` (P) | `ground.ts`, `body.ts`, `leap.ts` | `ground`, `body`, `movement` testy | v main, etapa 1 |

## Díly k opětovnému použití

| Co | Kde |
|---|---|
| Schody | `createStairUp`, `createStairDown` v `stairwell.ts` |
| Otevřená skříň | `createOpenCabinet` v `cellaCabinets.ts` |
| Model zbraně z `.vox` | `loadWeaponModel` v `weaponModels.ts` |
| Klenební pole ambitu | `assets/subterraneum/cloister/`, `cloisterView.ts` |
| Hřbitovní zeď, náhrobky, kříž | `assets/subterraneum/cemetery/`, `cemeteryView.ts` |
| Tenké stěny mezi poli | `undercroft.ts` |
| Sedlová střecha | `gable` v `precinctView.ts` (lokální funkce, před sdílením vytáhnout) |
| Hlášková páska | `speak()` v `engine.ts` |

Karty u těchto dílů zatím nejsou, kromě pásky.
