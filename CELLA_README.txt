SUBTERRANEUM — CELLA / EDITOR INTERIÉRU v0.1
===========================================
Výchozí veřejný main: a0a3cf5b9c7fee818fb617ddc89885a307d18ca1 (boj 5d)
Repozitář: https://github.com/ondrex-ember/Subterraneum-v0.1/

INSTALACE
- Rozbal implementační ZIP do kořene lokálního repozitáře, aby src/ splynulo se stávajícím src/.
  Pokud již máš vlastní rozpracované změny, nejprve je zálohuj a sjednoť diff.
- Alternativně v kořeni použij pouze patch:
  git apply --check Subterraneum_Cella_Editor_v0.1.patch
  git apply Subterraneum_Cella_Editor_v0.1.patch
- Node 22: npm ci (pokud chybí node_modules), npm run dev.
- Otevři http://localhost:3000/editor.html#cella nebo záložku Cella · Interiéry v původním editoru.
  Veřejný build (npm run build:public) editor nadále záměrně neobsahuje.

PRÁCE S EDITOREM
- Katalog: 30 typů, z toho 13 stěnových skupin, 2 volně nastavitelné původní prvky,
  6 vkládaných dekorací a 9 chráněných položek/skupin.
- Stěnové stanice: výběr v knihovně, inspektor → Stěnová kotva nebo Přesunout na půdorysu.
  Na obsazené kotvě se kompatibilní stanice prohodí; neplatná kolize se odmítne.
  Přetažení z knihovny na stěnovou kotvu funguje stejně.
- Koberec a závěsný svícen: volná poloha v místnosti; koberec i změna měřítka a natočení.
  Svícen nechává bezpečnou výšku zavěšení a světlo se posune spolu s ním.
- Drobnosti: vyber typ (džbán, konvice, byliny, koš s chlebem, sýr, drobky), umísti,
  případně změň X/Z/Y, rotaci a měřítko. Dekorativní kopie lze duplikovat a smazat.
- Undo/Redo, výchozí stav (s potvrzením), obnovení jednotlivé kotvy, filtrování a vyhledávání.
- 3D řez používá původní buildMonasteryLevel a skutečné monasteryArt materiály. Orbitální myš:
  táhni pro rotaci, kolečko pro přiblížení. Oči hráče: klik na pole půdorysu a směrové ovladače.
  Den/noc, náhled kamen, strop. Náhled má záměrně lehčí osvětlení a omezenou obnovovací frekvenci.
- Hrát odsud: otevře skutečný engine s aktuálním konceptem v oddělené testovací výpravě;
  běžný save a domácí paměť se v tomto testu neukládají. Tlačítko nahoře vrací do editoru.
- Koncept v localStorage je vázaný na vydaný JSON (stará verze nepřekryje novou).
- Uložit JSON při npm run dev zapíše src/maps/monastery-interiors.json (jen lokální soubor).
  Na statickém hostingu stáhne JSON pro ruční vložení do src/maps/. Export/import funguje nezávisle.
  Hra načítá vydaný JSON a přizpůsobí výhradně stanoviště Celly; žádný automatický commit.
- Data jsou ve formátu schemaVersion: 1, room: cella, wall (kotvy), free (lokální metry),
  props (id, asset, pose). S prázdným souborem zůstává Cella přesně ve výchozím stavu.

ZÁSADY A OMEZENÍ v0.1
- Cella zůstává ve stávající topologii patra -1 a stávající přechody/load screen se nemění.
  Žádné změny Foculu, kuchyně, refektáře, Povrchu, dungeonu ani melee implementace.
- Nosná architektura, dveře, okna, tři nástěnné svícny, aktéři a materiály jsou v katalogu,
  ale v této etapě chráněné. Jednotlivé části komplexního nábytku zůstávají ve funkčních skupinách.
- Funkční stanice záměrně nelze duplikovat, volně škálovat ani naklánět.
  Mění stěnovou kotvu a natočení; jejich interakce, světlo, kamna/koš/oheň, stolička,
  pelest, návrat z expedice a místa mouchy na tácu se přesouvají společně.
- Kontrola rozmístění používá vymezené stěnové kotvy, obdélníkový odhad půdorysu nábytku,
  ochranu oken/vstupu a volný bod před kamny. Není to univerzální fyzikální kolizní editor.
  Drobnosti jsou čistě dekorativní a jejich nové kopie nemají interakce ani nové zásoby.
- Editor je primárně pro PC. Pro skutečný herní vzhled, zvířata, průchodnost a pohyb použij playtest.
- Nebyly změněny původní modely ani assety (GLB, textury atd.).

KONTROLY
- 7 nových cílených testů: 7/7, 0 selhání. Ověřeno přesouvání stolu, stoličky,
  kamnového ohně, koše, světla a obou míst interakce, perches mouchy, návrat ke stolu,
  import, odmítnutí kolizí a migrace staré editované Celly bez ztráty značek na podlaze.
- Chromium / produkční build: desktop (1100 × 760), původní 3D materiály, přesun,
  Undo/Redo, přidání, duplikace a odstranění dekorace, export ověřen načtením JSON.
  Playtest otevřel herní engine a nezměnil kontrolní hodnotu uložené výpravy.
  Návrat do editoru, mobilní viewport 390 × 844 bez horizontálního přetečení.
  0 JavaScript pageerror. Fyzický telefon a dlouhodobá zátěž na reálné GPU netestovány.
- Dev API: GET výchozí data, odmítnutí neplatné kotvy HTTP 400 bez změny souboru;
  validní POST HTTP 200 v izolovaném testovacím adresáři, uložené hodnoty ověřeny.
- Patch aplikován na čistou kopii aktuálního main: všech 17 výsledných souborů binárně shodných.
- Node 22.24.0, npm run check (kvůli změně vite.config.ts automaticky všech 147 testových souborů):
  1003/1003 testů, 0 selhání, typová kontrola a produkční build úspěšné.
  Build hlásí upozornění na velikost JS chunků a import JSON v konfiguraci Vite;
  nejde o chyby buildu.
- Žádný commit, push ani zápis do skutečné uložené výpravy.
