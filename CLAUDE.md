# Pravidla pro práci v tomto repu

## Jádro mapy je uzamčené (27. 12. 2026)

- Před každou změnou mapy, budov, dveří nebo příběhu míst si přečti `docs/JADRO-MAPY.md`.
- Místa v `src/game/precinctData.ts` se neposouvají, nezmenšují a nemizí. Nová budova nahradí staveniště na stejném půdorysu.
- Podzemí leží přesně pod povrchem. Posun pater hlídá `src/game/precinctLock.test.ts`. Test neupravuj, aby prošel.
- Po přidání místa spusť `npx tsx qa/mapa.mts`, překreslí plán i data v `docs/`.
- Jádro smí změnit jen autor výslovným rozhodnutím, a to se zapíše do `docs/JADRO-MAPY.md`.

## Uložená hra musí vydržet

- Hry v `qa/ulozene-hry/` se neupravují. Test `src/game/savedGames.test.ts` je musí načíst, odehrát a uložit.
- Kdo mění mapu, předměty, postavu nebo nepřátele, spustí tenhle test před odevzdáním.
