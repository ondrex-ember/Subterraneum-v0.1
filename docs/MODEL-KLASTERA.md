# Živý model kláštera (golden)

**Stav: golden od 2. 1. 2027 (sprint S6).**

Zmenšenina celého areálu na velkém trámovém stole v Celle. Staví se z týchž dat jako venek, nic se nekreslí podruhé: co se změní v klášteře, změní se i na stole. Z křesla se otevře přes celou obrazovku v plném rozlišení, s otáčením, přiblížením a popisky staveb.

## Pro hráče
| Kde | Co |
|---|---|
| V křesle u stolu | `F` otevře model, `Shift+F` vstane |
| Na nohou u stolu | tlačítko „Prohlédnout model“ |
| V otevřeném modelu | tah myší nebo prstem otáčí a naklání, pravé tlačítko (nebo `Shift`) a dva prsty posouvají, kolečko a dva prsty přibližují |
| Klávesy | šipky / `WASDQE` otáčí, `+` `-` přiblíží, `R` nebo `0` celek, `P` popisky, `F` zavře, `Esc` zavře kartu a potom model |
| Klepnutí na stavbu nebo popisek | karta: latinské jméno, jméno, jak na tom je, popis z plánu |

Dokud je model otevřený, klávesy patří jemu; postava se nehne. Pauza, odchod z místnosti a nová hra ho zavřou. Do uložené hry se nic nezapisuje.

## Kdo ho má
- Vlastní hra vždy, je-li v Celle velký stůl.
- Veřejnost, je-li `model` v `src/maps/cella-public.json` (dnes ano, spolu se stolem a křeslem). Dům je veřejnosti zatím zavřený.
- Admin si ho vypíná: psací stůl → Vybavení Celly → „Model kláštera na mém stole“. Platí jen pro admina a jen mimo náhled veřejnosti.
- Athanor se ve veřejné edici nejmenuje a nedá se vybrat.

## Co admin navíc
Karta stavby má „Přeletět muškou sem“: okno se zavře, postava zůstane v cele a muška je venku nad vybranou stavbou a dívá se na ni. Zpět `Y` nebo Návrat. Chce boj v reálném čase (Nastavení); jinak tlačítko řekne proč. Let popisuje `LET-VENKU.md`.

## Co se v modelu mění samo
| Změna | Odkud |
|---|---|
| Stavby, jejich druh, jména a popisy | `SITES` v `precinctData.ts` |
| Terén, cesty, zdi, stromy, záhony, i to, co domaluje editor | políčka mapy povrchu |
| Brána otevřená nebo zavřená | `gateOpen` |
| Hladina rybníků | stav rybníků ve hře |
| Sníh | roční období |
| Kouř nad Foculem | hoří-li v krbu |

Neukazuje lidi, zvířata, podzemí, vnitřky ani denní dobu. Kostel je hotový zmenšený model `church/kostel_lod.glb`; do jeho načtení (a kdyby se nenačetl) tam stojí prostý tvar.

## Díly k opětovnému použití
| Co | Kde | Jak |
|---|---|---|
| Stavitel zmenšeniny | `buildAbbeyModel` v `abbeyModel.ts` | čisté three.js, dostane mapu, rybníky a sníh; vrátí skupinu, značky staveb, `update` a `dispose`. Měřítko 1 : 273, deska asi 1 × 1 m. `selfLit` podle světla v místnosti |
| Převod plán ↔ model | `modelSpot`, `planSpot` | |
| Kdy přestavět | `abbeyKey` | levné, lze volat každý snímek |
| Oko nad stolem: rámování, klepnutí, přiblížení | `abbeyView.ts` | bez stránky a kreslení |
| Popisky, které se nepřekrývají | `placeLabels` | použitelné na každou mapu nebo model s popisky |
| Okno s 3D předmětem a ovládáním myší i prsty | `AbbeyModelView.tsx` | vzor pro další předměty k prohlížení v plném rozlišení |
| Kde stůl stojí a kdo u něj sedí | `abbeyTable.ts` | bere stůl z editoru Celly, takže po přesunutí stolu jde model s ním |
| Zvuk krytu modelu | `modelLid` v `audio/catalog.ts` | psaný kódem v `audio/synth.ts`, bez souboru |

## Nová stavba
Přidej ji do `SITES`. Tvar dostane podle svého druhu (`style`) sama, popisek a karta taky. Nový druh stavby potřebuje větev v `abbeyModel.ts`, jinak spadne test „každé místo má podobu“.

## Cena
Stavba modelu asi 0,2 s, kolem 80 tisíc trojúhelníků v jedné síti plus kostel. Staví se znovu jen po změně klíče. Okno má vlastní vykreslovač a zaniká se zavřením.

## Neověřeno
Skutečný telefon (jen zmenšený prohlížeč), zvuk poslechem.

**Hlídač:** `src/game/abbeyModel.test.ts`, `src/game/cellaFeatures.test.ts`.
