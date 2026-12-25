# Scriptorium · Subterraneum — Art Pass 02: Louče, výzbroj a rekvizity

Druhá etapa výtvarného směru schváleného 25. 12. 2026. Navazuje na Art Pass 01: Bertoldova chodba.
Mění pouze grafické materiály, animované pohledové sprity a prostorové rekvizity; nikoliv pravidla hry.

## Spuštění
- Rozbalte celý ZIP. Hotový build je ve složce `dist/`.
- Ve VS Code otevřete rozbalenou složku projektu. V terminálu přejděte do `dist` (jen pokud v ní již nejste).
- Spusťte `python -m http.server 8000` a otevřete http://localhost:8000 (nikoliv adresu [::]).
- Pro okamžitý vstup lze přidat `?autostart=1`.
- Vývoj ze zdrojů: v kořeni projektu `npm install --legacy-peer-deps`, `npm run dev`.
- Nový build: `npm run build`.

## První etapa — zachována
Šest 256 × 256 px materiálů (kámen, dub, klenby, podlaha), stíny a reliéf.
`src/assets/subterraneum/materials/`, `src/game/authoredMaterials.ts`.
Společné povrchy platí i v ostatních patrech; jejich unikátní povrchy zůstávají zatím původní.

## Druhá etapa — nové assety
- `src/assets/subterraneum/props/`: 4 samostatné pohledové sprity (384 × 384 px) louče, cepu, dýky a štítu včetně rukou a rukávů. 4 textury pro korodované železo, patinovanou mosaz, kůži a pergamen (256 × 256 px).
- `src/assets/subterraneum/effects/`: 3 fáze animace ohně a průhledná pavučina (256 × 256 px).
- `src/game/authoredProps.ts`: kamera, animace ohně, poloha výbavy podle poměru stran a původních časů pohybu/souboje, pavučiny a ohně v nástěnných svícnech.
- `src/game/gothicVaultGeo.ts`: kované mříže a zámky, nýty, truhly s kováním, prostorové dekorativní sudy.
- `src/game/renderer3d.ts`: integrace materiálů a sprite animací do původního rendereru.
- Pohledová výbava je záměrně 2D sprite ve 3D scéně; mříže, truhly i sudy nadále tvoří skutečná 3D geometrie. Dekorativní sudy a pavučiny neovlivňují kolize. Při chybě načítání nové výbavy zůstane původní 3D výbava k dispozici.
- `art-reference/artpass02/`: zdrojové výtvarné atlasy, v podsložce `engine-preview/` testovací snímky přímo z enginu. Nezaměňovat koncepty za skutečný herní výstup.

## Zachováno
`engine.ts`, `dungeonData.ts`, souboje, statistiky, mapy, vstupní data, renderer 2.5D, hudba a audio, HUD, nepřátelé. Zatím žádné napojení na Chronicon nebo Scriptorium.

## Ověření
- `npm run lint` — OK.
- `npm run build` — OK.
- `node --import tsx --test src/game/engine.test.ts src/game/authoredMaterials.test.ts` — 13/13 testů.
- Headless Chromium (WebGL software renderer), 1440 × 900 a 390 × 844: všech 18 nových/předchozích lokálních PNG načteno, bez JavaScriptové výjimky. Testovací prostředí blokovalo externí webfont; vestavěný fallback fungoval.
- Vyzkoušeno: pohyb, souboj cep/dýka, nepřítel poražen, zobrazení nové uzamčené mříže a truhly. Skutečné mobilní zařízení zatím netestováno.

Další etapa: výtvarné sjednocení postav, nepřátel, portrétů a poté kompaktnější HUD pro mobil.
