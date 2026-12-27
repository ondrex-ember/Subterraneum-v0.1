# Pravidla pro práci v tomto repu

## Jádro mapy je uzamčené (27. 12. 2026)

- Před každou změnou mapy, budov, dveří nebo příběhu míst si přečti `docs/JADRO-MAPY.md`.
- Místa v `src/game/precinctData.ts` se neposouvají, nezmenšují a nemizí. Nová budova nahradí staveniště na stejném půdorysu.
- Podzemí leží přesně pod povrchem. Posun pater hlídá `src/game/precinctLock.test.ts`. Test neupravuj, aby prošel.
- Po přidání místa spusť `npx tsx qa/mapa.mts`, překreslí plán i data v `docs/`.
- Jádro smí změnit jen autor výslovným rozhodnutím, a to se zapíše do `docs/JADRO-MAPY.md`.
