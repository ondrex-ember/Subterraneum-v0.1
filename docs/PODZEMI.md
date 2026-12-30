# Podzemí: golden karta

Zavedeno 30. 12. 2026. Platí pro každé patro pod zemí, nové chodby a spojky mezi patry.

**Data:** `src/game/connectors.ts` · **karta:** tento soubor · **hlídač:** `src/game/connectors.test.ts` · **náhled:** `docs/podzemi-plan.svg`

## Patra

| Číslo | Patro | Posun do plánu (dx, dy) |
|---|---|---|
| 1 | sklep | −2, −5 |
| 2 | krypta | 4, −5 |
| 3 | jeskyně | generované |
| 4 | studniční chodby | −8, 11 |
| 5 | pod kostelem | −1, 31 |

Posun drží `jadro-mapy.json`, pravidlo „podzemí leží pod povrchem“ drží `JADRO-MAPY.md`.

## Pravidla

1. **Číslo patra se nemění a nepoužije znovu.** Nové patro dostane nové číslo (od 6), nikdy 4 ani 5.
2. **Jedno místo má jeden stav.** Úsek, který drží dvě patra, je spojka. Zapisuje se do `CONNECTORS` v `connectors.ts` a nikam jinam. Křída, prozkoumání a dveře jsou na obou patrech stejné.
3. **Spojka má majitele.** Podle majitele zní celý úsek. Předměty, nápisy, schránky a nepřátelé ze startu stojí jen na patře majitele.
4. **Obě poloviny vypadají stejně:** stejné dlaždice, stejný bod plánu, stejné světlo.
5. **Mříž** má dva volné sousedy naproti sobě a po stranách kámen.
6. **Vlastní mapa z editoru zůstává sama.** Sdílí se jen mapa dodaných rozměrů s volným úsekem.
7. **Uložená hra:** doplnění patra i srovnání spojek (`syncConnectors`) musí jít pustit opakovaně.

## Spojky

| ID | Majitel | Druhé patro | Kód přechodu |
|---|---|---|---|
| `well_passage` | krypta x 5, y 16–27 | studniční chodby x 17, y 0–11 | `wellPassage.ts` |
| `church_door` | studniční chodby x 8, y 20–21 | pod kostelem x 1, y 0–1 | `undercroft.ts` |

## Nová spojka
1. Přečíst `JADRO-MAPY.md`, ověřit, že obě patra mají úsek na stejném bodě plánu.
2. Zapsat do `CONNECTORS` a doplnit řádek výše.
3. Do hlídače přidat ID a chování; test napsat dřív než kód.
4. Vyzkoušet oběma směry, v krokovém i volném pohledu.

## Známé mezery (podle kódu, zatím se neřeší)
- Hozený kámen, odložený vak, tělo, bedna a nepřítel zůstávají na patře, kde vznikly. Po přechodu patra uprostřed úseku je z druhé strany není vidět.
- Kde má studniční chodba mříž, má patro krypty obvodovou zeď. Z krypty je na tom místě vidět zeď.
