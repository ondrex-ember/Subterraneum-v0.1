# Hraní offline

**Golden.** Data: `dist/offline-files.json` (vzniká při buildu). Hlídač: `offline.test.ts`, `pwa.test.ts`.

## Jak to funguje
- Na úvodní obrazovce tlačítko **Stáhnout pro hraní offline**. Samo se nic nestahuje.
- Stahuje se celá hra jako jedna verze (modely, zvuky, písma). `index.html` se ukládá poslední: když chybí, kopie není hotová.
- Online jde stránka hry vždy ze serveru. Bez sítě ji dodá `public/sw.js` z uložené kopie.
- Po novém nasazení se stará kopie ihned vyřadí a stáhne nová (nezměněné soubory se nestahují znovu). Se spořičem dat jen na tlačítko.
- Starý engine tak nikdy neotevře novější uloženou hru.

## Pravidla pro nové věci
- Soubor se do kopie dostane, když na něj hra odkazuje jménem (import nebo `new URL(...)`). Jméno skládané za běhu se nezapíše.
- Nic z cizího webu: písma a assety patří do projektu. Výjimka je počasí (Open-Meteo), má náhradu.
- Veřejná edice na jiné cestě má vlastní kopii.

## Omezení
- Když se stažení nové verze přeruší, offline kopie není, dokud se nedokončí.
- Prohlížeč smí uložená data smazat, když dojde místo.
