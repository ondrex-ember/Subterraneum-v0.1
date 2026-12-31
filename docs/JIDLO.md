# Jídlo: golden karta

Zavedeno 31. 12. 2026. Chléb a sýr, které stojí na stole, polici nebo ve spíži, se berou odsud.

**Data:** `src/game/foodModels.ts` · **karta:** tento soubor · **hlídač:** `src/game/cellaTray.test.ts` · **náhled:** `docs/jidlo.png`

## Kusy

| Funkce | Co to je | Poloměr / výška |
|---|---|---|
| `createBreadBasket(materials)` | proutěný košík se dvěma uchy a třemi bochníky s křížem | 0,20 m / 0,19 m |
| `createCheeseWheels(materials)` | dva bochníky sýra na sobě, horní nakrojený | 0,145 m / 0,164 m |
| `createCrumbs(materials)` | hrstka drobků | 0,05 m |

Počátek je uprostřed paty, čelo je +z, míry v metrech.

## Zásady

- Kůrka, střída, kůra i díry jsou malované po texelech v kódu (`DataTexture`, ostré texely jako na zdech). Žádné obrázkové soubory.
- Materiály se předají volajícímu do seznamu; s materiálem zmizí i jeho textura.
- `BREAD_SPOTS` a `CHEESE_SPOTS` říkají, kde na kusu může sedět něco malého. ID se jen přidávají.

## Kde to dnes je

Tác v Celle (`cellaTray.ts` + `monasteryGeometry.ts`).

## Ještě obrázkem

Refektář, spíž a police mají chléb a sýr dál jako ploché obrázky; džbán na tácu také.
