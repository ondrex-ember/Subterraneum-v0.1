# SILVA 7.12 – Stezky za klášterem
Kumulativní vydání SILVA 7.11 + 7.12 založené na public commit 5e9c232f00706c4d603ae73a86f860a2e98c30c7 (Aranea). Změny jsou omezené na Kraj, jeho editor a lesní zvuk. Neobsahuje přepsání Aranea Lux (spiderModel.ts).

## Instalace
Rozbal ZIP **do kořene** repozitáře, sloučit adresáře src/ a docs/. ZIP obsahuje pouze změněné a nové soubory včetně WAV. Není to build složený z duplicitních stromů zdrojového kódu. Pokud již máš SILVA 7.11, ZIP ji aktualizuje. Pro vlastní mapu nejdřív zálohuj src/maps/static-floors.json a přenes změny po porovnání diffu; nikdy nepřepisuj své necommitnuté úpravy bez kontroly.

Alternativa, pokud ještě nemáš v7.11:
    git apply --check Subterra_Silva_v7.12.patch
    git apply Subterra_Silva_v7.12.patch
Nepoužívat obě metody současně. Poté npm run lint, npm run build. Kompletní testy:
    node --import tsx --test src/game/*.test.ts src/game/world/*.test.ts

## Les
Kraj (patro 0), 9×16. Do zahrady a kláštera se vstupuje po původní mapě; nový les začíná na (6,7), jižně od (6,6). Původní vstupy, statické podzemí, souboj, kolize a formát uložení zůstávají.
- Propojené, nepravidelné stezky, přechody z listí do hlíny, úzké odbočky, měkké svahy; na průchozích spojnicích pohyb zůstává na rovině. Jedná se o vizuální výšku terénu, nikoli novou mechaniku vertikálního pohybu.
- Rozložité 3D buky, lišejník a mech, kořenové schůdky a kamenná boží muka (dekorace, nikoli nová svatyně/loot). Vrstva vzdáleného lesa pokračuje až do mlhy; padající listí má omezený pool.
- Nová tišší prostorová lesní ambientní smyčka amb-silva.wav (17 s, 24 kHz stereo, upravený přechod a hlasitost; Sound). Přepíná se pouze při vstupu do Silva, zachovává stávající mix, hudbu a lesní kroky. Audio bylo ověřeno technicky, nikoli poslechem na sluchátkách v tomto prostředí.
- Počasí nadále střídá klid/mlhu/mrholení po 28 krocích.
- Starý nezměněný save s 9×8 mapou se rozšíří; zcela nezměněná ukázková mapa Silva 7.11 se při načtení aktualizuje na 7.12. Upravené mapy zůstanou beze změny včetně metadat; dostanou nový renderer. Nové atributy jsou nepovinné.

## Editor
Otevři editor.html, Statická patra → Patro 0 → SILVA → Kamera k lesní stezce.
- Původních 6 povrchů a nyní 46 modelů. Štětec, obdélník, výplň, kapátko, inspektor a JSON export.
- Lesní stezka: šířka 1–2,7 m, zákrut −0,65 až +0,65 m. Napojení sousedních průchozích polí je automatické. Zákrut neodsouvá logický střed hracího pole, nemění kolizi. Na zablokovaném poli se cesta nevytvoří; změň druh pole na floor, chceš-li ho otevřít.
- Vytvarovat lesní břeh: 0–1,6 m, samostatný vizuální štětec. Stejná nastavení v Silva inspektoru. Modely na lesních polích se ukotvují na výšce břehu.
- Měřítko, rotace, seed a běžný přepínač kolize zůstávají. 2D mapa zobrazuje trasu v jejím tvaru, živý náhled užívá herní renderer.
- Na statickém hostingu použij Export JSON; na lokálním Vite Uložit do repa. Vlastní mapu neurčuj podle screenshotu; exportuj její JSON dříve, než rozbalíš kumulativní mapový soubor.

## Ověření
313/313 automatických testů, npm run lint, produkční build. Prohlídka ve skutečném rendereru Chromium a 3D editoru; nastavení stezky/břehu, export JSON a undo/redo. Přímé záběry:
    ./?playtest=0,6,7,2
    ./?playtest=0,6,9,2
    ./?playtest=0,4,10,2
    ./?playtest=0,3,12,1
Skutečné mobilní FPS zatím neměřeno. Všechny nové tvary jsou procedurální 3D pixel-art, reference z fotografií je výtvarná, nikoli fotogrammetrická.
