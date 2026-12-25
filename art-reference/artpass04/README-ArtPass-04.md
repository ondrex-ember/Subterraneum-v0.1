# Scriptorium · Subterraneum — Art Pass 04: Zatopená krypta a křoviny za klášterem

Kumulativní vizuální upgrade navazující na Art Pass 01–03. Samostatný RPG prototyp pro budoucí propojení se Scriptoriem a Chroniconem; tato etapa je výhradně výtvarná.

## Spuštění na Windows
1. Rozbalte ZIP.
2. V terminálu VS Code přejděte do složky `dist` (pokud tam již nejste).
3. Spusťte `python -m http.server 8000`.
4. V prohlížeči otevřete http://localhost:8000 (nikoli adresu [::]).
5. http://localhost:8000/?autostart=1 přeskočí úvodní obrazovku.

Vývoj ze zdrojů: v kořeni projektu `npm install --legacy-peer-deps`, `npm run dev`. Nový build: `npm run build`.

## Zatopená krypta
- Nový atlas šesti 256 × 256 px materiálů: vlhké kamenné zdi, dlažba, klenba, vodní hladina, zatuchlá půda a kované železo. Odvozené normálové a drsnostní mapy, studená mlha a chladné okolní světlo v protikladu ke stávající teplé pochodni.
- Voda s jemnou plynulou animací UV a normálové mapy; nepravidelné mělké kaluže s měkkými okraji. Nejde o simulaci tekutiny, původní vodní a plynové herní efekty jsou zachovány.
- Prostorové kamenné sarkofágy se zkosenými víky a reliéfními kříži, umístěné při stěnách mimo osu chodby. Jde o výtvarné objekty, nikoli nová herní políčka či interakce.
- Gotická zapečetěná brána: oblouk, železné pláty, kování, nýty, bronzová rozeta s pečetí. Původní interakce zůstává stejná. Ztlumená červená záře.
- Schody do 1. patra jsou orientovány tak, aby po sestupu nepřekrývaly výhled do chodby.

## Křoviny za klášterem
- Čtyři nové 256 × 256 px materiály: lesní zem, cesta, nízká zídka, krycí kameny.
- Šest typů transparentních spritů: dub, habr, hloh/trn, ostružiník, kapradí a luční vegetace. Seskupené vykreslování (instancing po druzích), ukotvení ke skutečným souřadnicím krajiny a otáčení pouze kolem svislé osy za kamerou. Nízká vegetace má lehký pohyb. Sprity jsou 2D prvky zasazené do 3D prostoru.
- Panoramatická soumraková obloha (1024 × 512 px), skutečný geometrický srpek měsíce, vzdálená gotická silueta. Jde o fiktivní výtvarnou interpretaci středověkého okolí Olomouce, nikoli přesnou rekonstrukci města roku 1465.
- Nízké kamenné zídky místo vysokých bloků při zachování původní neprůchodnosti příslušných polí. Prostorová boží muka s rozsvícenou svící, dřevěný poklop s železným kováním.
- Nezávislé načtení obou výtvarných sad. Pokud sada chybí, zachovává se původní grafika.

## Soubory a integrace
- `src/assets/subterraneum/environment/`: 17 produkčních PNG.
- `src/game/authoredEnvironment.ts`: lokální loader materiálů, spritů a oblohy, instancing, animace vody.
- `src/game/environmentGeometry.ts`: nové prostorové rekvizity a kaluže.
- `src/game/renderer3d.ts`: integrace nové grafiky a atmosféry.
- `src/game/authoredEnvironment.test.ts`: čtyři nové automatické testy.
- `art-reference/artpass04/`: původní výtvarné atlasy, transparentně zpracované produkční PNG ve zdrojích, snímky z reálného testovacího buildu v `engine-preview/`.
- Předchozí výtvarné referenční materiály a dokumentace zůstávají zachovány.

## Ověření
- `npm run lint`, `npm run build` — OK.
- `node --import tsx --test src/game/engine.test.ts src/game/authoredMaterials.test.ts src/game/authoredEnemies.test.ts src/game/authoredEnvironment.test.ts` — 18/18 testů.
- Automatický průchod Chromium (WebGL softwarový renderer) — sklep, porážka Víta, výstup na povrch, vlk, svatostánek, návrat, odemčení mříže, sestup, voda, plyn, přízrak a zapečetěná brána. Desktop 1440 × 900 a emulovaný mobil 390 × 844. Načteno všech 17 nových PNG, celkem 43 PNG, žádné chyby lokálních assetů ani JavaScript výjimky. Testovací prostředí blokovalo externí webfont; vestavěný fallback fungoval.
- Reálné mobilní zařízení a jeho výkon zatím nebyly testovány. Stávající Vite upozornění na velikost bundlu a konfiguraci zůstávají.
- Beze změny: `engine.ts`, `dungeonData.ts`, mapy, průchodnost, pravidla, statistiky, generování, souboje, interakce, HUD, audio a závislosti. Napojení Scriptorium/Chronicon je nadále odloženo.

## Další etapa — Art Pass 05 (návrh)
Finální polish atmosféry, titulní obrazovky a vizuální zpětné vazby interakcí; doladění detailů krypty a rostlin podle praktického testování.
