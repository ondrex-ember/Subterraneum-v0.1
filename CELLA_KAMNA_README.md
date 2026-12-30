# Cella – gotická kachlová kamna v0.1

Cílový repozitář: `ondrex-ember/Subterraneum-v0.1`, větev `main`, ověřený commit `1998a9ca7641b2f387f061f13e04093f2a322f54`.

## Umístění (z dodané automapy)
- Patro -1, Cella, souřadnice mřížky **(30, 4)**, směr **3 = západ**.
- Mapa vykresluje Cella pomocí posunu x = x - 35, proto je na obrázku západně od Foculu.
- Nový model stojí zády u západní stěny, střed podél ní je 13,33 m (17 cm od středu označeného pole směrem k severu). Tím zůstává mezi kamny a koncem postele 12 cm volného místa.
- Původní umyvadlový stolek na (30, 3) je napravo od kamen při pohledu ze screenshotu. Není přesunut ani zdvojen.
- Zachováno: postel, výzdoba, okna, světla, mapa, save, zařízení pokoje a všechny jejich interakce.
- Pouze grafický statický objekt; bez nové mechaniky topení, komína, přemístění objektů nebo nové kolize.

## Instalace
Rozbal složku `src/` do kořene uvedeného repozitáře. Přepíše se pouze stávající soubor `src/game/monasteryGeometry.ts`; přibude samostatný model, jeho PBR textury a regresní test. Pokud jsi mezitím monasteryGeometry.ts lokálně upravil, nepřepisuj jej celý: přenes pouze nový import a pět řádků u komentáře „The exact square from the Cella automap“. Zbytek je původní soubor z uvedeného commitu.

Kontrola:
```bash
npx tsx --test src/game/cellaStove.test.ts
npm run build
```

Ověřeno samostatně proti Three.js r188: reálné rozměry 0,95 × 1,75 × 0,775 m včetně vystouplých dvířek a prstence, správné natočení i pozice, bez průniku s postelí, stolem nebo středem průchozího čtverce. Celý Vite build nebyl v tomto pracovním prostředí spuštěn. Změny nebyly commitnuty ani pushnuty.
