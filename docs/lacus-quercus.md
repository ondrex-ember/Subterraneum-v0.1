# Lacus Quercus · v0.1
Pevná jeskyně pod kryptou — první prototyp questové lokace (Patro III).

**Výchozí stav:** public main `3a8e7e6b21a1d43671a08fce389a8ea2b8283d28`.
Balík obsahuje pouze změněné a přidané soubory; rozbalit do kořene repozitáře
(nebo aplikovat doprovodný patch, nikoli obojí). Předem zkontrolovat vlastní
necommitnuté změny. Bez nových závislostí a bez commitu/pushe.

## Vyzkoušení
- Ve 2. patře, Zatopené kryptě, je starý dubový poklop na souřadnicích **5,6**
  (souřadnice mapy počítané od nuly). Vstoupit na pole, použít **F** / interakci.
- Po sestupu stojí družina na suché římse (20,6). Zpět stejnou interakcí
  pod žebříkem. Zapečetěná brána na (7,7) a cesta do nekonečné Subterry
  mají původní funkci.
- Izolovaný playtest bez zásahu do uložené výpravy: `/?playtest=2,5,6,2`.
  Přímo na římse: `/?playtest=6,20,6,2`. Pohled na jezero z jižního břehu:
  `/?playtest=6,8,14,0`.
- Pohyb po suché jižní cestě, plavání průrvou či k ostrovu; voda k naplnění měchu.
  Ve známém hlubokém vodním režimu funguje ponoření i vynoření.

## Topologie a vzhled
22 × 16 polí po 3 m včetně neprostupného obvodu; vnitřní rozsah do 60 × 42 m.
Jedna spojitá hladina Y=0, svažité dno do cca 6,4 m. Dvě vodní části jsou spojeny
přírodní průrvou. Na ostrově 2 × 2 pole roste cca 5,5 m vysoký dub, se zelenozlatě
emisivními listy. Průchod stromem blokuje kolize kmene ve volném pohledu,
okolní pole ostrova jsou přístupná. Stará dřevěná konstrukce stoupá z římsy 5,8 m,
skalní šachta má vlastní otvor ve stropě. Použity kamenné materiály,
pixelový světelný model, mlha, pochodně a vodní odlesk stávající hry.

## Technika
- Pevný layout: `src/maps/static-floors.json`, ID **6** (zobrazeno Patro III).
  ID 3 je nadále vyhrazeno pro dynamickou Subterru a ID 4, 5 zůstávají stávajícím mapám.
- Podlažní editor zná znak P pro hlubokou vodu; vlastní 3D tvar vychází z
  rozložení bloků a vody. Zachovat room ID `lacus_hall` jako identifikátor lokace.
- `lacusData.ts`: společný výpočet terénu, výška stropu, konektory a kolize kmene.
- `lacusView.ts`: dávkované meshe skály, dna, hladiny a dekorací.
- U starých standardních save přidá migrace mapu a spojení, pokud se souřadnice,
  typ brány a stávající data shodují a hráč/editor nepoužil tento slot.
- Nepřidává konkrétní quest, nepřátele, loot ani nové předměty. Přechod po žebříku
  využívá stávající portálový systém, zatím bez plynulé animace skutečného lezení.
  Voda má fyzicky společnou výšku a skutečné dno, nikoli plnou kapalinovou simulaci.
- `npm run check` (Node 22), případně `npm run check:full`.
