# Scriptorium · Subterraneum — Art Pass 03: Družina a nepřátelé

Vizuální vývoj pokračuje z Art Pass 01 (Bertoldova chodba) a Art Pass 02 (Louče a rekvizity).
Samostatný prototyp, zatím bez integrace do Scriptorium/Chronicon.

## Spuštění na Windows
1. Rozbalte celý ZIP.
2. V terminálu VS Code přejděte do složky `dist` (pokud tam již nejste).
3. Spusťte `python -m http.server 8000`.
4. Otevřete http://localhost:8000 (nikoliv adresu [::]).
5. `http://localhost:8000/?autostart=1` přeskočí úvodní obrazovku.

Vývoj ze zdrojů: v kořeni projektu `npm install --legacy-peer-deps`, `npm run dev`.
Nový build: `npm run build`.

## Art Pass 03
- Osobité portréty družiny (Bratr Písař, Havel), oba v rozlišení 256 × 256 px.
- Pašerák Vít, vlk z moravské nivy, Strážce kadidelnice: nový detailní pixel art, každý 2 samostatně nakreslené pózy v transparentním PNG (klid a útok). Vít 336 × 390, vlk 378 × 264, přízrak 336 × 390 px.
- Všechny dvojice jsou rozměrově sjednocené a ukotvené k zemní rovině. Klidový pohyb je vytvořen mírným dýcháním, útok používá vlastní pózu a výpad, zásah zpětný pohyb a barevnou odezvu, porážka krátký vizuální pád/zmizení. Přízrak se vznáší.
- Reakce na původní vyřešený nepřátelský tah (změna indexu záměru). Žádný nový herní tah, poškození nebo RNG. Postavy zůstávají 2D sprity v prostorové scéně. Při chybě načtení jednoho druhu se použije jeho původní grafika.
- Nový HUD: portréty, zdraví, úroveň, zbroj, XP, kořist, mapa z pergamenu, kompaktní směrová tlačítka. Na mobilu zůstává základní ovládání a zdraví vždy na obrazovce, mapa/družina/kronika jsou rozbalitelné panely. Po začátku souboje se informační panel zavře a neaktivní navigace uvolní místo pro bojové povely. Pochodeň je při souboji na úzkém displeji menší.
- Desktop má všechny informace v pravém panelu. Mobilní zobrazení se přizpůsobuje aktuální výšce okna a orientaci.

## Soubory
- `src/assets/subterraneum/characters/`: osm hotových PNG.
- `src/game/authoredEnemies.ts`: načítání dvojic spritů a čistá funkce útočné animace.
- `src/game/renderer3d.ts`: integrace animace, osvětlení, kontakt se zemí a vykreslení.
- `src/components/DungeonHud.tsx`, `src/index.css`, `src/components/CombatPanel.tsx`, `src/components/Automap.tsx`, `src/App.tsx`: grafické změny rozhraní.
- `art-reference/artpass03/`: původní portrétní atlas a 3×2 atlas na jednolité purpurové klíčovací ploše. Hotové herní sprity mají odstraněné pozadí. `engine-preview/` obsahuje snímky z reálného testovacího buildu.
- Art Pass 01 a 02 jsou zachovány; poznámky a referenční výtvarné atlasy viz předchozí složky v `art-reference`.

## Ověření
- `npm run lint`, `npm run build` — OK.
- `node --import tsx --test src/game/engine.test.ts src/game/authoredMaterials.test.ts src/game/authoredEnemies.test.ts` — 14/14 testů.
- Automatický průchod Chromium (WebGL softwarový renderer): 1440 × 900, mobil 390 × 844 i 360 × 640 a emulované zobrazení na šířku. Všech osm nových lokálních assetů, celkem 26 PNG, načteno.
- Pohyb, boj, porážka Víta, výstup na povrch, setkání s vlkem, návrat, odemčení mříže, sestup do krypty a setkání s přízrakem. Dotykové ovládání, boj a rozbalení informačních panelů. Bez JavaScriptové výjimky a bez chyb lokálních assetů. Testovací prostředí blokovalo externí webfont; vestavěný fallback fungoval.
- Reálný telefon a jeho výkon zatím nebyly testovány. `engine.ts`, `dungeonData.ts`, pravidla, statistiky, mapy, vstupní data, renderer 2.5D, audio a původní závislosti zůstaly beze změny. Vite hlásí stávající upozornění ohledně velikosti bundlu a konfigurace; build dokončil.

## Další etapa — Art Pass 04
Sjednotit zatopenou kryptu a venkovní okolí kláštera s novým výtvarným směrem: zdi, vlhkost, vodní hladina, kaluže, sarkofágy, vegetace a terén. Původní grafika těchto unikátních lokací zatím vizuálně zaostává za Bertoldovou chodbou.
