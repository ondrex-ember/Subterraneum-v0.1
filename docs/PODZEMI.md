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
| 6 | Lacus Quercus (jezero pod kryptou) | −11, −5 |
| 7 | Palus Moravae (povrch, mimo jádro mapy) | −23, −58 |
| 8 | odvodňovací štola pod Moravou | −16, −39 |

Posun drží `jadro-mapy.json`, pravidlo „podzemí leží pod povrchem“ drží `JADRO-MAPY.md`.

## Pravidla

1. **Číslo patra se nemění a nepoužije znovu.** Nové patro dostane nové číslo (od 9), nikdy už použité.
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
| `well_infill_k2` | krypta, západní komory (15 polí) | studniční chodby, +12 / −16 | pouze projekce |
| `well_infill_k3` | krypta, východní komory (15 polí) | studniční chodby, +12 / −16 | pouze projekce |
| `well_infill_k4` | studniční chodby, východní komory (15 polí) | krypta, −12 / +16 | pouze projekce |

### Dostavba v0.3.1

P1: S1/S2/S3 (48 polí), P2: K1/K2/K3 (52 polí), P4: K4 (15 polí).
Celkem 115 fyzických polí, 11 mříží (DC 13), 45 zrcadlených polí. Souřadnice a historický půdorys pro migraci jsou v `src/maps/static-infill-v03.json`. Všechna nová pole byla skála; hranice pater, stávající vchody, Sanctum, průlom a procedurální křídlo jsou zachované. S3 je za původní klecí Bestiáře, jejíž klíč zůstává podmínkou vstupu.
Zrcadla nemají nové přechody: K2/K3 se hrají v P2, K4 v P4; prahy 22 a 4 původní spojky se nemění. Vlastníka určuje konkrétní maska, nikoli dvojice čísel pater. Sdílené mříže mají jeden stav i po přivření a po lazy instalaci P4. Bez nových entit, kořisti nebo questů.

Za otevření těchto mříží není XP (`INFILL_GRATE_XP`), dokud za nimi nic není. Chodbička S3 na řádku 17 uhýbá na západ: polem 2,17 prochází šachta zahradní studny. Hry uložené s prvním tvarem si pole přesunou samy.

Pro další autorskou práci: P1/P2 mají hotové buňky v `static-floors.json`, P4 má stávající lazy blueprint v `galleryData.ts`, který nová pole odvozuje ze stejné masky. Později rozmisťovat obsah pouze na vlastnických polích. Maska K2–K4 je pevná: změnu společné geometrie je nutno promítnout do obou reprezentací a registru; editor nesmí nezávisle přepsat projekci. P4 zatím není samostatně editovatelným patrem v editoru P0–P2. Historická maska migrace se nepřepisuje.


## Nová spojka
1. Přečíst `JADRO-MAPY.md`, ověřit, že obě patra mají úsek na stejném bodě plánu.
2. Zapsat do `CONNECTORS` a doplnit řádek výše.
3. Do hlídače přidat ID a chování; test napsat dřív než kód.
4. Vyzkoušet oběma směry, v krokovém i volném pohledu.

## Švy: hranice, které se přecházejí pěšky (golden)

Platí pro podzemí i povrch. Kód `seams.ts`, hlídač `seams.test.ts`.

**Pravidlo:** na společném poli zůstává družina na mapě, po které přišla, i když jde podél hranice.
Na druhou mapu přejde až dalším krokem ven. Na zpáteční cestě totéž.
Žádný přechod se nepřepíná „při dojití“ a nemá vlastní kód.

Nová hranice:
1. Obě mapy mají stejná otevřená pole na stejných bodech plánu a navazující terén.
2. V `CONNECTORS` záznam s `seam: {out}` (směr ven z mapy majitele). Volná krajina přidá `land: {dressedBy}` (která mapa staví porost na společném sloupci).
3. V `seams.ts` doplnit mapy do `OFFICIAL`, `PLANS` a `PACKS`, pokud tam ještě nejsou.
4. Volná krajina: stavitel terénu přijímá `LandView` (`landView.ts`) a zapíše se do `LANDS`. Za hranicí se pak kreslí pruh souseda jeho vlastním stavitelem.
5. Starou uloženou hru, kde byla pole zavřená, otevře migrace (vzor `openBank` v `silvaOccidentalis.ts`).

Pohyb po čtverečcích, volný pohled, kolize i plynulost kamery pak fungují samy a `seams.test.ts`
projde nový šev na každém poli z obou stran (seznam ID v prvním testu je nutné doplnit).

| ID | Společná pole | Ven z mapy majitele |
|---|---|---|
| `silva_marsh` | P7 x 0, y 1–40 ↔ P9 x 50, y 9–48 (celý břeh) | západ, volná krajina |
| `silva_cave` | P8 (0,3) ↔ P10 (18,16) | západ |
| `palus_tunnel` | P4 (0,13) ↔ P8 (8,63) | západ |

## Známé mezery (podle kódu, zatím se neřeší)
- Za hranicí volné krajiny je vidět terén a porost souseda (12 polí), ale ne jeho bytosti a předměty; objeví se po přechodu.
- Hozený kámen, odložený vak, tělo, bedna a nepřítel zůstávají na patře, kde vznikly. Po přechodu patra uprostřed úseku je z druhé strany není vidět.
- Kde má studniční chodba mříž, má patro krypty obvodovou zeď. Z krypty je na tom místě vidět zeď.

## Palus Moravae · v0.1

P7 je povrch (posun −23, −58), P8 je statická odvodňovací štola (posun −16, −39).
Do P7 se přechází u severního brodu na společném poli plánu (−3, −17).
Šachta spojuje P7 (10,22) a P8 (3,3) na plánu (−13,−36); jde o svislý přechod F, nikoli zrcadlené pole.
P8 (8,63) a studniční chodby P4 (0,13) sdílejí pole (−8,24);
chodí se jím oběma směry stejně jako původními spojkami. Dál navazuje
původní NONDUM TEMPUS a P5. Původní puklinu před kostelem je stále nutno přeskočit.

| ID | Majitel | Druhé patro | Přechod |
|---|---|---|---|
| `palus_bank` | P−2 (46,3) | P7 (20,41) | F u značky na břehu |
| `palus_tunnel` | P4 (0,13) | P8 (8,63) | průchod pěšky / free look |

Karta: [palus-moravae.md](palus-moravae.md). Hlídač: `palus.test.ts`
a rozšířený `connectors.test.ts`. Náhled: [palus-plan.svg](palus-plan.svg).


## Silva Occidentalis · v1.0

P9 (povrch, posun −73, −66) a P10 (lesní sluj, posun −34, −52)
rozšiřují klášter na severozápad, bez posunu stávajících míst.
Ústí jeskyně P9 (42,17) ↔ P10 (3,3) je svislý přechod s interakcí F
na společné souřadnici (−31, −49); není zrcadlenou spojkou.

| ID | Majitel | Druhé patro | Přechod |
|---|---|---|---|
| `silva_bank` | P−2 (10,3) | P9 (34,49) | F u značky na břehu |
| `silva_marsh` | P7 x 0, y 1–40 | P9 x 50, y 9–48 | šev po celé hranici |
| `silva_cave` | P8 (0,3) | P10 (18,16) | průchod pěšky / free look |

Karta: [SILVA_OCCIDENTALIS.md](SILVA_OCCIDENTALIS.md).
Hlídače: `silvaOccidentalis.test.ts` a rozšířený `connectors.test.ts`.
