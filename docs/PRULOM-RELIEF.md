# Průlom – výškový reliéf

Dvě pevné jeskyně za Průlomem. Generátor, jeho verze a původní plán zůstávají beze změny; měřítko mapy 3 m/pole.

## První síň – propast u světlíku
- Otvor asi 5,5 m v průměru, střed (30, 63 m). Hloubka 9,6 m, kamenná římsa asi 2,7 m pod podlahou, dole se jáma zvonovitě rozšiřuje.
- U jižního okraje je starý konopný provaz na železném hrotu. Dolů i nahoru [F] / kontextové tlačítko; na dně se chodí po čtyřech polích, jiná cesta ven není.

## Druhá síň – jezírko, převis, tábor
- Jezírko se středem (30, 24 m), dno 3,8 m pod podlahou, hladina 0,69 m pod podlahou. Plave se v něm a potápí stejnými pravidly jako v rybnících (mezerník / Skok).
- U dna tři odtokové otvory v kamenném věnci. Jsou jen naznačené, vplout do nich nelze.
- Ze skály pod převisem vytéká pramen a padá do jezírka; má vlastní zvuk (syntetizovaný, `audio-reference/make_cave_water.py`).
- Skalní převis do výšky 3,63 m. Z východní strany vedou vytesané stupy; ze západní hrany se skáče do vody (zhasne louč).
- Pod převisem tábor s ohněm, kotlíkem, truhlou a prutem. Oheň je běžný táborový oheň: dohořívá a přikládá se do něj.

## Pravidla
- Data a geometrie: `caveRelief.ts`, `caveReliefMesh.ts`, `caveReliefDecor.ts`, `caveSpring.ts`. Pochozí dno a vršek: `caveLevels.ts`. Kamera na laně, stupech a při skoku: `reliefView.ts`.
- Uložená hra: nové nepovinné pole `relief` ('pit' | 'top'), `stateVersion` zůstává 6. Stará pozice v propasti nebo ve skále se přesune na nejbližší volnou podlahu; kdo stál na místě jezírka, v něm po nahrání plave.
- Nepřátelé a kočka na římsy ani do vody nechodí; na dně jámy a na převisu družinu nic nenapadne.

## Kontrola
Testy: `npx tsx --test src/game/world/caveRelief.test.ts`.
Ve hře: projít Průlomem, nebo `?caveDev=1` a `window.__subterraDev.stage(10,22,0)` (lano), `stage(13,8,3)` (stupy), `stage(10,9,0)` (jezírko).
