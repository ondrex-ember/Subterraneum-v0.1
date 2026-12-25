# Subterraneum · Foculus v0.8.2 — samostatná lokální verze

## V0.8.2 — skutečné průhledy
- Jižní stěna Foculu na (5,5), souřadnice mapy od nuly: jednokřídlové okno do klášterní zahrady. Postav se na toto volné políčko čelem k jihu, F či klik na okno; křídlo se nezávisle otevírá a zavírá. Čárka na automapě označuje okno, nikoli novou překážku ani východ.
- Severní bifora má skutečné gotické otvory ve zdi, hloubku ostění, prosklené olověné tabulky, pohled do háje a původní samostatně pohyblivé okenice. Modré plochy jsou pryč.
- Pohledy používají stávající atlas, lokální modely cest, zídek, záhonů, stromů a vzdálené arkády. Stejná kamera a perspektiva; okluze skutečnou zdí, pohyb kamery se projeví posunem blízkých a vzdálených objektů.
- Nad žebříkem do Foculu je kamenné ústí šachty, dubové prvky a teplé světlo; starý výlez do háje používá chladnější rámovaný průhled s oblohou a vegetací. Žádné změny cílů, přechodů, nepřátel, zásob ani kolizí.
- `src/game/portalViews.ts` je znovupoužitelná prezentační vrstva ve stejné Three.js scéně. Nevytváří druhý renderer ani nesimuluje nepřístupnou zahradu. Základ pro pozdější přechod na skutečné portály mezi levely (zdroj/cíl + transformace kamery + ořez viditelného otvoru). Při plánování dalších lokací lze zachovat relativní orientaci dveří, oken, venkovních modelů a výškových přechodů. Počasí, čas dne a živý stav okolních lokací nejsou v této verzi napojené.
- Obě okna používají stávající ambience a fyzický zvuk otevření. Žádná hudba ani nová zvuková odměna.
- Ověření: 43/43 jednotkových testů, TypeScript a produkční build. Browser test ověřil kliknutí i F, otevření a zavření obou oken, původní sestup a návrat, bez chyb WebGL a lokálních HTTP požadavků. Screenshoty z desktopového testu jsou v qa/views.
 
## Výchozí stav a zdroje
Navazuje na kompletní Nocturna v0.7 Audio, nikoli nový engine mimo projekt. Nová vrstva používá původní Three.js renderer, grid po 3 m, kameru, stejný GameState, kolize, interakce, automapu, družinu, soubojový systém, audio mixer a původní mapy. Původní nástup do podzemí zůstává. Přechod z háje na (6,4) do kláštera zůstává. V0.8.1 přidala moravský poklop na západním políčku Foculu (1,3), který vede na původní start sklepa (3,8), a zpáteční žebřík za hráčem na stejném políčku. Ostatní staré mapy a původní únikový poklop do háje (1,1) zůstávají. ID horního patra -1, povrch 0, sklep I=1, krypta II=2.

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
