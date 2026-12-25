# Subterraneum · Foculus v0.8.1 — samostatná lokální verze

## Výchozí stav a zdroje
Navazuje na kompletní Nocturna v0.7 Audio, nikoli nový engine mimo projekt. Nová vrstva používá původní Three.js renderer, grid po 3 m, kameru, stejný GameState, kolize, interakce, automapu, družinu, soubojový systém, audio mixer a původní mapy. Původní nástup do podzemí zůstává. Přechod z háje na (6,4) do kláštera zůstává. V0.8.1 přidává moravský poklop na západním políčku Foculu (1,3), který vede na původní start sklepa (3,8), a zpáteční žebřík za hráčem na stejném políčku. Ostatní staré mapy a původní únikový poklop do háje (1,1) zůstávají. ID horního patra -1, povrch 0, sklep I=1, krypta II=2.

Předlohy přečtené z veřejného Scriptoria:
- [komora krbu](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/public/ui/foculus/chamber.webp)
- [široký gotický sál](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/public/ui/foculus/hall-wide.webp)
- [fireplace.js](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/src/systems/fireplace.js)
- [CookingSystem.js](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/src/systems/CookingSystem.js)
- [CoquinaVisuals.js](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/src/systems/CoquinaVisuals.js)
- [DryingSystem.js](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/src/systems/DryingSystem.js)
- [IncenseSystem.js](https://github.com/ondrex-ember/scriptorium/blob/main/scriptorium/src/systems/IncenseSystem.js)

Obrazy jsou vizuální předlohy, nejsou nalepené na pozadí místnosti. Nové původní pixelartové materiály a prop sprites (nádoby, byliny, koše, kadidelnice) vznikly pro tento art pass. Sloupy, žebrové klenby, skutečný krb, gotické ostění, okenice, portál, lavice, pece, trojnožka, kotlík a nábytek jsou 3D geometrie. Dvě samostatné místnosti s bočními loděmi 5 × 5 dlaždic (15 × 15 m), propojení 1 dlaždicí. Statická geometrie je seskupená podle materiálů; animované ohně a kouř zůstávají samostatné.

## Půdorys a funkce
```
#############
#DWHES#O.K.U#
#.....#.....#
#X....+.....#
#B...I#C...P#
#G....#...R.#
###V#########
#############
```
D sušárna, W okno, H krb, E nápoje, S zásoby, B lavice, I kadidlo, G gossip.
O černá kuchyně, K kotlík, U udírna, C sýry, P příprava, R panská kuchyně.
V schody do háje; + průchod do kuchyně; X moravský poklop do podzemí. F na poklopu (nebo před ním) a klik přímo na 3D model sestupují do původního sklepa. F na původním startu sklepa umožní návrat do Foculu. Přechod zachovává inventář, družinu, nepřátele a stav výpravy. F z přilehlé volné dlaždice čelem ke stanici.

| Herní funkce Scriptoria | Stav v tomto prototypu |
|---|---|
| Krb +4 typy paliva, max. 24 h | Lokální funkční (1/4/8/2 h dle paliva), vyhasíná, doplňování, oheň i zvuk reagují |
| Popelník | Lokální +4 popel, +4 saze, interval 24 h |
| Okenice / svíčka | Lokálně funkční vizuál, okno také mění venkovní ambience |
| Čaj a žaludovka | Dva ukázkové recepty, voda, suroviny, 43 s lokálního času, odebrání |
| Sušárna | Vizuální stanice, popis; dávky původního systému zatím nejsou připojené |
| Kadidlo | Lokální zásoba, zapálení, kouř (10 minut – lokální návrhová hodnota) |
| Vigor, zdraví, klima, počasí, kalendář | Nepřepisuji RPG statistiky, pouze prostředí pevného večera 1465 |
| Zvěsti z Chroniconu | Fyzické místo a popis, bez vymyšlených zpráv |
| Kotlík, černá kuchyně, udírna, panská kuchyně | Stanice + po jednom lokálním receptu (kaše, maso ze soplouchu, uzené, mandlová pasta) |
| Sýrárna a spíž | Vizuální místo; zrání a kompletní produkce mimo rozsah |

V originále se udírna a sýrárna staví samostatně, ostatní úrovně kuchyně mají podmínky výstavby a technologie. Pro vizuální návštěvu jsou zde všechny stanice už postavené; nejde o import skutečného uloženého stavu. Zásoby, čekání (1 min / 1 h) a čas za krok fungují jen v této instanci GameState. Po restartu jsou resetované. Neprobíhá síťová synchronizace ani převod loot/XP/Vigor či skutečné inventáře. Žádné zápisy do veřejných repozitářů. Pozdější integraci musí schválit autor.

## Audio
Zachován audit v0.7, 36 WAV vzorků, bez bonusových cinknutí, původní Web Audio sběrnice. Krb a kotlík mají nezávislou prostorovou smyčku ze stávajícího fyzického praskání; žádná osobní louč v bezpečných místnostech. Okno reguluje ambient venku, hudební scéna monastery připravena, zůstává prázdná. Nový zvukový balík ani hudba nebyly přidány.

## Testy a spuštění
`npm install` / `npm run lint` / `node --import tsx --test src/game/*.test.ts` / `npm run build` pro zdrojový projekt.
Hotový build spusť START_SUBTERRANEUM.bat nebo Python serverem (SPUSTENI.txt).
Původní online Google Fonts odkaz zůstává volitelný; při nedostupnosti sítě se používají systémová písma. Grafika a audio jsou vložené přímo do buildu.

Kompletní zdrojový ZIP obsahuje všechny runtime assety, zdrojový kód, připravený build, dokumentaci a nové původní atlasy Foculu. Starší velké pracovní atlasy a nesestříhané zvukové nahrávky z verzí v0.6/v0.7 se v tomto ZIPu neduplikují; hotové použité PNG/WAV jsou součástí src/assets a build obsahuje jejich vložené verze.
