# Dostavba statického podzemí v0.3.1 — implementace

Základ: aktuální veřejná větev main repozitáře ondrex-ember/Subterraneum-v0.1,
commit 4aec65cb2bf89b23d5040acd2ad9bf80a0dc82b3 (ověřeno 31. 12. 2026).
Tento balík je hotová změna souborů podle schváleného návrhu v0.3, nikoli celý repozitář.

## Instalace
1. V kořeni lokálního repozitáře spusť `git rev-parse --short HEAD` a `git status --short`. Základ má být 4aec65c. Pokud některý přepisovaný soubor už má vlastní necommitované změny, nejprve je zálohuj a sluč, nepřepisuj je naslepo.
2. Rozbal ZIP do kořene repozitáře (tak, aby `src/`, `docs/` a `qa/` navázaly na stávající adresáře). Potvrď nahrazení uvedených souborů.
3. `npm install` jen v případě chybějících závislostí a `npm run build`.
4. Volitelně testy, níže. Spusť `npm run dev`, otevři editor a novou nebo existující výpravu. Zálohuj staré lokálně rozpracované editorové drafty. Pokud GitHub Pages otevře starý koncept, načti aktuální `src/maps/static-floors.json` přes Import.
5. Až po kontrole můžeš změny commitnout vlastním postupem. Nic nebylo commitováno na GitHub.

## Co je v mapě
- P1: S1 7 / S2 21 / S3 20 polí; mříže (10,2), (11,7), (4,19). S3 je za původní klecí Bestiáře, klíč zůstává.
- P2: K1 22 / K2 15 / K3 15 polí; mříže (4,8), (4,13), (4,17), (4,20), (6,17), (6,20).
- P4: K4 15 polí; mříže (18,8), (18,11).
- Celkem 115 fyzických polí, 1 035 m², 11 fyzických mříží s DC 13. Dalších 45 buněk je projekce; v datech 160 změn buněk, 17 reprezentací mříží.
- P4 se stále vytváří až při první návštěvě. P2/P4 sdílí stejné dveře, křídu a průzkum. K2/K3 patří P2, K4 P4. Prahy původní spojky 22/4, závora (17,12) a ostatní patra zůstávají.
- Bez nových nepřátel, kořisti, questů, dekorativních assetů, nových klíčů nebo portálů. Stávající automatické prostředí enginu se použije i v novém prostoru.
- P1/P2 mají půdorys přímo v editorových datech. Společný půdorys K2–K4 je chráněn před běžným samostatným malováním. V K2/K3 lze přidávat obsah na P2, projekce K4 na P2 zásadně bez obsahu. P4 zůstává stávajícím samostatným lazy blueprintem, zatím mimo seznam editorových pater; jeho vlastní K4 obsah bude potřeba později doplnit na P4 ve zdroji nebo při rozšíření editoru. Při změně geometrie společného prostoru aktualizuj obě reprezentace a registr podle docs/PODZEMI.md, zachovej historický migrační podklad.
- Uložené výpravy: nové prostory se doplňují pouze do známého původního půdorysu a dosud holé skály. Přepsané / nekompatibilní mapy a obsazená pole se automaticky nemění, aby se nesmazala vlastní tvorba.

## Ověření
92 testů ve 12 vybraných testovacích souborech prošlo (0 selhání), včetně skutečných historických výprav, přechodů P2/P4, P4/P5, uzamčených mříží, sdíleného stavu, editorového ochranného pravidla, opakované migrace, jádra mapy a procedurálního křídla. Všechny nové brány mají dvě protilehlé přístupné strany a kámen po obou bocích.
Půdorys je vyrenderovaný přímo ze zdrojových map, nikoli náčrt.
Celý Vite build a živý 3D průchod v prohlížeči nebyly v tomto prostředí spuštěny; pracovní kopie obsahovala přesné potřebné textové zdroje, nikoli všechny binární assety. Renderer a editor prošly syntaktickou kontrolou TS/TSX; plný frontend typecheck nebyl možný kvůli neúplným závislostem.

`node --import tsx --test src/game/connectors.test.ts src/game/wellPassage.test.ts src/game/saveFile.test.ts src/game/savedGames.test.ts src/game/catWays.test.ts src/game/bestiary.test.ts src/game/engine.test.ts src/game/movement.test.ts src/game/mapBlueprints.test.ts src/game/precinctLock.test.ts src/game/undercroft.test.ts src/game/staticInfill.test.ts`

## Přepisované a nové soubory
- `docs/PODZEMI.md`
- `docs/podzemi-plan.svg`
- `docs/podzemi-plan.png`
- `qa/mapa.mts`
- `src/editor/MapBuilderApp.tsx`
- `src/game/bestiary.test.ts`
- `src/game/connectors.test.ts`
- `src/game/connectors.ts`
- `src/game/dungeonData.ts`
- `src/game/galleryData.ts`
- `src/game/renderer3d.ts`
- `src/game/saveState.ts`
- `src/game/staticInfill.test.ts`
- `src/game/staticInfill.ts`
- `src/game/wellPassage.test.ts`
- `src/maps/static-floors.json`
- `src/maps/static-infill-v03.json`

## Kontrolní SHA-256 původních zdrojů
Tyto otisky jsou pro soubory dostupné v pracovní kopii před změnou. Pokud se lokální soubor liší, před přepsáním zkontroluj diff.

- `16960847f930eb09b9cb815cf3d4168d1ba42374f7473016ae9938cfdf7dce0d` — `docs/PODZEMI.md`
- `f50f3154a1c5882cdc537dbd263dd7eecc43a4380b4a35d604a5cd5994235849` — `qa/mapa.mts`
- `39ba52584471ca66b12a449011d72d68f62611da6a1960138882b7b3120af55b` — `src/editor/MapBuilderApp.tsx`
- `c123d5e1a6624b890764e099ceb15950aa8c8803d40c7fc0754ed71d38d32667` — `src/game/bestiary.test.ts`
- `f2e4f598239751bc95f6f2882d2e52f54b87fd5bd0f8a9091466f535d1f7a686` — `src/game/connectors.test.ts`
- `791c40abfaa70b98bb73174ab611cb7c6ef531d50b736ad7fe6b39c3ccc63dfa` — `src/game/connectors.ts`
- `275038f446485509c6f0517f8e2ac56804f4493b0cc7a446ed599eafa3129ec2` — `src/game/dungeonData.ts`
- `bc54be2d9fa898443c4abb77542a7f4de6a177958259bac5c1649f138cfacbf0` — `src/game/galleryData.ts`
- `578eefe2898bfd42cd5803b82c8346376ba29a23954042cf9d0e8c05a00e5909` — `src/game/renderer3d.ts`
- `9b9cb73e77c7cd4ffa614178722c8c5a37b5e823e96a0c286880674bf47bc643` — `src/game/saveState.ts`
- `80cc3a501af1361255a46846a67fb58a9d1a37a555ad86b71398fb0198f3388c` — `src/game/wellPassage.test.ts`
- `2b48d685eca89003e5bf5d31f856b8fe9beb0ad9755eed44e9db67812bdd95a4` — `src/maps/static-floors.json`
