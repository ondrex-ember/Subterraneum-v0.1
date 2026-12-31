# Knihovna: schránka na knihy, svitky a mapy (golden)

Police v Celle jsou první schránka. Stejný díl poslouží v Knihovně.

## Díly

| Soubor | Co dělá |
|---|---|
| `src/game/library.ts` | `LIBRARY` (položky se stálým `id`), `CONTAINERS` (co kde stojí) |
| `src/components/LibraryShelf.tsx` | seznam ve schránce, čtení přes celou obrazovku, studium s potvrzením |
| `src/components/MonasteryMap.tsx` | mapa kláštera kreslená z `precinctData.ts`, jde přiblížit |
| `src/game/library.test.ts` | hlídá id, studium, batoh a uložení |

## Jak přidat

- **Spis, svitek:** řádek v `LIBRARY` (`id`, `kind`, `title`, `latin`, `blurb`, `pages`) a jeho `id` do schránky.
- **Schránka:** řádek v `CONTAINERS` a `<LibraryShelf state={state} container="…" onStudy={…}/>` u daného zařízení.
  `performHomeAction` dnes studuje jen u police v Celle; další schránka se studiem tam přidá svou podmínku.

## Pravidla

- Do batohu se nic nebere. Čte se na místě.
- `id` se po vydání nemění.
- Studium je jednorázové. Zatím dává jediné: `aranea: 2` (viz `ARANEA.md`).
