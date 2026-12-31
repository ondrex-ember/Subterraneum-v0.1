# Režisér: golden karta

Zavedeno 31. 12. 2026. Kdo v Celle v klidu sedí, tomu se po chvíli ukáže světnice jinýma očima.

**Data:** `src/game/director.ts` (časy `DIRECTOR`) · **karta:** tento soubor · **hlídač:** `src/game/director.test.ts` · **náhled:** ve hře (Cella, sednout a 6 s se nehýbat)

## Pravidla

- Jen se dívá: nic nestojí, nic se neděje postavě a nic se neukládá.
- Začne po 6 s klidného sezení na některém ze sedadel v Celle (viz `SEDANI.md`). Rozhlížení počítání vrací na začátek.
- Klepnutí nebo klávesa vrátí vlastní oči; další klapka až po vstání a novém sednutí. Chůze postaví rovnou.
- Neběží, když je boj, otevřené okno, skrytá záložka nebo převtělení, a když přátelská moucha v Celle není.
- Během klapky zmizí ovládání a obraz je přes celou obrazovku (`data-ui-director` na kořeni).

## První klapka: moucha

Dívá se očima přátelské mouchy tam, kam zrovna doletěla: ta se po Celle toulá pořád sama (`AUTOPILOT.md`, „Přátelská moucha“) po tácu s jídlem (`JIDLO.md`), stěnách a klenbě. Zrak je stejný jako u Muscy (`muscaVision.ts`, přechází plynule s kamerou), bzukot také. Vzorec Musca se nemění.

## Další klapky (zatím nejsou)

Jiné oči (kočka) a drobné události v místnosti: nový záběr dodá jen polohu, natočení a zvuk; spouštění a návrat zůstávají.
