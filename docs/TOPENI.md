# Topení: kamna, dřevo a troud (golden)

**Stav: golden, 31. 12. 2026.** Pravidla a čísla drží `src/game/stove.test.ts`.

## Smyčka

1. Sekeru vezmeš ze skříně na zbraně v Celle.
2. V lese u padlého kmene nasekáš polena, u hub seškrábneš troud.
3. V Celle stoupneš před kamna a dáš `F`: uložíš dřevo do koše, naložíš, zatopíš.

## Čísla

| Co | Kolik |
|---|---|
| Polen z jednoho kmene | 6 (dva kmeny = plná kamna) |
| Troud z jedné houby | 1 |
| Kmen i houba znovu dávají | po 200 krocích |
| Polena na jedno místo v batohu | 4 |
| Troud na jedno místo v batohu | 5 |
| Koš | 9 polen; vidět je jich přesně tolik, kolik tam leží |
| Kamna | 12 polen = 24 h |
| Jedno poleno | 2 h času domu |
| Zatopení | křesadlo (neubývá) + 1 troud, bez hodu; hořící louč nestačí |

Čas domu běží jen doma (`advanceMonastery`). Venku a v podzemí kamna neubývají.

Polena z lesa jsou předmět v batohu (`firewood`). Se zásobou „Dřevo“ u krbu Foculu nesouvisí.

## Odpočinek na lůžku v Celle

HP naplno. Klid +30, a ze zbytku do 100 % dají kamna 80 % a krb Foculu 20 %.
Příklad při Klidu 40: nic 70, jen krb 76, jen kamna 94, obojí 100.
Krb a lavice ve Foculu se nemění.

## Díly k opětovnému použití

| Co | Kde | Jak použít jinde |
|---|---|---|
| Pravidla kamen | `stove.ts` | Kdo má kamna, drží `StoveState`, volá `useStove` a z hodin `burnStove`. |
| Dřevo a troud z lesa | `woodcutting.ts` | Každé silva pole s rodinou `log` nebo `fungi` dává samo; mapa se nemění. |
| Kachlová kamna a proutěný koš | `createCellaStove`, `createCellaFirewoodBasket` v `cellaStove.ts` | Koš má 9 polen jako samostatné skupiny `cella-firewood-log-0..8`. |
| Oheň za dvířky | `createStoveFire`, `flickerStoveFire` v `cellaStove.ts` | Skupina `stove-fire`; skrytá, dokud ji někdo neukáže. |
| Polena a troud jako předměty | `itemCatalog.ts` | |
| Sekera do kmene, křesadlo | `axeChop`, `flintStrike` v `audio/catalog.ts` | Syntetické: `tools/synth_stove_sounds.py`. |
| Praskání ohně | `torchBed` | Smyčka na místě kamen, viz `audio.ts`. |

## Druhá kamna

Pravidla a modely jsou obecné. Napevno pro Cellu jsou zatím:
`monastery.stove` (jeden stav), ukazatel `houseGlow` a místo zvuku v `audio.ts`.
Druhá kamna potřebují vlastní stav a tyhle tři věci rozšířit.

## Co testy nehlídají

Vzhled ohně, světlo, polena v koši a zvuk. Po změně se podívej do hry.
