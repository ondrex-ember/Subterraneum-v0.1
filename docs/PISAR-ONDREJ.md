# Písař Ondřej: golden karta

Zavedeno 30. 12. 2026. Hlavní hrdina, hraje za něj hráč.

**Data:** `src/game/hero.ts` · **karta:** tento soubor · **hlídač:** `src/game/hero.test.ts` · **náhled:** `docs/pisar-ondrej.png`

## Kdo to je

35 let, 1,90 m, 80–95 kg. Laický písař moravského kláštera, rok 1465. Dlouhé tmavé prošedivělé vlasy, šedobílý plnovous, kulaté brýle, šedomodré oči, civilní šaty.

## Soubory

| Co | Kde |
|---|---|
| Model ve hře (0,9 MB) | `src/assets/subterraneum/characters/ondrej.glb` |
| Vyrobí ho z dodaného modelu | `scripts/adapt-hero-model.mjs` |
| Portrét v UI (256 px, stará patina) | `src/assets/subterraneum/characters/portrait-scribe.png` |
| Předloha portrétu ve vysokém rozlišení | `art-reference/pisar-ondrej/portrait-hires.png` |
| Zdrojový `.blend` a dodaný `.glb` (36 MB) | u autora, do repa nepatří |

## Kde je ve hře

1. **Družina a deník:** portrét a jméno. Stará uložená hra s jménem „Bratr Písař“ se při načtení přejmenuje.
2. **Očima kočky:** po převtělení stojí tam, kde byl, s loučí v pravé ruce (tak ji hráč drží i před sebou) a holí v levé. Kočka začíná 1,5 m před ním, když není místo, 0,9 m nebo bokem. Celého ho uvidí po otočení a pohledu vzhůru.

Soubor modelu se stahuje, až když kočka umí převtělení (Felis 5). Do té doby, a když se nenačte, stojí jednoduchá figura.

## Pravidla pro další použití

- Louč pro jakoukoli postavu nebo držák: `createWorldTorch`. Koš, žhavé uhlíky i plamen jsou tytéž jako v ruce hráče.
- Hůl: `staffVoxels(foot)`. Bez parametru je krátká do ruky, s ním dosáhne na zem.
- Postoj je v `HERO_STAND` (metry; dívá se k +z, pravá ruka je na −x). Louč i hůl visí na kostech rukou, takže je pohyb unese s sebou.
- Postavu nahradit jiným modelem jde jen se stejnou kostrou (`mixamorig`), jinak spadne hlídač.

## Co ještě není

- **Režisér** (sezení, odpočinek): model má jen `Walking`, `Running` a `Mirror_Viewing`. Klid vsedě a odpočinek chybí.
- **Mrkání a ústa:** model nemá víčka ani čelist a brýle jsou srostlé s obličejem. Chce to úpravu od autora modelu.
- **Nízké stropy:** hlava je ve výšce 1,9 m, nízká místa nejsou po jednom projitá.
