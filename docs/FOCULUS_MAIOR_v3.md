# Foculus Maior — Architectura v3

Výchozí public main: `df064232f68b14edf5ec4303e3cd9e3ff80b1369` (bestiary huds).
ZIP rozbal do kořene repozitáře Subterraneum-v0.1. Přepíše se pouze pět stávajících zdrojových souborů; další tři jsou nové. Pokud je tvůj lokální HEAD jiný nebo máš rozpracované změny v těchto souborech, nejdřív je porovnej; alternativně použij samostatný patch (`git apply --check` → `git apply`). Není potřeba používat oba způsoby.

## Co se změnilo

- Celé severní stavební pole krbu je vytvořeno jako zdivo. Původní plná stěna v poli krbu je nahrazena skutečným otvorem a navazujícími bočními stěnami. Ohniště má kamenný práh 8 cm, šířku ostění 2,70 m, otvor 1,90 m a světlou výšku 1,66 m.
- Profilované ostění, 13 klenáků, kamenná římsa, révový vlys, slepá kružba a čtyřlisty jsou skutečná geometrie. Dvě nástěnné přípory končí na konzolách ve výšce 2,48 m a vizuálně navazují na původní klenbu. Hlavní pilíře a bifora se neposouvají.
- Komín 1,30 × 1,20 m je souosý s ohništěm (X=10,50, Z=2,45 m). Průduch 0,60 × 0,50 m, výška 8,70 m; cca 1,73 m nad místní střešní rovinou. Severní střešní plocha je skutečně rozdělená kolem komínového tělesa. Starý komín Foculu je odstraněn; komín kuchyně zůstává.
- Golden Asset Utensilia: stojan, pohrabáč, lopatka, kleště, košťátko, 12 732 trojúhelníků, 17 meshe, 2 vložené textury. GLB má přibližně 0,42 × 0,362 × 0,924 m. Stojí na (X=12,15, Z=3,24 m). Při neúspěšném načtení existuje jednoduchý čtyřnástrojový fallback.
- Stejný stav paliva, svíčky, okna, původní herní políčka, interakce, pohyb i uložení. Žádné závislosti ani změny generátoru či enginu pravidel.

## Kontrola

Node.js 22.24.0: `npm run check` — typová kontrola, 873/873 testů, 0 neúspěšných, produkční build úspěšný. Vite vyexportoval původní GLB 754 180 B. Balíček obsahuje nový geometrický regresní test. Standardní upozornění na velikost Vite chunks zůstává. WebGL nebylo možné spustit v tomto prostředí (chybí binárka Chromium); náhled je render téže Three.js geometrie a stejného GLB v Blenderu s odlišným osvětlením. Návrh je herní, ne statický stavební výpočet. Nic nebylo commitnuto ani pushnuto.

## Soubory

- `src/game/foculusHearth.ts`
- `src/game/foculusHearth.test.ts`
- `src/game/monasteryGeometry.ts`
- `src/game/monasteryData.ts`
- `src/game/monasteryArt.ts`
- `src/game/renderer3d.ts`
- `src/game/precinctView.ts`
- `src/assets/subterraneum/monastery/props/foculus-hearth-tools.glb`
