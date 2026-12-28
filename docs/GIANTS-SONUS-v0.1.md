# SUBTERRA — GIGAS & SONUS v0.1

Základ: aktuální veřejná revize `b6563294a621268be61fd97897bb4b1ce1945dee` (CARSUS). Balíček nemění mapy ani osazení původních síní. ZIP obsahuje jen upravené/nové zdrojové soubory. Nejde o nový formát uložení.

## Kamenný obr
- Již schválený vlastní model, `src/assets/subterraneum/models/stone_giant.glb`: výška 6,60 m, přibližně 3,63× kopáč (1,82 m), Y nahoru, +Z vpřed, chodidla na podlaze. Bez žhnoucích očí. Vlastní textura a kostra. Původní Blender soubor je součástí dříve dodaného balíku Stone Giant.
- V souladu s BESTIARIUM-3D zachovává model v metrech a první klidový snímek se zavřenou tlamou. Zvláštností je vlastní animace kostry (Idle, Wake, Attack, Hit, Death) místo převodu na běžného humanoida; připravené Move a Retreat se zatím nepoužívají.
- Vyskytuje se v prvním bočním dómu generátoru v2 (chunk 0,-1), pokud má bezpečný prostor: 5×5 volných polí, výška stropu nejméně 7,8 m po obvodu modelu a žádný jiný spawn do tří polí. V dalších dómech pouze vzácně, deterministicky. Žádná změna seedu, existujících ID ani generátoru v1.
- V klidu nepřátelský není. Neútočí při vstupu, osvětlení ani hluku. Úmyslný zásah či pokus o útok zblízka, prak nebo cílená útočná akce jej probudí. V tahovém režimu je k dispozici výslovná volba **Zaútočit na kamenného obra**.
- Na první verzi je zakotvený v síni: nemůže projít úzkým koridorem, ale otáčí se a brání se v dosahu (RT3D). Hráč projde kolem, nikoli skrze jeho objem. Pomalý nápřah (1,48 s), probuzení přibližně 1,93 s, odstup z dosahu je možný. Neprchá ani nekrvácí. Provokace, HP a porážka se ukládají do standardních řídkých změn světa.
- Pracovní balanc: 80 HP, AC 15, útok +6, dva těžké údery 8–13/10–16 HP, 85 XP za porážku, bez kořisti. Používá stávající interní archetyp neživého nepřítele, nikoli vymítatelný přízrak. V Liber bestiarum má vlastní záznam, neumisťuje se do malé klece/bedny ani do statického editoru.

## Sonus
Originální nemuzikální zvuky vytvořené pro tento model, sestříhané do sedmi WAV vzorků 24 kHz. Probuzení, tíha kroku/přenos váhy, švih, skutečný dopad, zasažení kamene, praskání při smrti a pád. V reálném čase se nápřah ozývá při začátku animace, dopad až při vyhodnocení kontaktu; minutí a blokace nemají falešné zranění.
- `amb-subterra.wav`: nová 33,5 s stereo smyčka, upravený přechod konce na začátek, jemný průvan, dutý prostor a kapky vody. Přehraje se pouze na patře 3, místo dosavadní smyčky krypty.
- Veškeré zvuky procházejí stávajícím SONUS, jeho hlasitostí, prostorovostí, dozvukem a ztišením při boji. Pramen, jednotlivé kapky, oheň, hudba a ostatní patra zůstávají.
- Audio soubory jsou připravené pro stávající WAV banku, která je zahrne do buildu. Žádné externí streamování.

## Nasazení
1. Ověřit čistý pracovní strom a aktuální revizi.
2. Vybrat jedinou metodu: rozbalit ZIP do kořene repozitáře **nebo** `git apply --check Subterra_Giant_Sonus_v0.1.patch`, následně `git apply Subterra_Giant_Sonus_v0.1.patch`. Pokud se stejných souborů dotkly nové commity, použít ruční merge.
3. `npm run lint`, `npm run build`.
4. V development buildu `?caveDev=1`, konzole: `window.__subterraDev.stage(7,-5,0)` (seed 1465, 12 m od obra). Při běžné výpravě najdi severní boční dóm.
5. Obejít obra bez útoku; ověřit neutrální HUD. Úmyslně napadnout a ověřit probuzení, pomalý útok a zvuk při nápřahu. Odebrat se mimo dosah, vrátit se, uložit a znovu načíst. Vyzkoušet oba bojové režimy. Poslechnout hlasitost na sluchátkách i mobilu.

## Kontrola
- Kompletní regresní sada 620/620 po integraci modelu, chování, uložení, zvukové banky a kolize; následná malá úprava načasování nápřahového zvuku podrobena cílené sadě.
- TypeScript a produkční build prošly. Vite zachovává stávající upozornění na velikost balíčku.
- WebGL náhled z reálného enginu ověřil načtení GLB, devět chunků a neutrální stav. Při vzdálenosti 12 m je obr převážně silueta, při 6 m působí mohutně a horní část může přesahovat zorné pole. Osvětlení je skutečné, bez umělého svícení modelu. Poslech a vyvážení hlasitosti na skutečném zařízení zůstává ke kontrole.
