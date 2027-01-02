# Základy v Deníku (golden)

**Stav: golden od 1. 1. 2027.**

Deník → „Popisy“ → „Základy“. Krátké stránky o tom, co hráč potřebuje vědět: ovládání, louč, batoh, voda, cela, sekera a dřevo, kamna, uložení. Oddíl se v Deníku otevírá jako první.

## Pravidla
- Text je jen v `src/game/handbook.ts`. Čísla se berou z pravidel (`woodcutting.ts`, `stove.ts`, `water.ts`, `inventory.ts`), neopisují se.
- Stránka o zavřené části hry má `areas` a veřejná edice ji neukáže. Po uvolnění domu a povrchu se objeví sama.
- Nová věc, bez které se hráč nehne dál, dostane řádek nebo stránku.

## Veřejná edice dnes
Vidět jsou: Ovládání, Louč a křesadlo, Batoh, Voda, Uložení hry. Cela, sekera a kamna čekají na otevření domu a lesa. V autorském náhledu `?edice=verejna&dum=1` přibudou stránky Cela a Kamna v cele.

**Hlídač:** `src/game/handbook.test.ts`.
