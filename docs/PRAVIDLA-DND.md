# Pravidla boje a hodů (golden D&D)

**Stav: golden, 30. 12. 2026, revize proti main `cec1c7d` a opravy R1 a R2.** Vzniklo ze zadání projektu („D&D pravidla povýšit na golden s revizí"). Oddíly 1–4 popisují, **co dnes v kódu platí**. Oddíl 5 jsou rozchody s D&D, o kterých rozhoduje autor. Čísla drží `src/game/rulesGolden.test.ts`; co drží a co ne, je v oddíle 6.

Srovnává se se **SRD 5.2.1** (<https://www.dndbeyond.com/srd>, CC-BY-4.0).

## 1. Kde to žije

| Co | Místo | Test |
|---|---|---|
| **Čísla z této karty** | | `rulesGolden.test.ts` |
| Modifikátory, výhoda, odolnost, morálka, volba útoku a cíle | `src/game/dndRules.ts` | `dndRules.test.ts` |
| Hod na útok a zranění, tahový boj | `performCombatAction`, `resolveEnemyTurn` v `engine.ts` | `combatParity.test.ts` |
| Totéž ve 3D | `resolveRealtime…` v `engine.ts` | `combatParity.test.ts` |
| Postava, úrovně, XP, odpočinek | `engine.ts` | `partyGear.test.ts`, `expeditionResult.test.ts` |
| Výbava → AC a VŮL | `refreshMember` v `inventory.ts` | |
| Formule | `spells.ts` | `water.test.ts` |
| Hod kamenem | `stoneOdds.ts` | `stoneTurn.test.ts` |
| Únava | `survival.ts` | `condition.test.ts`, `superstes.test.ts` |
| Nepřátelé | `enemyCatalog.ts`, `dungeonData.ts` | |

Matematika útoku je v `engine.ts` **dvakrát** (tahový boj a 3D). Změna jednoho místa druhé nezmění.

## 2. Postava a nepřítel

Šest vlastností má **dvě jména a dvě měřítka**:

| | SIL | OBR | ODO | rozum | vůle / moudrost | CHA |
|---|---|---|---|---|---|---|
| Družina (ukládá **modifikátor**) | `sil` | `obr` | `odo` | `duv` | `vul` | `cha` |
| Nepřítel (ukládá **hodnotu** 0–22) | `sil` | `obr` | `odo` | `int` | `mou` | `cha` |

Modifikátor nepřítele = (hodnota − 10) / 2, dolů.

| Družina, 1. úroveň | HP | AC bez výbavy / s výchozí | SIL | OBR | ODO | DUV | VŮL | CHA |
|---|---|---|---|---|---|---|---|---|
| Písař | 24 | 12 / 12 | 0 | 2 | 1 | 3 | 2 | 2 |
| Havel | 32 | 11 / 14 | 3 | 1 | 2 | 1 | 1 | 0 |

**Úrovně:** nejvýš 3. Začíná se s 20 XP; 2. úroveň při 100, 3. po dalších 180. Obě postavy dostávají stejně. Za úroveň: HP +7 (Havel) / +5 (Písař), vyléčí 6, AC +1, Havel SIL a ODO +1, Písař DUV a OBR +1. Výprava spuštěná ze Scriptoria s `xpAtHome` úrovně ve hře nezvedá, počítá je Scriptorium.

**AC** = základ + výbava (štít +1, pavéza +2, prošívanice +2, kroužková košile +4, stříbrný prsten +1). Obratnost se nepřičítá. Štítová hradba +3, panika −2.

## 3. Hody

Výhoda a nevýhoda se vzájemně ruší.

| Hod | Kostka a bonusy |
|---|---|
| Havel zblízka, tahově | k20 + SIL + 2 + zbraň + klid + únava ≥ AC |
| Havel zblízka, 3D | totéž + nátah (0 / +1 / +2) + úder (sek 0, drtivý −1, bodnutí +2) |
| Písař, podraz holí | k20 + OBR + 2 + hůl + klid + únava |
| Prak (Havel) | k20 + OBR + 2 + klid + únava, na 4 pole −2; zranění k4 + OBR |
| Kámen (Písař) | k100 proti tabulce (`stoneOdds.ts`), ve 3D rozhoduje fyzika; zranění trup k3, hlava 2× k3, nohy 1 |
| Nepřítel | k20 + útočný bonus ≥ AC; zranění rovnoměrně z rozsahu |
| Iniciativa | k20 + lepší OBR družiny proti k20 + OBR nepřítele; shoda pro družinu; překvapení = výhoda; obr vždy až po družině |
| Had v úkrytu | překvapí, když 10 + VŮL Písaře < 13 a had o družině neví; se škapulířem (VŮL +1) ho družina zahlédne |

**Zranění:** kostka zbraně + SIL + bonus. 20 vždy zasáhne a 1 vždy mine na obou stranách; kostku navíc za 20 má jen družina. Oslepený cíl ×2; vyvedený z rovnováhy +6 a krvácení 3 × 3. Odolnost ½ (dolů, nejméně 1), **zranitelnost ×1,5**. Přízrak má odolnost proti oceli, dokud není vymítaný, rozhozený nebo oslepený.

**Kdy má družina výhodu:** cíl oslepený, rozhozený nebo vystrašený; ve 3D zezadu nebo z boku. **Nevýhodu:** tma pod zemí, klid 35 a méně, zakalený zrak. **Nepřítel má výhodu:** tma, šelma venku při louči pod 30, po zavytí. **Nevýhodu:** oslepený, vystrašený, ohně se bojící šelma při louči 55 a víc.

**Záchrany a zkoušky** (bez zdatnosti):

| Situace | Hod | Obtížnost | Při neúspěchu |
|---|---|---|---|
| Důlní zátuch | ODO + klid | 12 | −3 HP, −8 klidu |
| Zavytí, kletba | VŮL + klid | 11 / 13 | plná ztráta klidu, jinak polovina |
| Pád do propasti | OBR + únava (skok = výhoda) | 15 | plné zranění, jinak polovina (k6 za každé 3 m) |
| Zámek | OBR+1 (paklíč) nebo SIL, + únava | 13 | −4 % louče, −2 klidu; paklíč se spotřebuje i při úspěchu |
| Skrytá zeď | DUV | 12 | −4 % louče |
| Přepadení tábora | čisté k20 | 5 + 2 × hrozby (+3 vedle), nejvýš 15 | přepadení |
| Vytržení z pavoučí sítě (`webEscape`) | SIL, bez dalších bonusů; strážci s výhodou | 12, jednou za tah (20 s = 3 tahy) | drží dál; po třetím tahu síť povolí sama |
| Zahnat ohněm [6] | vyšší z CHA/VŮL + 1 + klid | 10 + MOU (+2 nad 65 % HP) | |
| Vyjednávat [6] | CHA + 1 | 10 / 12 + MOU / 15 + MOU | |
| Vymítat [6] | vyšší z VŮL/DUV + 1 + klid | 10 + MOU | jen 2 zranění, +4 klidu |

**Klid** (0–100): 80 a víc +1 k záchranám; 36–79 nic; 1–35 −1 k útoku i záchranám a nevýhoda; 0 −2, AC −2, nevýhoda.
**Únava** (počítá se jen na 3. patře): od 55 −1, od 85 −2.
**Morálka:** záchrana MOU nepřítele proti jeho `moraleDc` (+2 pod čtvrtinou HP, +2 vystrašený, +3 oheň u tvora, který se ho bojí). INT 0 nikdy neustoupí.
**Formule:** stojí klid (Lux 8, Aqua 6, Glacies 6, Musca 12, Aranea 12), účinkují bez hodu. Síť pavoučí matky se ve 3D míří, nehází se na ni, a nezraňuje.
**Smrt:** Písař na 0 HP = konec výpravy. Havel hází záchrany proti smrti (10+ úspěch, 1 = dva neúspěchy, 20 = vstane s 1 HP, tři neúspěchy = Infirmarium na 1–2 dny, neumírá).
**Léčení:** obvaz 8 + DUV. Táboření = plné HP a +35 klidu; ohniště jen únava; Boží muka půl HP a +30 klidu za louč a chléb; Foculus vše naplno. Lůžko v Celle: HP naplno, klid +30 a ze zbytku do 100 dají hořící kamna 80 % a krb Foculu 20 % (`cellaWarmth`, `restedCalm`; čísla drží `stove.test.ts`, karta `TOPENI.md`).

### Vtělení (Musca, Aranea, Vespertilio, Monedula)

Jen ve 3D v reálném čase. Tělo zůstává na místě; po návratu je, jak bylo.

| | Pravidlo |
|---|---|
| Cena | 12 klidu (všechna čtyři); návratem se nevrací |
| Hostitel | živá moucha, pavouček, přátelský netopýr nebo kavka do 3 polí, čelem k němu, na dohled, který o družině neví |
| Kdy ne | boj, probuzený nepřítel na patře, plavání, jáma a římsy |
| Doba | 30 s |
| Konec | klávesa Návrat, čas, smrt hostitele; probuzený nepřítel do 1,5 pole od těla přeruší |

**Kavka a netopýr** (`VESPERTILIO-MONEDULA.md`): kavka klovne do 0,7 m za 2–4 zranění (jednou za vteřinu) a nosí malé věci v zobáku (`VTELENI.md`); netopýr má ozvěnu do 8 polí. Obří netopýr a obří kavka nezaútočí, dokud je nevyruší úder.

**Výjimka: Admin Cella** (jen autor, `ADMIN.md`): každé tělo (i kočka) odkudkoli z místnosti, bez ceny klidu, bez času, bez cooldownu a nic ho nepřeruší ani nezraní; létající smějí i oknem ven nad klášter (`LET-VENKU.md`). Panel Zkoušení (`ZKOUSENI.md`) smí autorovi v admin hře přidat věci a nastavit Klid, zdraví, kamna a krb mimo pravidla; do vlastní hry se nic z toho nedostane.

Čísla drží `rulesGolden.test.ts`, výjimku `adminFlight.test.ts`, letové hodnoty jsou v `LETCI.md`.

## 4. Záměrné rozdíly krok × 3D

| | Tahově | 3D |
|---|---|---|
| Kámen do hlavy | půlí ohlášený těžký úder | přeruší nápřah |
| Nátah, druh úderu | není | mění zásah i zranění |
| Úskok, dokonalý kryt | není | 0 zranění, kryt rozhodí |

## 5. Revize: rozchody s D&D

### 5.1 Rozhodnutí z 30. 12. 2026

Přijato podle doporučení (autor: „jdi“).

| # | Nález | Rozhodnutí | Stav |
|---|---|---|---|
| R1 | Had v úkrytu nikdy nepřepadl: postřeh se počítal z DUV (nejméně 3). | Pasivní postřeh = 10 + VŮL. | opraveno |
| R2 | Nepřítel neměl přirozenou 20 ani 1; Havla s AC 23 ropucha a pavouček nezasáhli nikdy. | 20 vždy zasáhne, 1 vždy mine. Bez kritického zranění. | opraveno (tahově, 3D, pavoučí smečka) |
| R3 | Zranitelnost ×1,5, SRD zdvojnásobuje. | ×1,5 zůstává jako domácí pravidlo. | beze změny |
| R4 | Ve 3D se bonusy sčítají: Havel 3. úrovně s dýkou, plným nátahem a bodnutím má +13 proti AC 10–15. | Zastropovat dřív, než se zvedne strop úrovní. Číslo stropu zatím není. | otevřené |
| R5 | Dvě jména a dvě měřítka vlastností (oddíl 2). | Nepřejmenovávat. Pro nová data platí tabulka z oddílu 2. | beze změny |

### 5.2 Domácí pravidla (doporučuji ponechat)

| Pravidlo | Ve hře | SRD 5.2.1 |
|---|---|---|
| XP a strop | 100 / +180, úroveň 3 | 300 / 900, úroveň 20 |
| Růst za úroveň | AC +1, dvě vlastnosti +1 | AC z úrovně neroste, vlastnosti až od 4. |
| AC | bez obratnosti | lehká zbroj přičítá obratnost |
| Iniciativa | jeden hod za družinu | každý sám |
| Vystrašený nepřítel | družina má výhodu | jen on má nevýhodu |
| Lehká zbraň | vždy SIL | smí i OBR |
| Zdatnost | +2 k útokům, k záchranám nic | +2 na úrovních 1–4, i k vybraným záchranám |
| Klid místo pozic kouzel, morálka, kámen na k100, odpočinek | vlastní | |
| Smrt | jen Havel hází a neumírá | všichni hráči, mohou zemřít |

Zranitelnost, kritický zásah a záchrany proti smrti v SRD jsem ověřil v online zdrojích; ostatní údaje o SRD jsou z mé znalosti a před převzetím do hry je dobré je zkontrolovat v PDF.

## 6. Co testy opravdu hlídají

`rulesGolden.test.ts` (19 testů) drží: modifikátor, 20 a 1, odolnost a zranitelnost, družinu na 1. úrovni, prahy XP a růst, AC výbavy, klid, únavu, cenu formulí, obvaz, útok zblízka, podraz, prak, bonusy 3D, záchrany proti smrti, přepadení hadem a vtělení (cena, dosah, doba, vzdálenost přerušení).

Zkouška 30. 12.: ve 13 pokusech se pravidlo schválně pokazilo (mimo jiné všech 7, které se zkoušely před vznikem testu, a vrácení R1 a R2). Test spadl pokaždé.

**Test z karty zatím nedrží:** obtížnosti zkoušek (zátuch, zavytí, pád, zámek, zeď, přepadení tábora), zahnat / vyjednávat / vymítat, morálku, léčení při odpočinku, iniciativu a násobky zranění ve 3D.

## 7. Jak s kartou plánovat

- **Nový nepřítel:** archetyp, šest hodnot, AC, útočný bonus, HP, rozsah zranění u každého útoku, `moraleDc`, `fleeHpRatio`, odolnosti. Útočný bonus porovnat s AC družiny.
- **Nová zbraň:** kostka, bonus, typ, zásah nejvýš +3 (`claude/zbrane-navrh.md`, jen v Projektu).
- **Nová zkouška:** k20 + modifikátor proti 11–15, jako dnešní.
- **Nové pravidlo:** patří do `dndRules.ts`, aby platilo v obou režimech; ve stejné změně řádek sem a do `rulesGolden.test.ts`.
- **Poděkování:** převezme-li hra obsah SRD, patří do ní povinná věta o licenci. Znění je na první straně SRD.
