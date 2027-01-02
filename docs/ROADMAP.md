# Subterraneum: roadmapa

Stav k 30. 12. 2026. Main `cec1c7d` **na telefonu drží** (autor). Opravy pravidel R1 a R2 čekají na commit (s nimi testy 769 / 769, build prošel). Pořadí v „Teď“ a „Další“ je **návrh, potvrdí autor**. Po potvrzení nahrazuje `claude/poradi-etap.md`.

## Teď (nejvýš 2)
1. **Pravidla boje:** commit oprav R1 a R2 s testem `rulesGolden.test.ts`, potom zkusit boj na telefonu (had, zásahy na 20).
2. **Přístřešky:** nahrát export dílů, potom šedé kvádry ve hře (schvaluje se zvlášť).

## Hotovo 30. 12.
- Rozcestník, roadmapa, golden pravidel boje s revizí, přehled assetů a zvuků.
- R1–R5 rozhodnuty, R1 a R2 opraveny, pravidla drží test (čeká na commit).

## Čeká na nahrání
- `subterra_export_dilu.zip` (`tools/export_kit.py`, `kit_check.py`)
- `subterra_pristresky_export.zip` (`assets/subterraneum/shelters/`)

## Chyby
| Co | Stav |
|---|---|
| Had v úkrytu nikdy nepřepadl (R1) | opraveno, čeká na commit |
| Nepřítel neměl přirozenou 20 ani 1 (R2) | opraveno, čeká na commit |
| 5 ze 7 zkoušených změn pravidel testy nezachytily | opraveno testem, čeká na commit |
| Ledové díry: kreslení v `pondView.ts` přepsal commit `9a1e394`, pád funguje | ověřeno v kódu, čeká na schválení opravy |
| `?playtest=` v `App.tsx` volá `reveal` se špatnými argumenty a odkryje kus mapy | ověřeno v kódu |
| Archiv uložených her má jen 2 (27. a 28. 12.), pravidlo chce jednu z každého nasazení | ověřeno |
| Tlapy krysy, ropuchy, psa a vlka navázané na hlavu | opravit ve zdroji (autor modelů), znovu neověřeno |
| Editor: nálezy v `editor-povrch.md` | znovu neověřeno |
| Arzenálová tabulka: list Zbraně A13, list Rodiny M23 | čeká na souhlas |

## Telefon a velikost
- Main `cec1c7d` na telefonu drží (autor, 30. 12.). Safari zvlášť nezaznělo.
- První načtení přenese asi 26 MB (`PREHLED.md`). Sledovat při každém dodání; strop zatím není.
- Úklid: asi 17 MB souborů bez odkazu se zbytečně nasazuje.

## Další

| # | Co | Závisí na | Zdroj |
|---|---|---|---|
| 1 | Uložené hry: kroky 2–5 | — | `SAVEGAME-ZASADY.md` |
| 2 | Zbraně: `weapons.json`, dávky 1–4 | R4 | `zbrane-projekt.md` |
| 3 | Stavby: data parcely, P1–P9, sýpka, východní křídlo | nahraný export dílů | `stavby-koncept.md` |
| 4 | Výhledy z oken podle skutečné mapy | — | `poradi-etap.md` |
| 5 | Schody sklep–krypta, jeskynní schody a římsy | — | `schody-a-vyskovy-pohyb-navrh.md` |
| 6 | Počasí 4–5: zvuky, paměť sněhu, pravidlo a test | — | `navrh-pocasi-cas-rocni-doby.md` |
| 7 | Bojový skok a tvary útoků | — | `schody-a-vyskovy-pohyb-navrh.md` |
| 8 | Pohyb 5: kočka, zvuky, mobil | — | tamtéž |
| 9 | Levelování | **č. 1**, R4 | `SAVEGAME-ZASADY.md` |
| 10 | Questy: revize a napojení na editor | — | `QUEST-GENERATOR-REVIZE.md` |
| 11 | Světy 2: zdivo a Chronicon | úprava feedu v `chronicon` | `navrh-druhy-jeskyne-a-zily.md` |
| 12 | Denní dungeon | Chronicon `daily_dungeon.json` | `denni-dungeon-navrh.md` |
| 13 | Světy 3: výšky, řeka, hluboká voda | č. 5 | `navrh-druhy-jeskyne-a-zily.md` |
| 14 | Kostel fáze 2 (L1–L5) | samostatný návrh | `kostel-integrace-navrh.md` |

## Čeká na rozhodnutí autora
- Rámec pořádku a toto pořadí.
- Pravidla boje: číslo stropu bonusu (R4) a domácí pravidla v `PRAVIDLA-DND.md` §5.2.
- Smazat soubory bez odkazu (`PREHLED.md`)?
- Strop velikosti prvního načtení.
- `GRAFICKY-STANDARD.md`.
- Stavby: vchody dalších parcel, rozpočty trojúhelníků.
- Denní dungeon: „jdi“, troje dveře denně.
- Zvuky kamene (nejdřív ukázky).
- Zbraně: unikát ze zakázky, „jiné světy“, slabé střelné zbraně u Havla.
- Questy: má paměť světa přežít do další výpravy?
- Jméno chodícího bratra.

## Inbox (nic není v plánu)
- Létání netopýra a kavky v dynamické jeskyni (domluveno 2. 1. 2027 jako pozdější krok).
- Zakázka pro kavčí zobák (`VTELENI.md`).
- Nepřátelé: sliznatec, červ, vosí roj, krtonožka.
- Kouzla: návrat do Foculu a zpět, neviditelnost, neslyšitelnost, zemětřesení, pavučina, sliz, průchod zdí, vidění přes zeď.
- Obchod, trh, hospoda a žoldnéř, další NPC.
- Loading ukazatel, regál na svitky s mapami.
- Deník: stav hrdiny, psychika a nemoci (Valetudo).
- Plížení v krokovém pohledu: hrdina se skrčí.
- Vozík u brodu.
- Brainstormy v Projektu: druid a engine, questy, život ve Foculu a Celle, oba rychlonápady.

## Vyhrazené autorem (nesahat)
- Svítící dveře v jeskyni a schody v severním křídle: jen přes netopýra, podklady pošle autor.
- Jádro mapy se neotvírá bez výslovného rozhodnutí.
- Popis opatova stolu se nepřepisuje.
