# Gotické křeslo a trámový stůl: golden karta

Zavedeno 1. 1. 2027 podle dvou fotek od autora. Jedna sada ze stejných dvou tmavých dubů.

**Data:** `src/game/gothicFurnitureData.ts` · **modely:** `src/game/gothicFurniture.ts` · **karta:** tento soubor · **hlídač:** `gothicFurniture.test.ts`, `seats.guard.test.ts` · **náhled:** `docs/nabytek.png`

![Gotické křeslo a trámový stůl](nabytek.png)

## Kusy (měřítko 1)

| Kus | Šířka × hloubka × výška | Co umí |
|---|---|---|
| `armchair` gotické křeslo | 0,78 × 0,70 × 1,98 m | sedí se na něm (sedák 0,50 m, rodina `chair`), nedá se projít ani přeskočit |
| `bigTable` velký trámový stůl | 2,50 × 1,04 × 0,80 m | nedá se projít |

## Do Celly

1. Editor → **Cella · Interiéry** → nahoře v seznamu „Gotické křeslo“ a „Velký trámový stůl“ → **Přidat do Celly** (nebo přetáhnout na půdorys).
2. Oba přidané po sobě stanou uprostřed k sobě: křeslo za severní stranou stolu, čelem na jih.
3. Posun: **Umístit na půdorysu** nebo čísla X a Z. Otočení: **Otočit o 90°** nebo úhel. Silná hrana v půdorysu je opěradlo.
4. **Uložit JSON** → `src/maps/monastery-interiors.json` → commit. Na GitHub Pages se soubor jen stáhne; do `src/maps/` se vloží ručně.

Editor drží nábytek na podlaze a uvnitř místnosti, měřítko jen 0,95–1,25 (zmenšený stůl by byl ve výšce lavice) a nepustí ho do vchodu do Foculu. Překryv s ostatními kusy nehlídá.

## Jinde

Modely nic o Celle nevědí. `createGothicFurniture(id, createGothicMats(dub, železo, keZrušení))` vrátí kus se středem v počátku, podlahou v `y = 0` a čelem do `+z`. Kdo ho postaví do jiného světa, přidá tam i jeho sedadlo (`SEDANI.md`) a pevné bloky.

## Co neumí

- Hráč na stůl zatím nic neodkládá. Na trámovém stole leží živý model kláštera ([MODEL-KLASTERA.md](MODEL-KLASTERA.md)).
- Moucha, pavouček ani kočka o nábytku nevědí a projdou jím.
- V pochodu po polích nábytek nebrání; pevný je jen ve volném pohledu, stejně jako nábytek refektáře.
- Šikmo otočený stůl se obchází po několika hranatých blocích, na rozích o pár centimetrů nepřesně.
