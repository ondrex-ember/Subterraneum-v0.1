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

## Číslo verze (28. 12. 2026)

- Číslo na úvodní obrazovce musí s každým posunem verze narůst. Skládá ho `vite.config.ts`: řada (`0.9`) a počet commitů od základu.
- Nikde jinde se číslo nepíše ručně. Úvodní obrazovka ho bere z `src/version.ts`, titulek stránky z `%APP_VERSION%`.
- Workflow musí stahovat celou historii (`fetch-depth: 0`), jinak se číslo nespočítá.
- Řadu (0.10, 1.0) mění jen autor. Číslo v adrese GitHub Pages si mění autor sám; po přejmenování repa je potřeba upravit adresu v `SubterraneumBridge.js` ve Scriptoriu.

## Podzemí (30. 12. 2026)

- Před prací na patrech pod zemí si přečti `docs/PODZEMI.md`.
- Úsek, který drží dvě patra, se zapisuje jen do `CONNECTORS` v `src/game/connectors.ts`. Křídu, prozkoumání a dveře na dlaždicích měň přes `patchTile` a `revealAt`, jinak se druhá polovina nedozví.
- Čísla pater se nemění. `src/game/connectors.test.ts` neupravuj, aby prošel.

## Sedání (30. 12. 2026)

- Každé nakreslené sedadlo (lavice, křeslo, židle, stolička, kmen, pelest) patří do `src/game/seats.ts`. Karta `docs/SEDANI.md`.
- Nesedá se jen na kus s `closed` nebo obsazený.
- `src/game/seats.guard.test.ts` neupravuj, aby prošel. Dřevo ve výšce sedadla zapiš jako nábytek, nebo do `NOT_SEATS` s důvodem.
