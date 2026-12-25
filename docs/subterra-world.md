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

Prozatímní **interní** pojistka nového podzemí: nejvýše 8 vybraných zásob (jednotlivá louč, obvaz nebo chléb) za výpravu a XP za prvních 12 překonaných hlubinných nepřátel. Žádné generované groše, antimonit nebo unikátní výbava. Původní ekonomika ani náklady/dostupnost nových výprav se nemění; nepřipsatelný export není ekonomický nárok. Hodnoty jsou konfigurovatelné k samostatnému schválení.

## Testy a otevřená akceptace

```sh
npm run lint
npm run build
node --import tsx --test src/game/*.test.ts src/game/world/*.test.ts
```

10 000 vygenerovaných chunků (10 seedů, kladné i záporné souřadnice): skutečné návaznosti hran, plná konektivita, hustota (40–60 % mimo ruční mapu), pevné východy. Integrační testy cache, save, migrace, průlom a návrat, identita strážce, jednorázový archiv, přidělení krumpáče hostem, omezení meshů a uvolnění geometrie.

Závazná zbývající akceptace před merge: deset minut chůze na skutečném mobilu (FPS, WebGL paměť bez trvalého růstu, dostupnost ovládání). Herní vzhled jeskyně je první iterace; stávající patra ani renderer25d nebyly graficky přepracovány.
