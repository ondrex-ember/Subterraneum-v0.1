# Lumen Atmosphaera v7.16

Základ: veřejné `main`, commit `65f722a24592c22c2214b60dbc87938e10235c0d` (klaster grow core). Číslo v7.16 je označení balíčku; nemění formát savegame ani verzi generátoru.

## Audit a změny

- Titulní obrazovka dosud jako jediná načítala Open-Meteo pro Olomouc (49,5938 N, 17,2509 E). Měla vlastní interval obnovy 15 minut, cache 30 minut a offline náhradní počasí. Po přechodu do hry se její interval zastavil. Čas byl odvozen od časové zóny zařízení.
- Nyní sdílí titulka a jeskyně týž stav atmosféry po celou dobu běhu aplikace, včetně existujícího Scriptorium URL override. Hodiny se obnovují každou minutu v Europe/Prague včetně letního času. Počasí se dotazuje po 15 minutách s původní 30minutovou cache; při výpadku zůstává původní deterministický fallback. Titulní náhledové presety zůstávají jen náhledy.
- Průduch v první síni: síla skutečného světla, odrazu u ústí, jasu nebe, prachu a objemového paprsku sleduje přibližnou výšku slunce (roční doba, čas, zeměpisná šířka/délka), fázi měsíce a průchodnost oblohy za šesti druhů počasí. Přechody jsou vyhlazené. Za bouřky v noci může být průduch téměř neviditelný.
- Druhá síň: stejný portál, mříž, dveře a pozice paprsku. Místo bílé plochy je uvnitř okénka tmavý výklenek a drobný 3D olejový kahan s miskou, knotem a zlatým plamenem. Teplý žlutý paprsek je méně přesvícený, slabě kolísá; lampa se nikdy nevypíná podle počasí ani podle hráčovy louče.
- Oba vzdálené průsvity nově sdílejí jediný spotlight a jedno krátkodosahové odrazové světlo. Tyto sloty a cave pool pěti okolních světel, louče a strážce nezmění počet shaderových světel při pohybu, zhasnutí nebo streamingu. Pokud světlo není potřebné, jeho intenzita je nulová.
- Šest shadow-map průchodů hráčovy louče v jeskyni se nevykonává: jeskynní geometrie již používá vlastní kontaktní stínování a neodebírá tyto mapy. Mimo jeskyni zůstává dosavadní nastavení. Méně segmentů paprsku, deterministická semena a omezená frekvence prachu; když prosvětlení prakticky zmizí, nekreslí se.
- Je-li dostupné paralelní kompilování shaderů WebGL a idle callback, předkompilují se pouze malé skupiny obou průsvitů v nevyužitém čase. Bez podpory prohlížeče funguje běžný render.

Nedotčeno: souboje, pravidla, ukládání, mapy, kolize, generování, dekorace jiných úrovní, lesní počasí krokového systému, Scriptorium link a geometrie portálu i otvoru.

## Instalace
Rozbal ZIP přímo do kořene repozitáře; alternativně:

```sh
git apply --check Subterra_Lumen_Atmosphaera_v7.16.patch
git apply Subterra_Lumen_Atmosphaera_v7.16.patch
npm run lint
npm run build
```

## Ověření
- TypeScript lint, produkční build, všech 410 automatických testů.
- WebGL (headless Chromium/SwiftShader), identický seed, shodné kamery, louč zhasnutá: při bližším pohledu na dveře první měřený snímek před úpravou 555,9 ms, po úpravě 2,7 ms; počet žijících programů WebGL v té scéně 36 vs. 21. První vstup do síně (~842 vs. 829 ms) a současná stavba dalších chunků nadále mohou krátce blokovat vykreslování. Měření je jedno kontrolní pozorování v softwarovém prohlížeči, ne garantované FPS na zařízení. Snímky ověřeny v reálném rendereru; jasno/deštivo/noc, stálý zlatožlutý kahan při bouřce.
