# Silva Occidentalis v1.0

Implementace západního lesa a jeho přírodní jeskyně. Výchozí revize
`4f5467192b13f586a518a5b4e76e30f86636237d` (main, church - final test).

## Mapa a přístup

- P9 (51 × 50 polí; 153 × 150 m): rozvolněný les, přirozené mezery
  mezi stromy, potok ústící do Moravy, hluboká řeka a dřevěný most.
- P10 (19 × 18 polí): přírodní skalní komora a sestup do již existující
  podzemní chodby P8.
- Klášter P−2, pole (10, 3): interakce → P9 (34, 49), obousměrně.
- P7 Palus x 0, y 1–40 ↔ P9 x 50, y 9–48: otevřený společný břeh, přechod chůzí kdekoli po celé délce
  (pravidlo švů v [PODZEMI.md](PODZEMI.md)).
- P9 (42, 17) ↔ P10 (3, 3): interakce u ústí jeskyně.
- P10 (18, 16) ↔ P8 (0, 3): přechod chůzí; výška dosedá na starou chodbu.

Souřadnice jsou nulově indexované mapové buňky. P9/P10 se vytvářejí až
při dosažení lokality; nedotýkají se generátoru dynamického dungeonu.
Interakce, mapa, nápisy, terénní výška, mělká a hluboká voda, světlo
a klasifikace povrch/podzemí jsou napojeny na existující herní systémy.
Dřevěný most drží hráče nad hladinou. Les používá stávající atlas
materiálů SILVA, sdílenou instancovanou geometrii stromů a prostorové dávky.
Nové úkoly, NPC, zvířata a další předměty nejsou součástí tohoto balíku.

## Staré uložené hry a vlastní mapy

Oficiální P9/P10 se zakládají líně a nepřepisují cizí mapy stejného ID.
Migrace přidá chybějící přístup na skutečném severním břehu kláštera a
otevře okraj P7/P8 a někdejší porost na společném břehu P7/P9, není-li na nich vlastní zásah
(křídová značka zůstává).
Existující jiný portál, nápis, kořist nebo zařízení se nepřepisují.
Společná pole mají propojení pro křídu a stav mapy. Při instalaci
není nutné začínat novou výpravu; před prvním testem je doporučena záloha.

## Nasazení

Zazálohujte vlastní změny a uložení; použijte ZIP nebo patch, nikoli obojí.
V čisté větvi založené na uvedené revizi spusťte `npm ci` (Node.js 22),
`npm run check` a pro úplnou regresi `npm run check:full`.
V editoru / testovací výpravě navštivte všechny čtyři spoje v obou směrech.
Ověřte výkon a dotykové ovládání na cílovém telefonu. Bez commitu či pushe.
