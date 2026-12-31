# Subterraneum – předání změn

- Vždy ověř aktuální výchozí commit repozitáře; nepřepisuj nesouvisející práci.
- Před předáním balíku (ZIP, patch) nebo doporučením commitu spusť v přesně té
  verzi zdrojů, kterou předáváš, `npm run check`. Tento příkaz provede typovou
  kontrolu, celou sadu `npm test` (včetně `src/game/world`) a produkční build.
  Použij Node.js 22 podle GitHub Actions. Cílené testy nestačí jako finální
  kontrola; počet neúspěšných testů musí být **0**. Při opravě opakuj celou
  kontrolu po poslední změně kódu. Neskrývej ani nevynechávej existující testy.
- Při selhání CI najdi konkrétní `not ok` a jeho assertion v logu GitHub Actions,
  nehádej příčinu ze závěrečného součtu. Reprodukuj selhání a přidej regresní
  test, pokud stávající nepokrývá opravený případ.
- `state.enemies` není automaticky seznam hrozeb. Přátelská moucha v Celle je
  rozpoznatelná pomocí `isCellaFly`. Při změnách aktérů zkontroluj vedle boje také
  kolize/pohyb, posednutí, sezení, sbírání, doprovodné NPC, indikátory nebezpečí,
  save/import a starší nebo umělé scénáře. Neměň přitom chování jiných druhů.
- Necommituj ani nepushuj bez výslovného souhlasu uživatele. Uveď skutečný výsledek
  finální kontroly a skutečnosti, které se nepodařilo ověřit (např. WebGL).

- Pro rychlou iteraci `npm run test:fast`; geometrické kontroly lze samostatně
  spustit příkazem `npm run test:geometry`. Obě sady jsou pouze výběry;
  závazná kompletní kontrola zůstává `npm run check`.
- Statický `StaticRayIndex` je jen broad phase: nesnižuj hustotu paprsků ani
  nevynechávej původní přesný Three.js test průsečíku.
