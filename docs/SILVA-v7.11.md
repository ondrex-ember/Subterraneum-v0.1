# SILVA – les za klášterem (v7.11)
Základ: veřejný commit `5e9c232f00706c4d603ae73a86f860a2e98c30c7` (Aranea).

## Nasazení
Rozbal změnový ZIP **do kořene** Subterraneum-v0.1 (složky src/ a docs/ se sloučí). Případně aplikuj git patch z kořene projektu:
    git apply --check Subterra_Silva_v7.11.patch
    git apply Subterra_Silva_v7.11.patch
Nepoužívej ZIP a patch současně. Nepřidávej nad adresář src další složku typu overlay.
Pak:
    npm run lint
    npm run build
    node --import tsx --test src/game/*.test.ts src/game/world/*.test.ts
Na starší lokální pracovní větvi nebo při vlastních změnách nejdřív zkontroluj git diff. Balíček nemění předchozí samostatný Aranea Lux (spiderModel.ts).

## Hra
Kraj (patro 0) má 9 × 16 polí místo 9 × 8. Původní souřadnice, poklop (4,6), vstup do kláštera (6,4), svatyně i nepřátelé zůstali. Z východní strany dojdi na (6,6), otoč se na jih a pokračuj na (6,7), kde začíná les. Ukázková oblast obsahuje osm nových řádků, březový háj, skalky a smíšený les. Přímý test: `./?playtest=0,6,7,2` (pozor: herní playtest je stávající funkce hry).
Žádná nová tlačítka v boji, loot, lov ani změna pravidel. Les je výtvarná a editorová etapa. Osvětlení matné; vizuální počasí po 28 krocích přechází mezi klidem, mlhou a mrholením, bez účinku na mechaniky. Audio navazuje na existující groveBed a soil/stone podle terénu. Výška terénu zatím vychází ze stejné roviny jako Kraj.

## Map Builder
1. Otevři editor.html, zvol Statická patra → Patro 0 (Křoviny).
2. V levém panelu SILVA zvol Kamera k lesní stezce.
3. Vyber jeden ze šesti povrchů a hustotu. Štětec, obdélník a výplň jsou normální nástroje editoru.
4. V nabídce 42 variant vyber model, volitelně blokuj pohyb, stiskni Umístit model a klikni na mapu.
5. V inspektoru vyber povrch, model, hustotu, měřítko, natočení, seed. Blokovat pohyb přepíná běžnou kolizi celého pole (bush_wall/floor), nikoli fyzikální kolizi tvaru.
6. Ulož do repa (Vite lokální režim) nebo Export JSON a nahraď `src/maps/static-floors.json` (statický hosting). Živý 3D náhled používá stejný renderer jako hra.
Původní 9×8 lokální návrh lze rozšířit tlačítkem Připojit ukázkový les 8×8. U jiné vlastní mapy se nic automaticky nepřepisuje; lze použít běžné zvětšení mapy a štětce.

## Zdrojové body
- `src/game/silvaData.ts` – 42 variant a 6 materiálů, validace, deterministická mapa, vizuální počasí.
- `src/game/silvaRenderer.ts` – skutečná procedurální 3D geometrie, pixelové materiály, matné osvětlení, baked přechody terénu a vzdálené stromy; malé rekvizity a větve se jemně hýbou.
- `src/editor/SilvaPanel.tsx` / `silvaBrush.ts` – štětce a inspektor.
- `src/maps/static-floors.json` – mapa, 3 pojmenované lesní zóny.
- `src/game/mapBlueprints.ts` – serializace a bezpečné rozšíření původní mapy.
- `src/game/saveState.ts` – staré standardní mapy se rozšíří pouze při načtení a jen při shodě původní geometrie; upravené mapy zůstanou beze změny. Formát save zůstává v6.

## Ověření
TypeScript a produkční build prošly. 309/309 testů na veřejném základu, včetně pěti nových testů SILVA (mapa, kompatibilita, 42 assetů, kolize a zvuk, serializace, 3D geometrie). Živý náhled a změny v inspektoru byly ověřeny v Chromium se softwarovým WebGL. Nepoužívají se externí modely ani další runtime knihovny. Reálné mobilní FPS zatím nebylo změřeno; vizuální modely jsou první stylizovaný low-poly pixel-art pass, nikoli fotogrammetrie ani hotový import konceptových obrázků.
