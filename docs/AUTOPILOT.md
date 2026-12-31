# Autopilot drobné havěti: golden karta

Zavedeno 31. 12. 2026. Moucha (a později cokoli malého) sama létá, sedá, polézá a otáčí se. Dostane-li místnost, kterou si
může osahat, opouští místa s jídlem a chodí po stěnách a klenbě, jak ji napadne.

**Data:** `src/game/flyAutopilot.ts` (pohyb), místa přistání jako `Perch[]`, dnes `CELLA_PERCHES` v `cellaTray.ts` · **karta:** tento soubor · **hlídač:** `src/game/cellaTray.test.ts` · **náhled:** režisérská klapka v Celle

## Použití

```ts
const a = createAutopilot(perches, odkud, natočení, semínko, room?);  // room = {probe, min, max}
const view = stepAutopilot(a, dt); // position, quaternion, speed, vertical, attached, perch
```

Autopilot do hry nesahá, jen říká, kde jsou oči. Stejné semínko dá stejný let.

## Místo přistání

`id`, `name`, bod `at` a normála `n` povrchu, `r` (kam až se dá lézt), `food`, `weight`, případně `tilt` (kladný kouká k povrchu, záporný od něj).

## Volná chůze (s místností)

`room.probe` je paprsek, který řekne, co potkal (ve hře `muscaProbe`), `min`/`max` je kvádr, ve kterém moucha zůstává
(`CELLA_BOX`). Stěny a klenbu si hledá sama (`findSpot`), chodí po nich stejnou fyzikou jako Musca (`muscaMotion.ts`)
a oči jdou po skutečně prošlé cestě. Před vzletem chvíli stojí: dráhu osahává po kouskách (`WANDER.feel` za snímek).
Všechny rozmary (jak často, jak dlouho, jak rychle) jsou v objektu `WANDER`.

Modul není závislý na režisérovi. Přátelská moucha v neovládnutém stavu ho zatím nepoužívá (čeká na odsouhlasení
pohybu autorem); nepřátelské mouchy v dungeonu se netýká.

## Zásady

- Bez místnosti: nikdy dvakrát totéž místo za sebou, nikdy dvě nejídla za sebou.
- Nikdy neprochází geometrií a neopustí kvádr místnosti (hlídá test).
- Startuje a sedá strmě, aby neprošla tím, co stojí vedle.
- Nová místnost = nová data a test: každé místo je opravdu nakreslený povrch a let ničím neprochází.
- ID míst se jen přidávají (budoucí quest se na ně bude odkazovat).
