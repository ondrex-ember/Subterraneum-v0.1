# Veřejná edice (golden)

**Stav: golden od 31. 12. 2026. Krok 1: cesta nahoru zavřená. Krok 2 (S5, 2. 1. 2027): veřejná Cella má jen základ, dům je zatím dál zavřený.**

Jeden engine, jedny assety, dvě edice. Veřejná má otevřené jen ověřené oblasti.

## Co je otevřené

Jediné místo: `PUBLIC_OPEN` v `src/game/edition.ts`.

| Oblast | Patra | Veřejná edice |
|---|---|---|
| `underground` | sklepy, krypta, jeskyně, studniční chodby, pod kostelem | otevřeno |
| `house` | Foculus, Cella, refektář, severní křídlo | zavřeno; Cella je připravená, uvolní se přidáním `'house'` |
| `surface` | klášter venku a okolí | zavřeno |

## Veřejná Cella
- Co v ní veřejnost má, říká `src/maps/cella-public.json` ([CELLA-FUNKCE.md](CELLA-FUNKCE.md)). Dnes: psací stůl, postel, umyvadlo, truhla, kamna se sekerou, křeslo, trámový stůl s živým modelem kláštera, obě okna. Kočka zůstává.
- Ostatní v cele není: nekreslí se, nedá se obsloužit a nepřekáží. Musca a Aranea se nenabízejí v HUD, boji ani v Deníku.
- Dokud je les zavřený, kamna říkají, že cesta do lesa je zatím zavřená.
- Seznam hlídá jen Cellu. Foculus, refektář a severní křídlo se otevřou tak, jak jsou dnes; před uvolněním domu je projdi.

## Jak to drží

- Každý přechod prochází jednou kontrolou (`holdBack` v `editionGate.ts`), takže i nově přidaná cesta nahoru je zavřená.
- Uložená hra ze zavřené oblasti pokračuje ve sklepech, batoh a postavy zůstávají.
- Dveře z otevřeného domu ven zůstávají zavřené a řeknou to (`CLOSED_DOOR`: „Zavřené dveře“). Poklop ze sklepů má vlastní text o závoře.
- Veřejná edice má vlastní uloženou hru (klíče s `_verejna`), plnou verzi nepřepisuje.
- Bez `?playtest=`, `?monastery=1`, `?felis=`, `?fyzika=1` a bez editoru map.

## Spuštění

- Náhled v plné verzi: přidat k adrese `?edice=verejna`.
- Autorský náhled s otevřeným domem: `?edice=verejna&dum=1`. Na úvodní obrazovce je vstup do Foculu, z něj dveřmi v západní zdi do Celly. Opravdový veřejný build `dum=1` neposlouchá.
- Build: `npm run build:public`.

**Hlídač:** `src/game/edition.test.ts`, `src/game/cellaPublicGame.test.ts`.
