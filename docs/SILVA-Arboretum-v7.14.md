# SILVA – Arboretum (balíček v7.14)

Základ: veřejný commit `16db5213861f803847896b3ab0a15d868a721afd`. Označení balíčku v7.14, nikoli změna čísla verze hry.

## Změny
- Kořenové náběhy jsou pevně spojeny s kmenem, kopírují trojúhelníky skutečného lesního terénu, větví se a postupně mizí pod zemí. Přechody kryjí nízké mechové polštáře a tráva.
- Matné nepravidelné kameny: kulaté, podlouhlé, velké balvany, ležaté plotny, skalní výchozy, lišejníkové kameny. Původní katalog zůstává; celkem 54 lesních modelů. Nové tvary používá hra i lesní editor.
- Mapa Kraje 9 × 16 → 9 × 24. Jižní hranice se otevře pouze na x=3–5, y=15. Arboretum má širokou mýtinu, centrální starý buk a obchozí stezky mezi různými dřevinami a skalkami.
- Výpravy s původním ukázkovým lesem se rozšíří automaticky. Vlastní upravené lesní mapy se automaticky nepřepisují. Editor nabízí samostatné rozšíření původního lesa; vlastní mapy lze rozšířit ručně.
- Beze změn podzemních pater, nepřátel, souboje, ekonomiky, předmětů a formátu uložených her.

## Nasazení
Před instalací si ulož vlastní změny a autorské mapy. ZIP obsahuje pouze změněné zdrojové soubory v relativních cestách. Rozbal jej do kořene repozitáře. Pokud od uvedeného commitu mezitím proběhly vlastní úpravy, preferuj Git patch a zkontroluj konflikty; zejména nepřepisuj bez kontroly `src/maps/static-floors.json`, máš-li vlastní mapu v repozitáři.

```sh
git apply --check Subterra_Silva_Arboretum_v7.14.patch
git apply Subterra_Silva_Arboretum_v7.14.patch
npm run lint
npm run build
```

## Ověření
- TypeScript lint: OK.
- 347 testů: 347 OK, 0 selhání.
- Produkční build: OK (existující upozornění na velikost chunků).
- QA: offline render skutečných Three.js modelů, ověření kořenů před/po, arboreta a různých kamenů. Nejde o živý screenshot z WebGL hry.
- Skutečné mobilní FPS nebylo měřeno. Počet přímých meshů lesní dávky je 17 místo 14; větší mapa má přirozeně více trojúhelníků (přibližně 448 tis. oproti 283 tis. na původní mapě).
