# Subterraneum: rozcestník goldenů

Stav k 30. 12. 2026. Autor potvrdil, že main `cec1c7d` na telefonu drží. Opravy pravidel R1 a R2 jsou v main (`0e17cef`, v0.9.35).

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
| Podzemí a spojky pater | `PODZEMI.md` | `connectors.ts`, `wellPassage.ts`, `undercroft.ts` | `connectors.test.ts` | **golden**; věci na zemi ve spojce zatím nesdílené |
| Přechody mezi mapami pěšky (švy) | `PODZEMI.md` | `seams.ts`, `connectors.ts`, `landView.ts` | `seams.test.ts` | **golden** |
| Lacus Quercus (patro 6) | `lacus-quercus.md` | `lacusData.ts`, `lacusView.ts`, `maps/static-floors.json` | `lacus.test.ts` | prototyp |
| Palus Moravae (patra 7, 8) | `palus-moravae.md`, `palus-plan.svg` | `palusData.ts`, `palus.ts`, `palusView.ts` | `palus.test.ts`, `connectors.test.ts` | prototyp |
| Hlavní postava | `PISAR-ONDREJ.md` | `hero.ts`, `heroModel.ts`, `catStage.ts` | `hero.test.ts` | **golden**; pro režiséra chybí klid a sed |
| Sedání | `SEDANI.md` | `seats.ts` | `seats.guard.test.ts`, `seats.test.ts` | **golden** |
| Nábytek (gotické křeslo, trámový stůl) | `NABYTEK.md` | `gothicFurniture.ts`, `gothicFurnitureData.ts` | `gothicFurniture.test.ts`, `seats.guard.test.ts` | **golden**; do Celly v editoru |
| Režisér | `REZISER.md` | `director.ts`, `DungeonViewport.tsx` | `director.test.ts` | **golden**; první klapka (moucha) |
| Přátelská moucha v místnosti | `AUTOPILOT.md` | `flyPet.ts` | `flyPet.test.ts` | **golden**; poloviční, toulá se sama |
| Hlášky | `HLASKY-NPC.md` | `speech.ts`, `Banderole.tsx` | `speech.test.ts`, `banderole.test.ts` | **golden** |
| Vlastní poznámky | `POZNAMKY.md` | `notes.ts`, `NotesPage.tsx` | `notes.test.ts` | **golden** |
| Veřejná edice | `VEREJNA-EDICE.md` | `edition.ts`, `editionGate.ts` | `edition.test.ts`, `cellaPublicGame.test.ts` | **golden**; cesta nahoru zavřená, Cella se základem připravená |
| Netopýr a kavka (přátelé, obři, trasy, křídla) | `VESPERTILIO-MONEDULA.md` | `wingedRoutes.ts`, `wingedPet.ts`, `wingedFoes.ts`, `wingedFlight.ts`, `wingedModel.ts` | `winged.test.ts`, `wingedRoutes.test.ts`, `wingedFoes.test.ts`, `wingBeat.test.ts` | **golden**; v dynamické jeskyni se nelétá |
| Vtělení z admin Celly a zobák | `VTELENI.md` | `adminBodies.ts`, `adminFlight.ts`, `beakThings.ts`, `beakModels.ts` | `adminBodies.test.ts`, `adminFlight.test.ts`, `beakThings.test.ts` | **golden**; zobák má zatím jednu věc, zakázka žádná |
| Admin Cella | `ADMIN.md` | `admin.ts`, `edition.ts`, `adminFlight.ts` | `admin.test.ts`, `adminPocket.test.ts`, `adminFlight.test.ts` | **golden**; S1 cela, S2 moucha, S3 let ven, S4 funkce, S7 zkoušení |
| Vybavení Celly a co z ní dostane veřejnost | `CELLA-FUNKCE.md` | `cellaFeatures.ts`, `cellaAdmin.ts`, `maps/cella-public.json`, `CellaListPanel.tsx` | `cellaFeatures.test.ts`, `cellaPublicGame.test.ts` | **golden**; platí ve veřejné edici (S5) |
| Zkoušení v admin Celle (obloha, věci, výkon) | `ZKOUSENI.md` | `adminTrial.ts`, `frameMeter.ts`, `AdminTrialPanel.tsx` | `adminTrial.test.ts` | **golden** (S7) |
| Živý model kláštera na stole | `MODEL-KLASTERA.md` | `abbeyModel.ts`, `abbeyTable.ts`, `abbeyView.ts`, `AbbeyModelView.tsx` | `abbeyModel.test.ts` | **golden** (S6) |
| Let venku (oknem nad klášter) | `LET-VENKU.md` | `outdoorFlight.ts`, `outdoorRayIndex.ts`, `renderer3d.ts` | `outdoorFlight.test.ts`, `outdoorRayIndex.test.ts` | **golden**; zatím moucha |
| Letci (profil letu) | `LETCI.md` | `flyers.ts`, `muscaMotion.ts` | `flyers.test.ts` | **golden**; zatím moucha |
| Základy v Deníku | `ZAKLADY.md` | `handbook.ts`, `LorePage.tsx` | `handbook.test.ts` | **golden** |
| Hraní offline | `OFFLINE.md` | `offline.ts`, `offlineFiles.ts`, `public/sw.js`, `OfflinePanel.tsx` | `offline.test.ts`, `pwa.test.ts` | **golden** |
| Uložená hra | `SAVEGAME-ZASADY.md` (P), `CLAUDE.md` | `saveState.ts`, `qa/ulozene-hry/` | `savedGames.test.ts` | zásada platí, hotový krok 1 z 5 |
| D&D a boj | `PRAVIDLA-DND.md` | `dndRules.ts`, `engine.ts` | `rulesGolden.test.ts`, `dndRules.test.ts`, `combatParity.test.ts` | **golden**, otevřený strop bonusu (R4) |
| Hlavička místa (čas, počasí, teplota) | `HLAVICKA.md` | `placeStatus.ts`, `titleAtmosphere.ts` | `placeStatus.test.ts` | **golden**; teplota jen na zobrazení |
| Topení, dřevo, troud | `TOPENI.md` | `stove.ts`, `woodcutting.ts`, `cellaStove.ts` | `stove.test.ts`, `cellaStove.test.ts` | **golden**; kamna zatím jen v Celle |
| Progrese | `PRAVIDLA-DND.md` §2 | `engine.ts` (strop úrovně 3) | `rulesGolden.test.ts`, `partyGear.test.ts`, `expeditionResult.test.ts` | rozšíření čeká na uložené hry |
| Předměty, zbraně | `zbrane-navrh.md`, `zbrane-projekt.md` (P) | `itemCatalog.ts`, `weaponModels.ts`, `voxFile.ts`, `assets/subterraneum/weapons/` | `cabinets.test.ts` | v main, `weapons.json` chybí |
| Crafting | **chybí** | `survivalRecipes.ts` | neurčen | v main |
| Questy | `QUEST-GENERATOR-SPEC.md`, `-REVIZE.md` (P) | `src/game/quests/` | `quests/*.test.ts` | v main |
| Jeskyně a světy | `JESKYNE-GENERATOR.md` (P) | `src/game/world/` | `world/*.test.ts` | v main, světy 1. etapa |
| Nepřátelé a modely | `GRAFICKY-STANDARD.md` (P), `PREHLED.md` | `creatureSkin.ts`, `assets/subterraneum/models/` | `creatureModels.test.ts` | standard čeká na schválení |
| Stavby a díly | `stavby-koncept.md` (P) | `assets/subterraneum/cloister/`, `cemetery/`, `tools/export_*.py` | **chybí** | návrh |
| Zvuky | `PREHLED.md` (soupis) | `audio/catalog.ts`, `audio/synth.ts` (psané kódem), `assets/subterraneum/audio/` | `audioEvents.test.ts` | v main |
| Světlo v domě | `SVETLO.md` | `houseLight.ts` | `houseLight.test.ts` | **golden**; čeká na další ladění |
| Nebe a počasí | `navrh-pocasi-cas-rocni-doby.md` (P) | `sky.ts`, `outdoorSky.ts`, `astro.ts` | `sky`, `outdoorSky`, `astro` testy | v main, kroky 1–3 |
| Pohyb | `schody-a-vyskovy-pohyb-navrh.md` (P) | `ground.ts`, `body.ts`, `leap.ts` | `ground`, `body`, `movement` testy | v main, etapa 1 |

## Díly k opětovnému použití

| Co | Kde |
|---|---|
| Chléb v košíku, sýr, drobky (`JIDLO.md`) | `foodModels.ts` |
| Obchůzka letce po zastávkách s odpočinkem ([VESPERTILIO-MONEDULA.md](VESPERTILIO-MONEDULA.md)) | `createWingedPet` v `wingedPet.ts`, data `wingedRoutes.ts` |
| Mávání ptačích a netopýřích křídel | `wingBeat` v `wingedFlight.ts` |
| Malá věc ve světě, kterou donese pták ([VTELENI.md](VTELENI.md)) | `BEAK_THINGS` v `beakThings.ts`, `createBeakModel` v `beakModels.ts` |
| Autopilot mouchy: místa přistání a volná chůze po stěnách a klenbě (`AUTOPILOT.md`) | `flyAutopilot.ts`, vzor míst `cellaTray.ts` |
| Mušší zrak (fasety a falešné barvy nad hotovým snímkem) | `MuscaVision` v `muscaVision.ts` |
| Pavoučí zrak, lezení s vláknem a chvění ([ARANEA.md](ARANEA.md)) | `AraneaVision`, `araneaMotion.ts`, `araneaSense.ts` |
| Schránka na knihy, svitky a mapy ([KNIHOVNA.md](KNIHOVNA.md)) | `library.ts`, `LibraryShelf.tsx` |
| Mapa kláštera na pergamenu z dat hry | `MonasteryMap.tsx` |
| Zmenšenina kláštera z dat hry, na stůl i do okna ([MODEL-KLASTERA.md](MODEL-KLASTERA.md)) | `buildAbbeyModel` v `abbeyModel.ts` |
| Okno s 3D předmětem v plném rozlišení, ovládání myší, prsty i klávesami, popisky bez překryvů | `AbbeyModelView.tsx`, `abbeyView.ts` (`placeLabels`) |
| Jiná hodina, počasí a období nad živou oblohou ([ZKOUSENI.md](ZKOUSENI.md)) | `triedAtmosphere` v `adminTrial.ts`, `skyDay` v `sky.ts` |
| Měřič snímků a zátěže kreslení ([ZKOUSENI.md](ZKOUSENI.md)) | `FrameMeter` v `frameMeter.ts` |
| Schody | `createStairUp`, `createStairDown` v `stairwell.ts` |
| Kolize s tím, co je venku nakresleno ([LET-VENKU.md](LET-VENKU.md)) | `OutdoorRayIndex` v `outdoorRayIndex.ts` |
| Vítr psaný kódem (titulní obrazovka, let venku) | `TitleWeatherAudio` v `audio/titleWeatherAudio.ts`, `setState(hraje, déšť, vítr)` |
| Otevřená skříň | `createOpenCabinet` v `cellaCabinets.ts` |
| Sekera opřená o koš, hlavou na zemi ([CELLA-FUNKCE.md](CELLA-FUNKCE.md)) | `createStandingAxe`, `STANDING_AXE` v `cellaCabinets.ts` |
| Skrytí věcí v místnosti jedním seznamem (kreslení, obsluha, kolize, sedání, zvuk) ([CELLA-FUNKCE.md](CELLA-FUNKCE.md)) | `cellaFeatures.ts`; zatím jen Cella |
| Autorský náhled veřejné edice s otevřenou zavřenou oblastí ([VEREJNA-EDICE.md](VEREJNA-EDICE.md)) | `housePreview` v `edition.ts`, `?edice=verejna&dum=1` |
| Model zbraně z `.vox` | `loadWeaponModel` v `weaponModels.ts` |
| Klenební pole ambitu | `assets/subterraneum/cloister/`, `cloisterView.ts` |
| Hřbitovní zeď, náhrobky, kříž | `assets/subterraneum/cemetery/`, `cemeteryView.ts` |
| Tenké stěny mezi poli | `undercroft.ts` |
| Spojka dvou pater | `CONNECTORS` v `connectors.ts` |
| Sedlová střecha | `gable` v `precinctView.ts` (lokální funkce, před sdílením vytáhnout) |
| Přímé pochozí rameno 18 stupňů (hloubka 3,2 m, délka 6,12 m) | `flight.ts` (rozměry), `flightView.ts` (hrany stupňů). Použito v chodbě z krypty a ve schodech kostela |
| Pochozí schody otvorem v podlaze s přechodem patra | vzor `churchStair.ts`, hlídá `churchStair.test.ts`; souřadnice kostela jsou zatím napevno |
| Točité schody s vedeným stoupáním (cesta po metrech) | `spiral.ts` (obecné), vzor použití `churchTower.ts`, hlídá `churchTower.test.ts`; ve volném pohledu vede `DungeonViewport.tsx` |
| Rameno mezi patry: zastávky mřížky, ohlédnutí v zatáčce, vedení ve volném pohledu, obdélníky pochozí plochy | `stairFlight.ts` (bez míst a kreslení), vzor `FLIGHTS` v `churchTower.ts`, hlídá `churchTowerTop.test.ts` |
| Jedny točité schody s podestami na více patrech | `onward` v `churchTower.ts` (rameno na každé patro); starý save z jednoho dlouhého ramene převede `upperStairPlace` |
| Patra nad stejnými poli (kruchta, triforium, krov s římsami, zvonice, vyhlídka): výška, místa na stání, plochy volného pohledu, prkna pro zvuk kroku (`planks`) | `FLOORS` v `churchTower.ts`, úrovně v `world/caveLevels.ts`, hlídá `churchTowerTop.test.ts` |
| Hlídač pater a schodů proti modelu: oko nikde blíž než 20 cm (jinak obraz problikává), pod nohama vždy podlaha | `modelClearance.ts`, vzor `churchFloors.test.ts` |
| Venku a pod střechou podle výšky oka: déšť a sníh na římsách, sucho na lávce pod hřebenem | `underRoof`, `dryFrom`, `ROOF_STOREY`, `HIGH_ROOFED`, `LEDGES` v `churchView.ts`, hlídá `churchView.test.ts` |
| Hrany stupňů točitých schodů | `nosingGeometry` v `spiralView.ts` |
| Průchod vyříznutý do hotového modelu (i jen z vybraného materiálu), konec řezu zakončený sloupkem | `cutModel`, `endPost` v `modelPassage.ts`; vzor `LOOKOUT_PASSAGES` a `STOREY_CUTS` v `churchTower.ts`, řeže `openPassages` v `churchView.ts`, hlídá `modelPassage.test.ts` |
| Krok na dubových schodech, psaný pro Web Audio (čtyři prkna, jedno vrže) | `stepOak` v `audio/catalog.ts`, `audio/synth.ts`; ramenu se zapne `wood:'oak'` v `churchTower.ts` |
| Hlášková páska | `speak()` v `engine.ts` |
| Kachlová kamna s ohněm za dvířky a proutěný koš s poleny ([TOPENI.md](TOPENI.md)) | `createCellaStove`, `createStoveFire`, `createCellaFirewoodBasket` v `cellaStove.ts` |
| Topení a sekání dřeva (pravidla, zvuky) | `stove.ts`, `woodcutting.ts`, `axeChop` a `flintStrike` v `audio/catalog.ts` |
| Louč v ruce postavy nebo v držáku (s plamenem) | `createWorldTorch` v `worldTorch.ts` |
| Dlouhá hůl opřená o zem | `staffVoxels(foot)` v `voxelWeapons.ts` |
| Model, písař s holí a loučí | `dressHero` v `heroModel.ts` |

Karty u těchto dílů zatím nejsou, kromě pásky, spojek, jídla a autopilota.
