# Letci: profil letu (golden)

**Stav: golden od 1. 1. 2027 (sprint S2).**

Co létá, říká profil v `src/game/flyers.ts`. Fyzika je jedna (`muscaMotion.ts`). Nový okřídlenec (kavka, netopýr) = nový profil a model.

| Pole | Význam | Moucha |
|---|---|---|
| `air` | let vodorovně, m/s | 5,2 |
| `rise` | stoupání a klesání, m/s | 2,4 |
| `crawl` | chůze po povrchu, m/s | 2,35 |
| `clearance` | jak daleko drží oči od povrchu, m | 0,13 |
| `clings` | umí se přichytit na stěnu a klenbu | ano |
| `snap`, `near` | dosah přichycení (G) před sebe a kolem, m | 0,82 / 0,52 |
| `ceiling` | strop letu nad zemí, kde je dům změřený, m | 7,5 |
| `open` | totéž, kde změřený není, m | 1,65 |
| `outdoor.air`, `outdoor.rise` | rychlost venku ve výšce, m/s (`LET-VENKU.md`) | 13 / 6 |
| `outdoor.low`, `outdoor.high` | do `low` letí jako doma, od `high` naplno venku, m nad zemí | 3 / 14 |
| `outdoor.ceiling` | strop letu venku, m nad zemí | 62 |

## Jak přidat dalšího
1. Řádek do `FLYERS` a jméno do `FlyerId`.
2. `createFlyMotion(x, y, z, yaw, FLYERS.…)`; zbytek pohybu, přichycení i zvuk (`flyAcoustic`) profil převezmou.
3. Model, hostitel v Celle a panel letu (jméno, obrázek) jsou zvlášť; ty profil neřeší.
4. Rozměr těla v úzkých místech zatím profil nemá (moucha projde oknem i bez něj): doplnit s kavkou.

**Hlídač:** `src/game/flyers.test.ts` (hodnoty mouchy se nesmí pohnout bez této karty).
