# Vybavení Celly (golden)

**Stav: golden od 1. 1. 2027 (sprint S4). Od 2. 1. 2027 (S5) se seznam uplatňuje ve veřejné edici.**

Jeden pokoj a jeden seznam. Co z Celly dostane veřejnost, říká `src/maps/cella-public.json`. Admin a tvoje hra mají vždy všechno, žádná druhá kopie místnosti není.

## Seznam
| ID | Co | Bez čeho nemá místo | Ve veřejném základu |
|---|---|---|---|
| `desk` | Psací stůl s Deníkem a Knihou zakázek | | ano |
| `trips` | Zkušební cesty ze stolu (Vydat se, Cvičiště) | `desk` | |
| `bed` | Postel | | ano |
| `washstand` | Umyvadlo | | ano |
| `chest` | Truhla | | ano |
| `stove` | Kachlová kamna s košem | | ano |
| `tray` | Stůl s jídlem | | |
| `cabinet` | Skříňka | | |
| `armchair` | Gotické křeslo | | ano |
| `bigTable` | Velký trámový stůl | | ano |
| `model` | Živý model kláštera na stole ([MODEL-KLASTERA.md](MODEL-KLASTERA.md)) | `bigTable` | ano |
| `clothes` | Věšák s oděvy | | |
| `rug` | Tkaný běhoun | | |
| `chandelier` | Závěsný svícen (bez něj je v cele šero) | | |
| `decor` | Drobná výzdoba z editoru | | |
| `axe` | Sekera u kamen | `stove` | ano |
| `armory` | Skříň na zbraně | | |
| `toolCabinet` | Skříň na nářadí | | |
| `bookshelf` | Knihovničky | | |
| `spis` | Spis o pavoucích | `bookshelf` | |
| `mappa` | Mapa kláštera | `bookshelf` | |
| `musca` | Musca a přátelská moucha | | |
| `aranea` | Aranea a přátelský pavouček | | |

Obě okna jsou v cele vždy (`CELLA_ALWAYS`). Křesadlo má postava od začátku v batohu, proto v seznamu není.

## Ve veřejné edici
- Platí `PUBLIC_HIDDEN`, tedy všechno, co v souboru není. Vlastní hra autora se tím nemění.
- Dům je veřejnosti zatím zavřený. Cellu zkusíš přes `?edice=verejna&dum=1` ([VEREJNA-EDICE.md](VEREJNA-EDICE.md)).
- Nabídku formulí dává na všech místech `knownSpells` v `spells.ts`. Nové místo s formulemi ho použije taky, jinak spadne test.
- Bez lesa není dřevo: sekeru si hráč vezmout může, kamna řeknou, že cesta do lesa je zavřená.

## Co znamená „skryté“
Není to jen neviditelné. Skrytá věc se nekreslí, nedá se obsloužit, nepřekáží v chůzi, nedá se na ni sednout a nevydává zvuk. Skrytá formule se chová jako neznámá, její přítel v cele není a bez Muscy neletí ani admin moucha.

## Admin panel
V admin Celle: psací stůl → **Vybavení Celly**.

| Volba | Co dělá |
|---|---|
| Zaškrtávátka | mění výběr; `cella-public.json` se tím nemění |
| Náhled: jak to vidí veřejnost | cela se hned překreslí; se zavřeným panelem zůstává nahoře štítek se „Seznam“ a „Vypnout“ |
| Pohled od dveří | postaví tě ke dveřím čelem do cely |
| Zpět na verzi z kódu | zahodí zkoušený výběr |
| Výpis do kódu | celý nový obsah `cella-public.json` a rozdíl proti kódu |
| Reset objevů a zakázek | smaže prostudované spisy a zakázky admin hry; věci, úroveň a poznámky zůstanou |
| Nová kopie mé hry | zahodí admin hru i její poznámky a truhlu a vezme kopii vlastní uložené hry; vlastní hra se nemění, výsledky a denní lahvička admina zůstávají |

- Náhled je jen pohled: uložená hra má vždy všechno na místě. Po obnovení stránky je náhled vypnutý, zkoušený výběr zůstává.
- Mimo náhled si admin může model na svém stole vypnout („Model kláštera na mém stole“ v části Admin hra). Veřejnost se tím nemění.
- Výběr se zahodí, když se změní verze v kódu.
- Náhled mění jen vybavení. Postava, batoh, klíče a admin lety zůstávají, takže to není zkouška nové veřejné hry od začátku.

## Jak změnit veřejnost
1. Vyber v panelu. 2. Výpis do kódu → Kopírovat. 3. Přepiš celý `src/maps/cella-public.json`. 4. Commit.

Hlídač dnes drží domluvený základ. Změníš-li ho záměrně, uprav i `cellaFeatures.test.ts`.

## Nová věc v Celle
Přidej řádek do `SPECS` v `cellaFeatures.ts`: ID, skupina, popis, co kreslí (`wall`, `free`, `props`, `book`) a případně `needs`. Veřejnosti je skrytá, dokud ji nezapíšeš do `cella-public.json`. Stanice, volný kus, kus z editoru nebo kniha mimo seznam shodí test. ID se nepřejmenovávají.

## Díl: sekera opřená o koš
`createStandingAxe(mat)` a `STANDING_AXE` v `cellaCabinets.ts`. Tatáž sekera jako ve skříni na zbraně, hlavou na zemi, topůrkem na hraně koše. V cele stojí, jen když je skrytá skříň na zbraně a zároveň jsou vidět kamna a `axe`. Bere a vrací se u kamen.

## Zatím není
Podmínky objevování (co si hráč od první úrovně postupně odemkne). Seznam dnes říká jen „veřejnost má / nemá“.

**Hlídač:** `src/game/cellaFeatures.test.ts`, `src/game/cellaPublicGame.test.ts`.
