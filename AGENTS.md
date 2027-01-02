# Subterraneum – předání změn

- Vždy ověř aktuální výchozí commit repozitáře; nepřepisuj nesouvisející práci.
- Před předáním balíku (ZIP, patch) nebo doporučením commitu spusť v přesně té
  verzi zdrojů, kterou předáváš, `npm run check`: typová kontrola, testy dotčené
  změnou (`scripts/qa-changed.mjs`) a produkční build. Použij Node.js 22 podle
  GitHub Actions; počet neúspěšných testů musí být **0**. Při opravě opakuj
  kontrolu po poslední změně kódu. Neskrývej ani nevynechávej existující testy.
- `npm run check:full` pustí všechny testy. Použij ho před větším zásahem do
  `engine.ts`, uložených her nebo generátoru světa. CI ho dělá každou noc
  a při ručním spuštění.
- Při selhání CI najdi konkrétní `not ok` a jeho assertion v logu GitHub Actions,
  nehádej příčinu ze závěrečného součtu. Reprodukuj selhání a přidej regresní
  test, pokud stávající nepokrývá opravený případ.
- Obsah patří do dat, ne do kódu: před přidáním předmětu, nepřítele, textu nebo
  rozmístění si přečti `docs/OBSAH.md`. Nový datový soubor zapiš do jeho tabulky.
  ID se nepřejmenovávají. `catalog.test.ts` neobcházej výjimkami.
- Novou funkci piš do nového modulu, ne do `engine.ts`, `renderer3d.ts`,
  `DungeonViewport.tsx` ani `App.tsx`; tam patří jen napojení.
- `state.enemies` není automaticky seznam hrozeb. Přátelská moucha v Celle je
  rozpoznatelná pomocí `isCellaFly`. Při změnách aktérů zkontroluj vedle boje také
  kolize/pohyb, posednutí, sezení, sbírání, doprovodné NPC, indikátory nebezpečí,
  save/import a starší nebo umělé scénáře. Neměň přitom chování jiných druhů.
- Necommituj ani nepushuj bez výslovného souhlasu uživatele. Uveď skutečný výsledek
  finální kontroly a skutečnosti, které se nepodařilo ověřit (např. WebGL).

- `npm run test:changed -- --list` ukáže, co by běželo. Pro rychlou iteraci je
  dál `npm run test:fast`, geometrie zvlášť `npm run test:geometry`.
- Pomalé testy (`monasteryWalk`, `bernardRound`, `quests/*`) běží jen při změně
  ve své oblasti, viz `SLOW` v `scripts/qa-changed.mjs`. Test, který čte soubor,
  ať ho čte přes `new URL('…', import.meta.url)`, jinak o té závislosti výběr neví.
- Statický `StaticRayIndex` je jen broad phase: nesnižuj hustotu paprsků ani
  nevynechávej původní přesný Three.js test průsečíku.
