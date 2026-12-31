# Autopilot drobné havěti: golden karta

Zavedeno 31. 12. 2026. Moucha (a později cokoli malého) sama létá, sedá, polézá a otáčí se.

**Data:** `src/game/flyAutopilot.ts` (pohyb), místa přistání jako `Perch[]`, dnes `CELLA_PERCHES` v `cellaTray.ts` · **karta:** tento soubor · **hlídač:** `src/game/cellaTray.test.ts` · **náhled:** režisérská klapka v Celle

## Použití

```ts
const a = createAutopilot(perches, odkud, natočení, semínko);
const view = stepAutopilot(a, dt); // position, quaternion, speed, vertical, attached, perch
```

Autopilot do hry nesahá, jen říká, kde jsou oči. Stejné semínko dá stejný let.

## Místo přistání

`id`, `name`, bod `at` a normála `n` povrchu, `r` (kam až se dá lézt), `food`, `weight`, případně `tilt` (kladný kouká k povrchu, záporný od něj).

## Zásady

- Nikdy dvakrát totéž místo za sebou, nikdy dvě nejídla za sebou.
- Startuje a sedá strmě, aby neprošla tím, co stojí vedle.
- Nová místnost = nová data a test: každé místo je opravdu nakreslený povrch a let ničím neprochází.
- ID míst se jen přidávají (budoucí quest se na ně bude odkazovat).
