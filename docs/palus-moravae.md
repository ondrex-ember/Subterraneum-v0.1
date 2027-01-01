# Palus Moravae – golden karta prototypu
**Data:** `src/maps/static-floors.json` (ID 7, 8), `src/game/palusData.ts`.
**Integrace:** `palus.ts`, `connectors.ts`, `ground.ts`, `palusView.ts`.
**Hlídače:** `palus.test.ts`, `connectors.test.ts`, `mapBlueprints.test.ts`, `edition.test.ts`.
**Náhled:** [palus-plan.svg](palus-plan.svg), vytvořený z herních dat příkazem `npx tsx qa/palus.mts`.

- P7: 40 × 42 polí (120 × 126 m), severně od kláštera. Vstup u brodu, na suchém břehu.
- Šachta je na vyvýšeném ostrůvku u staré cesty. Svislá vzdálenost cca 10,85 m.
- P8 je dlouhá, zalomená štola. Dno pod řekou je 7,2 m pod úrovní P4; u západní stěny P4
  se zvedá na shodnou výšku. Odtud původní chodby do P5.
- Hladina Moravy je převzatá z `ponds.ts`. Jedna souvislá hladina, posunuté UV v proudu, holé i podemleté břehy.
  Mělká voda je W, hluboká P (stávající plavání a potápění). Most má pod sebou skutečné řečiště.
- Mesh a chůze používají stejné metrické funkce. SILVA (původní paleta, pokřivené břízy, duby,
  pařezy, kmeny, kameny) sedí na novém terénu, nový rákos je dávkovaná geometrie.
- Standardní počasí, den/noc, automapa, zvuk prostoru, voda, uložení a editor. Žádné nově stahované assety.
- P7/P8 se v expedici instalují líně až při prvním použití; editor půdorys čte ze statického JSON.
  Externí přechody P−2 a P4 přidává runtime, ne vlastní druhá kopie těchto map.
- Žádní noví aktéři, XP, kořist ani quest automaticky. V budoucnu má být oblast ručně osazena pro questy.
- Veřejná edice, kde není otevřen povrch, zachovává bránu z P8 do P7.
- Šachta se prochází existující akcí F, ne průběžnou animací lezení. Výška štoly je řešena mírnou rampou.
- Další rozšíření na západ ponechá prostor pro les; v tomto prototypu jeho přechod ještě není otevřen.

Příklad QA: `?playtest=7,20,41,0` nebo `?playtest=8,3,3,2` podle syntaxe hry; viz App.tsx.
Během editace zachovat ID a souřadnice společných polí.
