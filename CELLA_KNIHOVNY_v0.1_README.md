# Cella · psací stůl a knihovny v0.1

Základ: `ondrex-ember/Subterraneum-v0.1`, main, commit `f0addcf72999746c1204e4d3d2c6301a1eca2e36` (stove in cell).

## Nové rozložení
- Stávající psací stůl, šikmá deska, deník, kniha zakázek, kalamář, brky, svíčka i stolička jsou přesunuty jako jeden celek na patro −1, Cella, pole (30,1), pohled 3 = západ. Původní tvar/měřítko zůstávají. Posun o 25 cm podél stěny směrem k jihu ponechává stoličku mimo severní knihovnu. Svíčka a její zdroj světla se přesouvají spolu se stolem.
- Původní dubová knihovna na (30,1), pohled 0 = sever, zůstává beze změny modelu.
- Dvě další knihovny stejného konstrukčního typu jsou na (31,1) a (32,1), pohled 0 = sever. Mají odlišnou skladbu knih, ležících kodexů a pergamenových svitků. Každá je samostatně prohlédnutelná.
- Roh (30,1) má dvě směrově odlišné interakce: západ = stůl, sever = knihovna. Původní funkce stolu včetně Deníku a výpravy/návratu jsou zachovány. Staré savy se přizpůsobí bez přesouvání hráče nebo mazání křídy.
- Beze změny: kamna, ošatka, postel, umyvadlo, skříně, ostatní vybavení, zdi, dveře, půdorys a zdroje světla mimo přemístěnou svíčku.

## Instalace
Rozbal pouze složku `src/` do kořene uvedeného repozitáře. Nahrazují se jen `engine.ts`, `types.ts`, `monasteryData.ts`, `monasteryGeometry.ts` a `cella.test.ts`; přibude `cellaFurniture.test.ts`. Stávající grafické assety se nemění. Pokud máš lokální úpravy těchto souborů oproti uvedenému základu, přenes změny po porovnání namísto jejich přepsání.

## Ověření
Pro lokální kontrolu v repozitáři:
```bash
npx tsx --test src/game/cella.test.ts src/game/cellaFurniture.test.ts src/game/monastery.test.ts src/game/monasterySolids.test.ts src/game/savedGames.test.ts
npm run build
```

Ověřeno proti aktuálním zdrojům a skutečnému Three.js r188 v izolovaném testovacím stromu (Node 24 s kompatibilním TS loaderem): 29/29 testů prošlo, včetně původních reálných uložených her a jejich opětovného načtení po odehrání. Kompletní Vite build ani skutečný obraz v hráčově prohlížeči nebyly spuštěny. Žádné změny v repozitáři, žádný commit ani push.
