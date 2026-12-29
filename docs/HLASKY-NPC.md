# Hlášky postav a textové pásky (golden)

**Stav: golden od 29. 12. 2026, zapsáno na pokyn autora.** Platí pro všechno, co postava ve hře řekne nahlas. Jiné bubliny se nedělají.

![Vzor pásek](hlasky-pasky.png)

Shora: mluvčí vlevo, mluvčí vpravo, nejdelší řádek, hlas ze tmy.

## Kde to žije

| Co | Jediné místo |
|---|---|
| Texty hlášek | `NPC_LINES` v `src/game/speech.ts` |
| Vyslovení (kronika i páska) | `speak()` v `src/game/engine.ts` |
| Tvar svitku | `src/components/banderoleShape.ts` |
| Vzhled a umístění | `src/components/Banderole.tsx`, styly `.subterra-banderole` v `src/index.css` |
| Písmo | Grenze Gotisch 600 v `src/assets/fonts/` (SIL OFL 1.1, funguje bez internetu) |
| Hlídači | `speech.test.ts`, `banderole.test.ts`, `stoneSkill.test.ts` |

## Jak přidat hlášku

1. Řádek do `NPC_LINES`. Nová příležitost je nový klíč. `vault:true` znamená jen pod klenbou.
2. V pravidle hry zavolat:

```ts
speak(next, man, pickLine('noise', !getLocationInfo(next).isOutdoors, hash32(next.seed, next.nextLogId)), 'Jde po zvuku kamene.');
```

Nic dalšího se nezapojuje, kronika i páska přijdou samy. Podmínkou je, že akce projde přes `commit` v `App.tsx`.

## Pravidla

- **Mluvčího vidíš:** v kronice je jménem, páska visí nad jeho hlavou a drží se ho.
- **Nevidíš ho:** „Ze tmy“, bez jména, tmavší páska nahoře uprostřed. Žádný směr se neprozradí.
- Zmizí-li z dohledu během řeči, páska zůstane, kde byla.
- Zvířata nemluví, mají jen zápis v kronice.
- Nejvýš 32 znaků, aby se páska vešla na telefon. Na pásce bez uvozovek.
- Hláška se vybírá z hashe hry, nikdy z `Math.random`.
- Páska se objeví 0,7 s po události, visí 3,8 s a rozvine se od strany mluvčího. Nová nahradí starou. Neblokuje klik ani dotyk.
- Do uložené hry se nic neukládá.

## Vzhled (mění jen autor)

Pergamen se dvěma svinutými konci. Dolní míří k mluvčímu a svinuje se k divákovi, horní od diváka. Černé gotické písmo, červené první písmeno a červená kudrlinka za textem.

## Zatím není

- **Hlas.** Autor ho bude řešit později; patří k `speak()`.
- **Mluvčí, který není nepřítel** (přátelské postavy). Páska se umí zavěsit jen nad figuru nepřítele.
- „Kdo je tam?“ při zpozornění je dál jen v kronice a přes `speak()` nejde.
