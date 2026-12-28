# Bestiarium 3D – aktualizace modelů, pohybu, zvuku

Výchozí veřejná revize: `7af96dfc932488ad59dfafd4e500f23b0eee8b6b`.
Balíček obsahuje pouze změněné či nové soubory. Číslo 7.13 je označení balíčku, nikoliv změna herního formátu uložení.

## Co přibylo
- Osm jeskynních modelů: podzemní pes, velká krysa, velký had, velká ropucha, kopáč, přízrak horníka, ohnivý strážce a jeho varianta podle Oldovy kresby. Texturované objemy, článkované končetiny, čelisti, ocas, pohyb a útoky. Původní ilustrace zůstávají nezměněny jako zdroj pixelů a bezpečná náhradní grafika.
- Vlk, Vít, přízrak a oba pavouci používají i průběžnou animaci pro real-time pohyb. Krok či změna orientace vyvolává kontakt s terénem, nikoli jen posun celého modelu.
- Dekorativní krysy, žáby, hadi, pavouci, brouci a stonožky mají instancované 3D objemy a animované části. Netopýři mají ponechanou stávající animaci křídel; světlušky zůstávají světelnými sprity. Generační kotvy, sběr a kolize jsou beze změn.
- Vlk má nové kňučení při zlomení morálky, pes jemně odlišnou variantu. Ostatní druhy používají své stávající bolestivé zvuky s individuální variantou pro ústup. Ústup již nepřehrává pád mrtvoly. V real-time souboji zablokovaný či minutý úder zachovává zvuk námahy a pohybu.
- Pro modely se zachovává existující editor: vybírá již existující typy nepřátel, které renderer zobrazí v 3D bez změny mapových dat. Nezměněny jsou pravidla, generátor, AI, loot a saves.

## Nasazení
Rozbal ZIP přímo do kořene repozitáře a přepiš soubory. Alternativně v kořeni použij `git apply --check cesta-k-souboru.patch` a následně `git apply cesta-k-souboru.patch`. Použij pouze jednu metodu. Pokud mezitím proběhla další úprava některého z těchto souborů, zkontroluj diff a začleň změny jednotlivě.

## Ověření
- `npm run lint`: OK.
- `node --import tsx --test $(find src -name '*.test.ts' -print)`: 337/337 OK (Linux shell).
- `npm run build`: OK (Vite hlásí stávající upozornění na velikost balíčku).
- Geometrie osmi nových aktérů ověřena offline 3D renderem z jejich skutečných herních modelů. Nejde o screenshot ze hry. WebGL herní scénu v této relaci nebylo možné živě spustit.

## Kontrola ve hře
1. Sleduj vlka při přibližování, otáčení i útoku v reálném čase a v tahovém režimu.
2. Vyzkoušej jeho ústup po zranění; neměla by se objevit animace mrtvého těla ani zvuk jeho pádu.
3. Projdi jeskyní s loučí i bez louče, zkontroluj čitelnost velkých nepřátel a drobných krys/žab/hadů.
4. V editoru vyzkoušej existující typy nepřátel a obě varianty ohnivého strážce při jejich obvyklé konfiguraci.
5. Poslechni hlasitost kroků za rohem, ústupu, zásahu, minutí a blokace. Změř mobilní FPS v hustém chunku.

## Pohyb a útoky (28. 12. 2026)
- Krysa a pes mají tlapy ukotvené na zemi, ropucha skáče (přikrčí se, letí, dopadne). Mění se jen obraz; polohy, zásahy a poškození počítá hra jako dřív.
- Rychlý a těžký útok vypadají různě a liší se už nápřahem. Těžký útok zvířete je výskok dopředu a zpět.
- Zásah, klidové dýchání a pád (asi 0,7 s) u všech jeskynních modelů.
- V souboji s nízkým zvířetem před sebou se pohled mírně skloní, pokud hráč sám nekouká nahoru nebo dolů.

## Model ze souboru
Soubor `src/assets/subterraneum/models/<art>.glb` nahradí stavěný model. Jména: `giant_rat`, `giant_toad`, `cave_dog`, `wolf`, `giant_snake`, `spider_mother`, `spiderling` (dodáno 28. 12. 2026); dál `miner`, `miner_wraith`, `fire_guardian`, `fire_guardian_olda` (zatím stavěné).
- Y nahoru, čelem +Z, počátek na podlaze, rovnou v herní velikosti.
- Kostra s pojmenovanými kostmi. Zvířata: `body`, `head`, `upper_/lower_/foot_` + `FL FR BL BR`; volitelně `neck`, `jaw`, `earL/R`, `tail1`–`tail8`. Had: `body`, `neck` (pata vztyčeného krku), `jaw`. Pavouci: `body`, `upper_/lower_/foot_` + `1L`–`4R`, uzel `tip_` na konci nohy, volitelně `fangL/R`, `palpL/R`. Lidé: `body`, `head`, `upper_/lower_/foot_` + `L R`, `arm_L/R`; volitelně `forearm_L/R`.
- Pohyb řídí hra (nohy stojí na zemi, útoky, zásah, pád). Ze souboru se navíc hrají klipy `Idle` a `Attack` na kostech, které hra neřídí. První snímek `Idle` je klidový postoj (zavřená tlama).
- Úpravy pro čitelnost jsou v kódu: vlk, pes a krysa nesou hlavu výš než v souboru, vlk má větší uši, chladnější srst a svítící jantarové oči, pes oranžové. Ve skoku jdou tlapy modelu s tělem.
- Když soubor chybí, nenačte se nebo v něm chybí povinná kost, zůstane stavěný model a v konzoli je důvod. Pravidla hry ani uložené hry se modely nemění.

## Úprava dodaných modelů (v0.3)
Dělá ji `scripts/adapt-creature-models.mjs <složka s *_v0.3.glb>`:
- méně trojúhelníků, textury 512 px; 26 MB → 3,9 MB,
- volné chlupy pryč (v herním rozlišení jen tečkovaly figuru), vousy krysy zůstávají napůl,
- vlk a pes mají o něco větší oči,
- kosti přejmenované podle seznamu výše, velikost podle herních postav,
- oprava vah: špičky předních tlap byly u krysy, ropuchy, psa a vlka navázané na hlavu a natahovaly se do trnů. **Autorovi modelů: opravit v Blenderu**, ať to příště dorazí správně.

## Velký kamenný aktér (GIGAS)
`stone_giant.glb` je 6,60 m vysoký s Y nahoru, +Z vpřed a počátkem na podlaze. Z důvodu měřítka a vlastní anatomie přehrává `StoneGiantModel` přímo vlastní klipy, nikoli IK běžného kopáče. Vzhled se dále upravuje ze schváleného modelu a jeho vlastního Blender zdroje, nikoli náhradní geometrií. Viz `GIGAS & SONUS` v `GIANTS-SONUS-v0.1.md`.
