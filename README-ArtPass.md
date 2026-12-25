# Scriptorium · Subterraneum — Art Pass 05: vizuální sjednocení

Kumulativní výtvarný build v0.5, navazuje na Art Pass 01–04. Samostatný RPG prototyp (Olomouc, 1465); napojení Scriptorium/Chronicon je odloženo na další etapu. Tato verze nemění herní mechaniky ani zdrojová data.

## Spuštění na Windows
1. Rozbalte ZIP.
2. Otevřete složku Subterraneum-ArtPass-v0.5 ve VS Code.
3. V terminálu přejděte do složky `dist` (pokud tam již nejste).
4. Spusťte `python -m http.server 8000`.
5. Otevřete http://localhost:8000 (nikoli adresu [::]).
   Pro přeskočení titulní obrazovky použijte http://localhost:8000/?autostart=1.

Vývoj ze zdrojů: v kořeni projektu `npm install --legacy-peer-deps`, `npm run dev`. Nový build: `npm run build`.

## Vizuální změny
- Původní ilustrace titulní obrazovky nahradila nová 1672 × 941 px klíčová ilustrace gotické krypty. Bratr Písař a Havel sestupují se světlem do podzemí; obraz je adaptován pro portrét i krajinu. Kompozice je výtvarná, není přesným záznamem herního modelu nebo historickou rekonstrukcí.
- Dvanáct samostatných 96 × 96 px transparentních ikon: louč, křída, groš, klíč, antimonit, folium, cep, štít, dýka, dýmová šiška, obvaz, kronika. Zobrazeny v příslušných částech rozhraní včetně inventáře, soubojových akcí, upozornění a ovládání. Lokální PNG mají jednoduché náhradní ikony pro případ chyby načtení.
- Zásoby a kořist: vizuální sloty zobrazují existující hodnoty stavu a nedostupné předměty jsou ztlumené. Doplněn přehled loučí, dýmových šišek, obvazů a paklíčů.
- Souboj: ukazatel HP protivníka, viditelný záměr, podmínky, ikony jednotlivých akcí a jejich klávesy. Rozlišení odehraného tahu. Kombinace cepu a dýky má zlatě-červené zvýraznění. Krátká vizuální indikace zásahu na portrétu, přehlednější plovoucí text. Stará hláška se po pohybu/otočení nepřenáší do další chodby.
- Přechod mezi patry, odemčení mříže, odhalení tajné chodby, kořist, postup na úroveň, setkání s nepřítelem, křída, nové světlo, voda a zátuch mají dočasné obrazové oznámení odvozené pouze ze skutečně provedené akce. Automatické odvození bez nových RNG, odměn či změny herních tahů.
- Palivo pochodně skutečně ovlivňuje intenzitu světla, při 0 % zhasne plamen a osobní světlo, zbývající okolní světlo zůstává. Na plynovém políčku je plamen i osvětlení modravé, při opuštění políčka zpět teplé (obrazový efekt, nikoli nová mechanika). Změna odstínu kamerového plamene je shaderová, atlas se nepřekresluje; svět včetně svící a pochodní na zdech si zachovává vlastní barvy.
- Pergamenové nápisy, pauza a výsledek výpravy jsou graficky sladěny. Přechodové překrytí je neinteraktivní a respektuje nastavení omezeného pohybu.

## Soubory a integrace
- `src/assets/subterraneum/interface/`: 12 PNG ikon a titulní JPG.
- `src/components/TitleScreen.tsx`, `ItemIcon.tsx`, `DungeonHud.tsx`, `CombatPanel.tsx`, `DungeonViewport.tsx`, `src/App.tsx`, `src/index.css`: nová prezentační vrstva.
- `src/game/presentationEvents.ts`, `torchAppearance.ts`, `presentationEvents.test.ts`: čisté vizuální odvození stavu, šest nových testů.
- `src/game/renderer3d.ts`, `authoredProps.ts`: světelná a grafická aktualizace.
- `art-reference/artpass05/`: původní atlas předmětů a titulní ilustrace, referenční snímky z testovacího buildu, výsledky testů.
- Art Pass 01–04 včetně původních zdrojů a dokumentace zůstávají zachovány.

## Ověření a známé limity
- `npm run lint`, `npm run build` — OK.
- `node --import tsx --test src/game/*.test.ts` — 24/24 prošlo.
- Chromium s WebGL softwarovým rendererem: titulní obrazovka, změna žíly klávesnicí, vstup, pohyb, křída, relight, pauza, boj, výprava na povrch, návrat, odemčení mříže, sestup, voda, skutečný zátuch včetně modrého plamene, přízrak, zapečetěná brána, nápis, vítězství, nová hra, vyčerpání pochodně a opětovné rozsvícení, mobilní panely. Rozměry 1440 × 900, 390 × 844, 360 × 640 a 844 × 390. Bez JS a WebGL výjimek a bez chyb lokálních assetů. Načteno všech 55 produkčních PNG včetně 12 nových; titulní JPG se rovněž zobrazuje.
- Reálné mobilní zařízení a jeho výkon zatím nebyly testovány. V testovacím prostředí byl blokován externí webfont; vestavěný fallback fungoval. Vite zachovává stávající upozornění na velikost bundlu a konfiguraci.
- `engine.ts`, `dungeonData.ts`, mapy, RNG, statistiky, pravidla, audio a závislosti zůstaly beze změny. Při kontrole byl zjištěn původní rozpor mezi textem kořisti u Víta (18 grošů) a skutečnou odměnou engine (12 grošů); nový informační panel používá reálnou změnu inventáře, původní log/odměna nebyly v této výtvarné etapě měněny.

## Další etapa (návrh)
Po praktickém schválení grafiky doporučeno přejít k technickému plánu integrace Scriptoria a Chroniconu: rozhraní pro vstup do výpravy, inventář a výsledky, pravidla persistence a přenosu událostí. Zatím žádné živé propojení.
