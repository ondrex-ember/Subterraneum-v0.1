# Lumen Subterra – dva průsvity k povrchu

Základ veřejného repozitáře: `55bb83e3a9d439ef711cc764e72b35ab7dc30dd4` (CAt upgrade). Označení balíčku v7.15, nikoli změna čísla verze hry nebo generátoru.

## Kde jsou

- **První jeskyně – Útočiště za Průlomem:** chunk (0,1), políčko (8,20), na severní straně dřevěné galerie. Malá skutečně vyříznutá dutina ve stropu, zalomený kamenný průduch, studené denní světlo a prach v šikmém paprsku. Viditelná už přibližně od vstupu.
- **Druhá jeskyně – Síň ozvěn:** chunk (0,0), severní stěna políčka (6,2). Zavřené dubové dveře s železným kováním, kamenné ostění, úzké zamřížované okénko nad nimi, teplejší paprsek směřující na dno síně. Práh ve výšce 3,63 m na nechozené galerii. Žádné nové schody ani možnost interakce.
- Obojí je viditelné i se zhasnutou loučí; při volném 3D pohledu lze zvednout kameru a prohlédnout si otvor nebo dveře. Světlo je zatím stálé, bez napojení na venkovní čas a počasí.

## Jak funguje generátor

`caveData.ts` definuje neměnnou vstupní soustavu čtyř komor (2×2 chunky; každý 16×16 polí po 3 m). `generateChunk.ts` vybírá verzi generátoru, `generateV2.ts` rozšiřuje svět deterministicky podle seedu a souřadnic; společné portály odpovídají na hranicích chunků. `worldLayout.ts` vybírá biomy a zvláštní ručně definované místnosti. `worldStore.ts` udržuje omezenou LRU cache; renderer načítá 3×3 chunky kolem hráče a stav ukládá jen změny proti deterministickému základu.

Nové prvky využívají právě pevné vstupní komory. `caveDaylight.ts` obsahuje souřadnice, geometrickou podobu, objemové paprsky, statické kuželové světlo a jemný odraz u ústí. `caveChunkRenderer.ts` lokálně nahradí příslušné stropní nebo stěnové trojúhelníky. Nevytváří nové herní dlaždice, východy ani druhé hratelné patro. Proto fungují i ve starých výpravách (verze 1 i 2), bez migrace. Ostatní chunky, statický dungeon, Foculus, SILVA, kočky, loot, kolize a souboj nebyly změněny.

## Nasazení

ZIP rozbal do kořene repozitáře (jen 4 změněné soubory). Případně použij samostatný patch:
```sh
git apply --check Subterra_Lumen_v7.15.patch
git apply Subterra_Lumen_v7.15.patch
npm run lint
npm run build
```

## Ověření

- TypeScript lint, 376 automatických testů a produkční build.
- Nové testy: deterministické pozice, skutečné otvory zkontrolované raycastem, zachování kolizní stěny, neměnnost herního stavu, odstranění a uvolnění geometrie při streamingu.
- Skutečný WebGL render ve vývojářském náhledu s produkčním 3D rendererem a načteným herním artem. Paprsky jsou průhledné, respektují hloubku scény; dva lokální spoty bez shadow map a krátkodosahová světla kolem ústí.
- Náhled zachycuje různé kamery v současných jeskyních, nikoli ilustraci. Skutečné mobilní FPS nebylo měřeno; build má stávající upozornění na velikost chunků.
