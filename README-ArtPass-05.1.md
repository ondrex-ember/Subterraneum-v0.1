# Scriptorium · Subterraneum – Art Pass 05.1

Opravná distribuce v0.5.1. Zachovává herní pravidla, mapy, postup a grafiku Art Passu 05. Změny jsou v sestavení hry, načítání grafiky, informaci o stavu grafiky a spouštěči.

* Všechny autorské herní textury a sprity jsou součástí bundlu, nikoli samostatných HTTP požadavků.
* Vite používá relativní cesty. Načítání textur čeká na platné rozměry obrázku; při chybě zobrazí hlášení a nabídne opakování či vědomé pokračování s náhradní grafikou.
* Spouštěč využívá Python 3, localhost a neposílá cacheovatelné odpovědi. Pro běh buildu není nutné npm.
* Zdrojové soubory a art-reference jsou v kompletní vývojové distribuci. Menší BUILD obsahuje celou spustitelnou hru a spouštěč, nikoli zdrojový projekt.

## Ověření
Původní v0.5 ve zkušebním prostředí načetla grafiku bez chyby; přesnou příčinu náhradní grafiky na uživatelově zařízení se nepodařilo reprodukovat. Nová distribuce odstraňuje závislost na samostatných obrazových souborech.
Ověřeno: npm run lint, npm run build, 24/24 automatických herních testů. Kontrola přes localhost/Python a Chromium: titulní obrazovka, sklepení, souboj, les, vlk, krypta, mlha, strážce, vítězství, zhasnutí a opětovné zapálení pochodně, mobilní panely. Grafika: stav ready, žádné neúspěšné lokální požadavky ani chyby WebGL či JS. Windows dávkový spouštěč nebyl ověřen na fyzickém Windows PC.

Spuštění viz SPUSTENI.txt.
