# Subterraneum — Cella | Knihovny v0.2

Základ: veřejný repozitář ondrex-ember/Subterraneum-v0.1, commit d281b4bc75bb43784597f6ef4dd8410ec9ffedbb (seats).

## Instalace
Rozbalit ZIP do kořene repozitáře Subterraneum (přepsat pouze soubor src/game/monasteryGeometry.ts, ostatní soubory jsou nové). Při vlastních necommitnutých změnách v tomto souboru je nejprve porovnat; dodaný soubor vychází z výše uvedeného commitu. Nic se v GitHubu nemění automaticky.

## Co se mění
- Všechny tři stávající knihovny v Celle, bez změny jejich stanice, otočení a výškového/šířkového rozměru.
- Dubová prkna s podélnou kresbou, patinou, normálou a drsností; zadní díly, římsy, mělký lomený oblouk a kolíky.
- Atlas šestnácti hřbetů s vazovými žebry, slepotiskem a opotřebením, oddělené desky a listy, svitky a ležící stohy.
- Každá knihovna má jiný obsah; zachovány původní dekorace první knihovny (byliny a džbán).
- PBR mapy jsou sdílené, objekty se slučují existujícím systémem statické geometrie. Při chybě načtení textur zůstane základní barva.
- Beze změny půdorysu, chůze, stolu, světla, kamen, kamera/HUD/savů a ostatního mobiliáře.

## Ověření
20/20 testů v izolovaném testovacím stromu s Three.js:
cellaBookcase.test.ts, cellaFurniture.test.ts, monastery.test.ts, monasterySolids.test.ts, savedGames.test.ts. Nový test ověřuje obálku, materiály, validní UV a rozdíly v obsahu. Obě testovací uložené hry prošly načtením, přechodem pater a uložením. Plný Vite build a interaktivní kontrola přímo v prohlížeči zde nebyly provedeny.

Přiložený samostatný render ukazuje skutečnou geometrii a její textury; případný obraz vašeho enginu se může mírně lišit podle jeho osvětlení, pixelace a renderovacího nastavení.
