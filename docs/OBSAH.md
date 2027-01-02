# Obsah a kód

**Golden.** Data: tabulka souborů níže. Hlídač: `catalog.test.ts` (`contentCheck.ts`).

## Kam co patří

| Patří do dat (JSON) | Patří do kódu (TypeScript) |
|---|---|
| čísla k ladění: síla, ceny, dostup, šance | pravidla, jak se s čísly počítá |
| texty, které píše autor: názvy, popisy, hlášky | chování: pohyb, boj, smysly, fyzika |
| rozmístění: mapy, nepřátelé, nádoby, rekvizity | modely a zvuky psané kódem |

1. Nový obsah z levého sloupce jde do dat, ne do kódu.
2. Starý obsah v kódu se stěhuje, jen když se na něj sahá.
3. ID se jen přidávají, nepřejmenovávají a nemažou.
4. Každý datový soubor má `schemaVersion`. Nové pole má výchozí hodnotu, aby starší data šla načíst.
5. Nový datový soubor patří do `src/data/` (mapy do `src/maps/`) a do tabulky níže.
6. Tabulky se píšou v Google Sheets. Do repa jde vygenerovaný JSON a ten platí. Hra tabulku nikdy nečte. Import zatím není postavený.

## Datové soubory

| Soubor | Co v něm je |
|---|---|
| `static-floors.json` | ručně stavěná patra, nepřátelé, nádoby |
| `cave-rooms.json` | místnosti jeskyně |
| `static-infill-v03.json` | dostavba podzemí (verze pod klíčem `version`) |
| `precinct-edits.json` | úpravy povrchu z editoru |
| `monastery-interiors.json` | vybavení interiérů kláštera |
| `cella-public.json` | co z Celly dostane veřejná edice |

Zatím v kódu: předměty (`itemCatalog.ts`), druhy nepřátel (`enemyCatalog.ts`), větší část kláštera a povrchů (`*Data.ts`). Nový předmět nebo druh se dál přidává tam.

## Co test hlídá
- Neznámý předmět v datech (překlep v ID).
- Nepřítel, nádoba nebo bedna na neexistujícím patře, duplicitní ID.
- Neznámý vzhled nebo druh, chybějící čísla a útoky nepřítele.
- Chybějící `schemaVersion` a soubor, který není v tabulce.

Test nepozná obsah napsaný přímo do kódu. To hlídá pravidlo v `AGENTS.md` a kontrola před předáním.

## Šablona zadání
- **Co zažije hráč:**
- **Kde:**
- **Data, která dodávám:**
- **Nesmí se změnit:**
- **Hotovo poznám podle:**
