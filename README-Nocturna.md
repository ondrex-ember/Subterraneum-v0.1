# Scriptorium · Subterraneum – Nocturna v0.6

Samostatná výtvarná varianta prototypu v0.5.1. Neinstaluje se přes funkční v0.5.1.
Vychází z pozdně středověkého dungeon-crawleru a obecného retro pixelartového jazyka: čitelné kamenné kvádry, studené břidlicové stíny, jantarové ostrůvky ohně, klenby a pavučiny. Zdrojové referenční obrázky uživatele nejsou použity přímo jako herní assety; nové materiály a sprity jsou autorské.

## Co je nové
- 12 nových textur sklepení a krypty, sjednocení kamenných povrchů i ve venkovním okruhu.
- Skutečný nízkorozlišovací 3D framebuffer, diskrétní světelné stupně, menší vliv fotograficky působící normal mapy; teplejší louč a studené stíny, místní světlo nástěnných loučí.
- Skládané kamenné klenební pasy, sloupky a ostění mříží; geometrie je pouze dekorativní.
- Nový pašerák Vít, vlk a strážce, každý ve dvojici animovaných spritů. Nová louč, tři opakující se snímky plamene, nový venkovní vegetační atlas a titulní ilustrace.
- Starší portréty družiny, výzbroj, část rekvizit, inventární ikony a obloha zůstávají z v0.5.1. Ne všechny dílčí assety byly překresleny.
- Beze změny: pravidla, mapy, vstupy, inventář, události, ovládání, progrese, platforma a rozhraní Scriptorium. Propojení s Chroniconem zatím není doplněno.

## Spuštění
Spusť START_SUBTERRANEUM.bat nebo příkaz python START_SUBTERRANEUM.py z kořenové složky.
Výchozí adresa http://127.0.0.1:8060/; na titulní stránce Nocturna · v0.6. 
Veškeré herní obrázky jsou v produkčním JS a CSS přímo zabudovány. ZIP BUILD je plně hratelný, KOMPLET obsahuje i zdrojové soubory a art-reference. Windows spouštěč je z předchozí distribuce; samotný test na fyzickém Windows PC nebyl proveden.

## Vývoj
npm ci
npm run dev
npm run lint
npm run build
node --import tsx --test src/game/*.test.ts

Změny grafiky a reproducibilní dělení nových atlasů jsou v art-reference/artpass06.
Výsledky automatických herních a prohlížečových testů jsou v témže adresáři.
