# Subterraneum — Musca cavernalis v1.1

Základ: veřejný repozitář ondrex-ember/Subterraneum-v0.1, commit
`7b93547f398a6065dd6ef5900b934fb8bb6ac99c`. Balík je určen k rozbalení do
kořene tohoto repozitáře; nejprve zkontrolujte `git status` a vlastní změny.
Do vzdáleného repozitáře nebyl proveden commit ani push.
Je-li již nasazen balík Musca v1.0, stačí malý aktualizační ZIP v1.0 → v1.1.
Pokud mezitím vznikly vlastní změny ve stejných souborech, před přepsáním je slučte.

## Rychlý test

1. Spusťte `npm run dev` (výchozí port 3000).
2. Otevřete `http://localhost:3000/?muscaDev=1`. Režim je pouze ve vývojovém
   serveru, samostatná výprava bez ukládání běžného saveu; automaticky používá
   3D Real-Time. Písař stojí v kryptě na (3,1) čelem k východu; živá moucha
   je na (6,1), přesně tři pole od něj. Nechoďte k ní těsně před sesláním.
3. Stiskněte **Y** (nebo zelenou formuli **Musca** na liště). Očekávejte
   změnu pohledu, -12 Klidu a samostatný HUD.
4. **WASD** / joystick letí po průchodných polích, myš / dotyk rozhlíží,
   **Space** zvyšuje výšku, **X** snižuje výšku; tlačítka v HUD fungují i na
   dotyku. **Y** / Návrat vrátí vědomí okamžitě; nejpozději za 30 s
   nebo při nebezpečí těsně u lidského těla.
5. Pro test boje stránku obnovte. Obejděte zatopené pole jižní chodbou
   (z (3,1) přes (3,3) na východ k (6,3), poté na sever); přiblížení k mouše
   ji upozorní a spustí její běžnou bojovou AI. Havel používá stávající
   útok/parry/úskok. Během pronásledování nesmí Musca fungovat.
6. Znovu obnovte scénář, otočte se od mouchy, ustupte mimo tři pole nebo
   postavte mezi sebe a mouchu zeď. Formule musí být zamítnuta bez ztráty Klidu.

## Výskyt v normální hře

- 2. patro, Zatopená krypta a Husitská skrýš: (6,1) u vody a (1,5) u folia.
  Souřadnice jsou indexy od nuly, identifikátory mají stabilní suffix musca_test.
  Jsou skutečně v `src/maps/static-floors.json` a editor je vidí.
  Uložené standardní krypty bez těchto ID získají jedince na volném suchém
  poli; zabitý jedinec se při načtení neobnoví.
- Průlom: jeden jedinec v první vstupní síni, nejbližší bezpečné pole k (9,23).
- Dále vzácně v generovaných mokrých komorách (cisterna či kostnice,
  vlastním deterministickým populačním proudem; staré ID nepřátel beze změny).
  Generátor v1 se nemění.
- Bestiář a editor sdílejí druh `giant_fly`. Knižní bestiář zobrazuje
  Meshy předlohu a skutečný stav klece.
- **1. patro, fyzický Bestiář:** od knihy Liber bestiarum pokračuj pravou
  mříží na jih. Nové křídlo měří čtyři přidané řady mapy (14 × 25 místo
  14 × 21), chodba vede přes původní Oldovu klec. Olda má v novém křídle
  levou klec (6,22) a moucha pravou (10,22), každou o 2 × 2 polích,
  samostatně uzamčenou klíčem Bestiáře, s lampou.
- Pro boj klec otevři, pro Muscu zůstaň stát na (8,22) čelem k východu,
  otevři pravou mříž a stiskni Y, dokud moucha není upozorněná.
  Klec drží mouchu uvnitř; v zavřené kleci se do ní převtělit nelze.
  Výcvikový jedinec nedává XP ani kořist.
- Při načtení standardního staršího sklepení se připojí křídlo bez posunu
  hráče či starých místností. Olda se přesouvá jen pokud ještě žije v původní
  zavřené kleci a není v aktivním boji; uvolněný nebo poražený zůstane
  na svém místě. Přestavěné vlastní mapy se automaticky nemění.
- Journal → Formule obsahuje Muscu (Y, −12 Klidu); sesílá se v 3D pohledu
  v reálném čase, nikoli přímo ze stránky deníku, kvůli kontrole výhledu.

## Charakteristiky

| Vlastnost | Hodnota |
|---|---|
| Druh | Musca cavernalis, beast |
| Život / AC / bonus útoku | 10 / 14 / +3 |
| Síla / Obratnost / Odolnost | 5 / 19 / 7 |
| Rychlý útok | bodnutí sosákem 2–4 |
| Těžký útok | střemhlavý nálet 3–5 |
| Rychlost | 2,05 pole/s |
| Detekce v RT | přímý zrak max. 1,8 pole při světle; rušivý běh 3,2 |
| Dosah / výpad | 0,85 / 1,28 pole |
| Odměna | 8 XP, bez peněz či masa |
| Slabina | oheň |

Směr pohledu testuje skutečnou spojitou pozici mouchy, kužel ±36°,
vzdálenost <= 3 pole, viditelnost přes mřížku a tenké zdi a stav
idle/unaware bez vyšetřování zvuku. Nesmí probíhat boj, hráč musí být živý,
v RT 3D na pevné zemi, nesmí být v jiné podobě ani uprostřed výpadu.
Běžný tahový boj Muscu nenabízí jako použitelnou formuli.

## Grafika a zvuk

- Meshy model z původní `Subterraneum_Musca_Cavernalis_v1.0.blend`, nezměněná
  textura; GLB je v metrovém měřítku, +Z vpřed. Přidány opatrné lokální
  křídelní morph targets WingLift a WingDown. Nejde o plnohodnotný skelet
  jednotlivých nohou/křídel; `tools/export-musca.py` reprodukuje konverzi.
- V letu vznášení, rychlé kmity křídel, nálet, pád při smrti.
  Pixelový nouzový sprite a originální náhled předlohy zachovají hru při
  nenačteném GLB. Čtyři vlastní syntetické zvukové efekty bzučení / náletu /
  umlknutí jsou registrovány do prostorového creature audio systému.
- V převtělení: širší FOV (87° vertikálně místo 64°), oslabené barvy,
  jemná ztráta ostrosti, hexagonální švy, měkké periferie; HUD ukazuje život,
  čas, výšku, směr a upozornění na pohyb viditelného nepřítele. Není to
  fyzikálně přesný model oka ani skutečných 360°. Hra nezpomaluje objektivní
  čas; rychlejší let a detekce pohybu poskytují pocit hmyzího vnímání.
- Let V1 je ve stejném průchodném patře s výškou 0,20–1,65 m nad povrchem;
  bezpečné kolize mřížky, bez přechodu mezi patry, průletu do reliefových
  úrovní, trhlin a přistávání na stěnách či stropě. Je možné jen pozorovat,
  nikoli v mouše používat předměty či zbraň. Na konci se moucha ponechá na
  poslední volné průchodné dlaždici, jinak na předchozí pozici.
- Tělo družiny zůstává na místě; save neukládá aktivní převtělení.
  Obnovení hry vrátí hráče do těla, již zaplacený Klid zůstává zaplacený.

## Kontrola

`npm run lint`, `npm run build` a cílené TypeScript testy.
Sadu testů lze zopakovat příkazem:

```sh
node --import tsx --test src/game/musca.test.ts src/game/mapBlueprints.test.ts src/game/bestiary.test.ts src/game/bestiaryModels.test.ts src/game/authoredEnemies.test.ts src/game/realtimeCombat.test.ts src/game/realtimeSave.test.ts src/game/enemyRoaming.test.ts src/game/world/worldV2.test.ts src/game/world/worldIntegration.test.ts
```

Aktuální základ 7b93547 už obsahuje opravu testu galerie; tento balík
`water.test.ts` nemění. Interaktivní WebGL smoke test zde nebylo možné provést,
protože lokální binárka Chromium není instalována. Model GLB má platné
hlavičky, vloženou texturu a oba morph targets; produkční bundler jej zahrnuje.

## Cella · přátelská moucha (v1.2)

Vstup z Foculu do Celly postaví Písaře na (34,2) čelem k západu.
Přátelská moucha `cella_friendly_fly` se vznáší na (32,2) ve vzdálenosti
dvou polí přímo před ním. Používá stávající model Muscy a bezpečný,
samostatný režim chování: neútočí, nepronásleduje, neblokuje pohyb,
nelze ji zaměřit zbraní a neposkytuje XP ani kořist.

V režimu 3D Real-Time stiskni Y nebo tlačítko Musca; platí obvyklé podmínky
(čelem k mouše, viditelná do tří polí, mimo boj, dostatek Klidu).
Po návratu z převtělení se cvičná moucha objeví znovu u své původní pozice.
Ostatní mouchy v kryptě, Bestiáři a Průlomu si zachovávají původní chování.
Běžné starší výpravy s existující Cellou dostanou jedince jednou při načtení.


### v1.2.1 – pravidlo před předáním opravy

`isCellaFly` rozlišuje cvičnou mouchu od skutečných nepřátel. Při dalších
úpravách nesmí pouhá přítomnost mouchy v `state.enemies` blokovat civilní
činnosti (sezení, sbírání, pohyb kočky) ani vyvolat indikaci nebezpečí. Testy
porovnávají chování bez mouchy, s ní a s nepřátelským jedincem stejného druhu.

Před odevzdáním každého balíku v aktuální větvi spusť `npm run check` (typová
kontrola, **úplná** sada `npm test` ze všech obou adresářů, produkční build).
Stejný příkaz `npm test` používá GitHub Actions. Cílené testy slouží k rychlé
iteraci, nenahrazují však kompletní zelený výsledek po poslední změně.


## Musca v1.3 · let a přichycení
- Space/X drž pro stoupání/klesání; na dotykovém HUD použij šipky. G (nebo
  tlačítko Přichytit) zachytí blízkou plochu do 0,82 m ve směru pohledu,
  případně nejbližší plochu do 0,52 m. Další G uvolní. WASD nebo joystick se
  při přichycení pohybují po tečné rovině; kamera plynule míří ve směru
  normály povrchu jako lokálního „nahoru“. Na stropě je vzhůru nohama.
- V Celle a ostatních statických vnitřních scénách je kontakt dotaz skutečné
  vykreslené geometrie, s odstupem 13 cm a krátkými kolizními kroky. Dynamicky
  streamovaný Průlom pro tuto verzi ponechává bezpečný původní výškový obal
  bez přichycení. Zatím je ověřena Cella, nikoli všechny interiéry.
- Vnitřní smyčka `musca-sense-loop.wav` je originální generovaný nehudební
  zvukový podklad, 13,3 s s překrytím spoje; hlasitost, výška a filtr se
  mění s pohybem. Vlastní bzukot se při převtělení nespouští. Smyčka respektuje
  ambientní fader, mute, pause, návrat do těla i reset hry.
- Čas formule, cena a podmínky výběru cíle se nemění. Žádné ukládání
  dočasné pozice na stropě ani přesun těla.

## QA v1.0
Statické světové AABB indexované přes XZ mřížku slouží pouze jako rychlý
předvýběr; všechny původní paprsky a přesný průsečík se zachovávají.
`npm run test:fast` prověřuje prioritní související logiku a `npm run test:geometry`
prostorové kontroly, zatímco `npm run check` stále zahrnuje kompletní sadu.

## Musca v1.3.1 · plynulý pohyb
- Velká architektonická tělesa byla sloučená podle materiálu: každý krátký
  pohybový paprsek tak opakovaně procházel mnoho vzdálených trojúhelníků.
  `MuscaRayIndex` rozděluje jen velká statická tělesa na prostorové bloky po
  3 m, každý s původními přesnými trojúhelníky. Nedotýká se renderovacího
  stromu, vrcholů, materiálů, UV, počtu pohybových paprsků ani vzdálenosti
  kontaktu. Všechny průsečíky stále počítá Three.js. Dlouhé trojúhelníky
  mají celé prostorové hranice, při stejné vzdálenosti zůstává původní pořadí
  objektů a trojúhelníků. Neslučitelné či dynamické typy zůstávají na staré cestě.
- Index vzniká jednou při seslání Muscy (případně změně geometrie) a zahazuje
  se při novém načtení scény. Pohyb, otáčení, přichycení, stoupání, klesání
  i zvuk mají stejné parametry jako v1.3; nepřidáváme záměrný krokovaný efekt.
  První seslání v novém interiéru může krátce počkat na sestavení indexu.
- Nový regresní test ověřuje přesné průsečíky včetně dlouhých stěn,
  dělených indexovaných i neindexovaných těles, normál, translace, UV
  a stejných vzdáleností. Existující test skutečné klenby Celly nyní používá
  nový index a porovnává jej s původním.
- Dynamický Průlom pro tuto verzi stále používá bezpečný původní obal bez SNAP.

## Musca v1.3.2 · Sonus alarum
- Původní krátké `flyBuzz` cue (krok, upozornění a ústup) se již nepřehrávají.
  Za každou živou blízkou mouchu hraje jedna souvislá originální smyčka
  `fly-wing-loop.wav` (32,95 s, mono PCM16/32 kHz, s překrytým spojem).
- Dosah 10,5 m, plynulý pokles hlasitosti i vysokých kmitočtů, útlum přes
  stěny a zavřené dveře. Stereo poloha sleduje skutečný směr pohledu,
  ne pouze čtverec hráče; záznamy se po 100 ms pouze jemně upravují,
  nikdy znovu nespouštějí. Rozdílná fáze a drobné změny výšky/hlasitosti
  pro každý hmyz, nejvýše čtyři nejbližší zdroje.
- Návrat, smrt, změna scény, pauza, mute a vlastnost Creatures respektují
  životní cyklus audio enginu. Po převtělení se vnější bzukot vypne;
  původní odlišné vnitřní vnímání Muscy zůstává beze změny. Útok a
  umírání mají vlastní krátké efekty. Pohyb a kolize v1.3.1 se nemění.

## Musca v1.3.3 · Oculi compositi
- Jedna souvislá scéna složená z drobných hexagonálních vzorků. GPU průměruje
  pět vzorků z každého ommatidia a zachová jemně čitelnější střed, bez
  obrysů velkých panelů, duplicitních pohledů nebo rozmazaného HUD. Hustota
  je 28–58 buněk přes krátkou stranu podle velikosti framebufferu.
- Dlouhovlnná červená nepřispívá k jasu, hnědé materiály jsou chladnější,
  jasné oranžové plameny žlutozelené až bělavé, vegetace je výrazně zelená
  a silné krátkovlnné modré světlo má fialový nádech. Jde o herní falešné
  barvy z RGB (textury neobsahují měřenou UV odrazivost), nikoli fyzikální
  simulaci spektra či přesnou biologickou rekonstrukci zvířecího vidění.
- Široké přední zorné pole 94° vertikálně, adaptivně až 118° na úzkém
  displeji, bez druhé kamery a bez předstírání skutečného 360° pohledu.
  Jeden GPU kopírovací krok a malý full-screen shader po normálním renderu
  pouze při převtělení. Aktualizace každý snímek, žádný limit FPS ani umělé zpomalení,
  časový filtr ani přerušování pohybu; lidské a kočičí vidění beze změny.
- Pohyb, SNAP, let, čas formule, audio i souboj jsou beze změny.

Jas (31. 12. 2026): po zesvětlení kláštera zůstávala v muším zraku klenba a kouty skoro černé, protože falešné
barvy vypouštějí červenou. Stíny se proto zvedají (`pow(…, 0.68)` v `muscaVision.ts`); barvy a fasety jsou beze změny.
