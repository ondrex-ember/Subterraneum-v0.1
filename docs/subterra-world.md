# Subterra — průlom / v6

## Použití

- Původní brána v patře II zůstává na (7,7), nová stěna k průlomu je (6,8), přístup z (6,7). Rozpraskaná stěna má akci F/klik. Krumpáč ze Scriptoria (až po zapojení hosta) uspěje okamžitě; jinak SIL DC14, hluk/světlo, třetí pokus uspěje. Po otevření stačí krok nebo F. Návrat: pevná značka za vstupem.
- Ručně navržené 32×32 podzemí: pět orientačních míst, velká vysoká síň s dekorativní nechozenou galerií, jezírko, důlní dílo, kaple. Tři pevné východy: sever severozápadního chunku, východ severovýchodního a jih jihovýchodního.
- `npm run dev` → `?worldPreview=1` (vývojářská mapa, seed a přepínání souřadnic); `?caveDev=1` (vývojářské zkratkové zahájení před průlomem s krumpáčem, bez autosave). Běžný build zkratky neaktivuje.
- Ze sklepa žebříkem do Foculu, akce „Ukončit výpravu · návrat živý“ a potvrzení. Cíl u brány je označen zvlášť (strážce má roli `guardsObjective`, ne pevné runtime ID). Výsledek zůstane uložený a export lze stáhnout i z titulku. Žádné automatické připsání do Scriptoria. Viz [návrh příjemce](scriptorium-receiver.md).

## Architektura / pořadí kontrol

| PR etapa | Dodaná část |
|---|---|
| 0 | výchozí [audit](PR0-baseline.md) |
| 1 | LocationId = FloorId \| 3, mapový přístup a LRU, 256bit průzkum |
| 2 | v6 sparse changes, záloha v5 i mezitím nasazeného v6 bez world, ochrana poškozených dat, archiv výsledků |
| 3 | průlom, pevná venkovní hranice jeskyně, cesta zpět |
| 4 | deterministická geometrie, náhled, test 10 000 chunků |
| 5 | Three.js okno 3×3, priorita, dispose, streaming, mlha, světla, automapa |
| 6 | dva typy protivníků, omezené zásoby, pět ručních míst |

Etapy 1–6 jsou úzce typově provázány v integračním návrhu, nikoli samostatně nasazované dílčí změny. `renderer25d.ts` zůstává beze změny; jeho mrtvý legacy modul byl vyloučen z aktivního TypeScript buildu, sdílené animační typy jsou v `viewportAnimState.ts`.

Globální tile/chunk souřadnice, verze 1, 16×16, 3 m, záporné souřadnice. Geometrie, kořist a nepřátelé mají vlastní hashované RNG proudy nezávislé na bojových kostkách. Všechny průchody i ostatní průchozí dlaždice vygenerovaného chunku jsou propojené. Cachované chunky jsou immutable. Ukládají se původní patra a změny, nikoli generované dlaždice. Živý nepřítel po opuštění okna resetuje životy; poražení jsou trvale evidováni. Nenáhodné původní statické mapy se nemění kromě průlomu a označení cíle.

Prozatímní **interní** pojistka nového podzemí: nejvýše 8 vybraných zásob (jednotlivá louč, obvaz nebo chléb) za výpravu a XP za prvních 12 překonaných hlubinných nepřátel. Kořist na zemi negeneruje groše, antimonit ani unikátní výbavu; groše (nejvýš 6 za zakázku) vyplácejí jen zakázky, viz níže. Původní ekonomika ani náklady/dostupnost nových výprav se nemění; nepřipsatelný export není ekonomický nárok. Hodnoty jsou konfigurovatelné k samostatnému schválení.

## Zakázky v jeskyni

`src/game/quests/`. Jen patro 3 nového generátoru (`generatorVersion≥2`), zapínají se v panelu „Zakázky“ a berou i odevzdávají u Útočiště. Nejvýš dvě najednou.

- **Odměny** mají vlastní strop mimo limit kořisti: placených je nejvýš 6 zakázek za výpravu (`REWARDED_QUEST_LIMIT`), další jdou dokončit bez odměny. Groše odcházejí do Scriptoria s rozdílem měšce při návratu. Antimonit ani unikátní výbava se nevyplácejí.
- **Ukládání:** `GameState.quests` je nepovinné, `stateVersion` zůstává 6. Poškozenou zakázku načtení zahodí, poškozený celek začne prázdný; výprava se načte vždy.
- **Svět** zakázky nemění trvale nic mimo to, co hráč udělá: cíle jsou volná pole bez kořisti, nápisů a značek. Skener načte nejvýš 12 chunků na jedno hledání.
- **Postup** se vyhodnocuje po každé dokončené akci (`advanceQuests`), takže platí pro krok, boj v tazích i v reálném čase a tlačítko akce.
- **Obsah:** osm jader (`questTemplates.ts`) a šest komplikací. Některé volby mění zakončení i odměnu.
- **Lidé a frakce** (`questActors.ts`): šest postav podle seedu jeskyně, po dvou za Cech kopáčů, Strážce Scriptoria a Táborové hledače. Pověst se ukazuje pod nabídkou.
- **Navazující příběhy** (`storylets.ts`): deset kapitol z dřívějších činů nebo pověsti. Kapitola je třetí nabídka, nejdřív po třech obměnách tabule od minulé, a vypráví se jednou.
- **Nálezy v terénu** (`fieldFinds.ts`): v nově navštíveném chunku od 2. okruhu drobná práce s odměnou na místě. Nabídku na tabuli nemění.

## Testy a otevřená akceptace

```sh
npm run lint
npm run build
node --import tsx --test src/game/*.test.ts src/game/world/*.test.ts
```

10 000 vygenerovaných chunků (10 seedů, kladné i záporné souřadnice): skutečné návaznosti hran, plná konektivita, hustota (40–60 % mimo ruční mapu), pevné východy. Integrační testy cache, save, migrace, průlom a návrat, identita strážce, jednorázový archiv, přidělení krumpáče hostem, omezení meshů a uvolnění geometrie.

Závazná zbývající akceptace před merge: deset minut chůze na skutečném mobilu (FPS, WebGL paměť bez trvalého růstu, dostupnost ovládání). Herní vzhled jeskyně je první iterace; stávající patra ani renderer25d nebyly graficky přepracovány.

## Pavučiny (28. 12. 2026)

- Mladý pavouk nechá v 35 % případů 1 pavučinu. Matka nechá vždy 1–3 a v jejím hnízdě jsou vždy další 1–4. Obojí leží v kokonu.
- Čísla jsou v `src/game/spiderSilk.ts` (`SILK`). Losuje se při smrti pavouka; zkoušky v Bestiáři nic nedávají.
- Výroba v jeskyni: 1 pavučina → 1 vlákno, 3 vlákna → 1 obvaz (`survivalRecipes.ts`). Pavučina ani vlákno se nepřenáší do Scriptoria, obvaz ano.

## Voda, žízeň a stav družiny (29. 12. 2026)

- Žízeň přibývá třetinovým tempem (0,25 % na krok, 400 kroků od napití k vyprahlosti). Doušek z měchu ubírá 50 %.
- U každé vody se stiskem F družina napije dosyta a měch se doplní (`useSource` ve `water.ts`). Tůň v jeskyni stojí 5 Klidu, studna a kohoutek nic. Kohoutek slouží z celého svého pole a z pole před ním.
- **Pravidlo autora:** když se v jeskyni objeví kohoutky, musí také dávat vodu. Stačí je zapsat do `BASINS`.
- Stav družiny skládá `src/game/condition.ts`: tělo, mysl, co právě působí, neduhy. Deník a batoh ho jen ukazují. Neduhy zatím žádné nejsou; až přijdou, mají převzít id a model z Valetudo ve Scriptoriu (`src/data/health.js`: příčina, rada, léčba).

## Za Průlomem vždy jiný svět: generátor v3, 1. etapa (29. 12. 2026)

- **Recept** (`src/game/world/recipe.ts`): tvar, voda, světlo, život a hornina. Je zapsaný v horních bitech seedu, proto je svět dál čistá funkce seedu a neukládá se nic navíc. **Pořadí voleb se nesmí měnit**, nové se přidávají jen na konec; jinak by se přestavěly světy, kde už hráči byli. Bity 13–15 jsou volné pro zdivo (2. etapa).
- **Losování**: živé počasí Olomouce a roční období jen naklánějí váhy. Dva světy po sobě se liší aspoň ve dvou vrstvách, z toho v jedné viditelné. Hlídá `worlds.test.ts`.
- **Kdy se mění** (`src/game/worlds.ts`): po návratu do kláštera nebo ven otevře další sestup nový svět. Přijatá zakázka vede zpátky do svého světa. Posledních 5 světů se pamatuje, podržené se nevytlačí. Z úvodní obrazovky se dá jít do kteréhokoli z nich nebo do nového, se stejnou uloženou hrou.
- **Společné**: jeskyně 1 a 2 se vším, co se v nich stalo, postava, zásoby, deník, klášter, proražený Průlom a hodiny jeskyně (ohně, sběr).
- **Stropy** 8 zásob a XP za 12 hlubinných nepřátel platí na skutečný den, ne na svět.
- **Verze 1 a 2 zůstávají beze změny**; všechny větve v3 visí na `made` v `generateV2.ts`. Výprava ze Scriptoria nemá menu světů; svět se jí vylosuje při prvním sestupu a po návratu do kláštera se mění stejně.
- Další: 2. etapa zdivo ze sklepa a krypty a příhody z Chroniconu, 3. etapa výšky.
