# Jádro mapy: Klášter sv. Carbuncula

**Uzamčeno 27. 12. 2026.** Tohle je společná mapa pro Subterraneum, Scriptorium a Chronicon. Kdo kreslí, píše nebo programuje, drží se jí.

![Plán](klaster-plan.svg)

### Podzemí

![Podzemí](podzemi-plan.svg)

| Soubor | K čemu je |
|---|---|
| `docs/klaster-plan.svg`, `docs/klaster-plan.png` | obrázek plánu |
| `docs/podzemi-plan.svg`, `docs/podzemi-plan.png` | sklepy, krypta a studniční chodby na tomtéž plánu |
| `docs/jadro-mapy.json` | totéž v datech: místa, rozměry, texty, dveře, podzemí |
| `src/game/precinctData.ts` | zdroj, ze kterého hra mapu staví |
| `src/game/precinctLock.test.ts` | hlídá, že se nic nepohnulo |

## Pravidla

1. **Místa se neposouvají, nezmenšují a nemizí.** Test spadne, když se to stane.
2. **Nová budova nahradí staveniště na stejném půdorysu.** Vnitřek se kreslí dovnitř půdorysu, zeď zabírá jedno pole.
3. **Nové místo** se přidá do `SITES` na volnou plochu (vyhrazené je pole „volné místo“), potom `npx tsx qa/mapa.mts`. Skript překreslí plán a odmítne zápis, pokud se pohnulo něco starého.
4. **Podzemí leží přesně pod povrchem.** Žebřík ve sklepě (1,1) vychází v křovinách (-1,-4), poklop Focula (1,3) vede na (3,8). Nové schody dolů musí tenhle posun dodržet. Studniční chodby (patro 4, hloubka krypty) mají posun x − 8, y + 11: kramle v zahradní studni (8,1) leží na (0,12), umyvadélko pod kašnou (12,25). Chodba z krypty ke studni je v obou patrech zároveň (krypta x = 5, chodby x = 17, plán x = 9), viz `src/game/wellPassage.ts`.
5. **Uvnitř zdí nejsou nepřátelé.** Zvěř brankou ani bránou neprojde.
6. **Křoviny (patro 0) se dál kreslí v editoru.** Musí zůstat 9 × 8 polí a poklop na (4,6). Do velké mapy se vlepí samy.
7. **Změna jádra** je možná jen po výslovném rozhodnutí autora a zapíše se sem.

## Pro grafika

- Jeden čtverec je 3 × 3 m. Souřadnice `x` rostou na východ, `y` na jih. Levý horní roh Focula je 0,0.
- Klášterní zeď má 3,3 m, věže brány 7,6 m, hřeben Focula 10,6 m, refektáře 11,6 m, severního křídla 10,4 m.
- Rozměry staveb v tabulce jsou včetně zdí. Kostel je orientovaný, závěr má na východě.
- Venku běží skutečný čas a počasí Olomouce: den, noc, déšť, sníh, mlha i bouřka. V noci je tma a svítí jen to, co hoří (a slabě měsíc). Od prosince do února leží sníh, a když v Olomouci mrzne, je voda pod ledem, od listopadu do března jsou stromy holé. Barvy je proto třeba posuzovat za dne i v noci. Pravidlo pro nové stavby: materiál se světlem nepotřebuje nic; materiál bez světla se s nocí ztlumí sám, pokud neřekne, že svítí (`userData.selfLit`); co se mění s rokem, řekne `userData.season` (`src/game/outdoorSky.ts`).
- Povrchy: tmavý kamenný kvádr, dub, kované železo, pálená taška. Textury jsou pixelové, bez rozmazání.
- Dveře, které vedou dovnitř: jih Focula, západ Zimní zahrady, západ severního křídla. Ostatní průčelí jsou zatím plná.

## Pro dramaturga

Místa, která už mají příběh. V závorce je, odkud pochází.

| Místo | Co se ví |
|---|---|
| Křoviny a žebřík | únikový výlez opata Bertolda z roku 1241 (Subterraneum, opat i rok ve Scriptoriu) |
| Boží muka | stezka k Moravě, čerstvé vlčí stopy (Subterraneum) |
| Vlk | v noci obchází klášterní zeď, u brány je slyšet vytí (Chronicon, zápis vrátného) |
| Brod pod klášterem | led je tenký, probořil se vůz (Chronicon, dopis formanů) |
| Zahradní studna | za husitských válek v ní tři léta ležely ostatky patrona (Chronicon, zápis převora). Nad hladinou je vchod do Studničních chodeb (Subterraneum, herní smyšlenka) |
| Studniční chodby | vodní dílo pod zahradou a rajským dvorem: studnař, jeho zpráva o tichu nad vodou a otevřená chodba ke kostelu s nápisem NONDUM TEMPUS nad dveřmi (herní smyšlenka) |
| Pod kostelem | krypta opatů, starý labyrint a skříňka s klíčem u dveří ke kostelu (herní smyšlenka). Co klíč otevírá, je **volné, čeká na příběh.** |
| Vinohrad u jižní zdi | víno na svatého Martina (Chronicon, zápis sklepmistra) |
| Pec za zdí | „Jest místo za zdí, kde oheň nespí“ (Scriptorium, dopis o athanoru) |
| Starý kostel | první kamenný kostel, postavil ho opat Godefrid (Scriptorium) |
| Rybníky | první dal vyhloubit opat Ctibor (Scriptorium) |
| Nový kostel | přestavba v gotickém slohu (Chronicon, událost o opatovi) |
| Schody v severním křídle | dveře nahoře jsou zamčené a pod nimi je proužek světla. **Volné, čeká na příběh.** |
| Rajský dvůr | volná plocha 11 × 11 polí uprostřed kláštera se dvěma lipami. **Volné, vhodné pro první zkoušky magie.** |

Jméno současného opata se do pevných textů nepíše. Chronicon ho může vyměnit.

## Shoda se Scriptoriem a Chroniconem

Zkontrolováno proti stavu z 27. 12. 2026. Každá stavba Scriptoria má na mapě místo, nebo je níž napsané, proč ne. Poslední sloupec tabulky jsou názvy, pod kterými ji Scriptorium vede. Díky nim může později hotová budova ve Scriptoriu stát i tady.

**Uvnitř jiné budovy:** knihovna, studovna a skriptorium nad severní chodbou ambitu, dormitář nad východním křídlem, almarium a sklepy v Cellariu, černá kuchyně, udírna, rožeň a velký hmoždíř v kuchyni, lázeň v ošetřovně, lisovna oleje a sušárna hroznů u lisu, huť a dílna na nástroje ve dvoře u zdi.

**Za okrajem mapy, protože tak leží i ve Scriptoriu:** na východ podél řeky mlýnský náhon, lom, vápenice a důl; na západ pole, obě chmelnice, hvozd a ves; na jih návrší a Prazdroj s pivovarem; za řekou velká vinice. Na mapě k nim vede rozcestník.

**Co mapa říká a ve Scriptoriu to není:** Dům opata, Starý kostel, hovorna, sakristie a severní křídlo. Nic tím neodporuje, opat tu bývá jen na návštěvě.

## Změny jádra

| Kdy | Co | Rozhodl |
|---|---|---|
| 28. 12. 2026 | Přidáno podzemí pod zahradou a rajským dvorem (Studniční chodby) se vchodem ze zahradní studny. Na povrchu se nic nepohnulo. | autor |
| 28. 12. 2026 | Rovná chodba z krypty (od zapečetěné brány) 22 polí na jih do východní komory Studničních chodeb, plán x = 9, y 3 až 24, v hloubce krypty. U komory je mříž se závorou, poprvé jde otevřít jen od studny. Na povrchu se nic nepohnulo. | autor |
| 28. 12. 2026 | Průlom do Subterry se přesunul: komora se soškou a portálem (3 × 4 pole) za stěnou s puklinou v chodbě z krypty; starý průlom je zazděný. V hloubce krypty, na povrchu se nic nepohnulo. | autor |
| 28. 12. 2026 | **Klášter se rozšířil o 8 polí na západ.** Před Foculem přibyla Cella (plán x −6 až −1, y 0 až 6) a za ní volná rezerva. O 8 polí dál na západ šla západní zeď, hlavní brána, cesta a 21 míst: hospodářský dvůr, studna, konvrši, kolář, brána, hospoda, obchod, opat, bednář, ubytovna, chlévy, sýpka a sušárna. Žádné místo se nezmenšilo ani nezmizelo. Staré uložené hry se při nahrání přepočítají. | autor |
| 28. 12. 2026 | **Rybníky se dají vypouštět.** Dno leží pod úrovní terénu (plůdkový −1,4 m, násadový −1,7 m, kaprový −2 m), čtyři stavidla, odtok do Moravy. Po mělčině a po suchém dně se chodí, hloubku nad 0,8 m přebrodit nejde. Přibyly tři krátké pěšiny ke stavidlům. Žádné místo se nepohnulo ani nezmenšilo. Logika: `src/game/ponds.ts`. | autor |
| 29. 12. 2026 | Z křovin vede nová pěšina na západ a na jih ke stezce pod rybníky (jedno proklestěné pole v trní, plán −5, −6). Žádné místo se nepohnulo. | autor |
| 29. 12. 2026 | **Hřbitov vsi se zvětšil** z 23 × 6 na 31 × 14 polí (plán x −17 až 13, y 53 až 66) a dá se po něm chodit: nízká zeď s brankou na severu, uličky, hroby a kostnice podle autorova modelu. **Jižní klášterní zeď za ním ustoupila o 8 polí** (x −19 až 14 na y = 68), mapa je na jih o 10 polí delší. Ostatní místa se nepohnula. Uložené hry platí; kdo stál na poli, kde je dnes zeď nebo hrob, stojí po nahrání vedle. | autor |
| 29. 12. 2026 | **Kostel je dostavěný.** Staveniště nahradil autorův model (Carbunculi v0.6) na stejném půdorysu 24 × 11 + 6 × 9 polí. Dovnitř se zatím nedá; přízemí a podzemí s chodbou NONDUM TEMPUS přijdou v dalších krocích. Horní podlaží jsou fáze 2. | autor |
| 29. 12. 2026 | **Do kostela se dá vejít** všemi čtyřmi portály: loď, boční lodě, chór a kněžiště s oltářem. Zdi, sloupy, chórové lavice a oltář stojí, uvnitř neprší a svítí svíce. Půdorys je v `src/game/churchData.ts`. Na mapě se nic nepohnulo ani nezměnilo velikost. Podzemí a nápis NONDUM TEMPUS přijdou v dalším kroku. | autor |
| 29. 12. 2026 | **Pod kostelem je podzemí** (patro 5, v hloubce krypty): krypta opatů a labyrint pod chrámem, ze sboru k nim vedou schody. Zazděná chodba ze Studničních chodeb je otevřená, nápis NONDUM TEMPUS je nad dveřmi a vede se jí pod kostel. Na povrchu se nic nepohnulo. | autor |

## Seznam míst

<!-- tabulka -->
| id | Místo | Latinsky | x, y | velikost | Dnes | Ve Scriptoriu |
|---|---|---|---|---|---|---|
| `foculus` | Foculus a kuchyně | FOCULUS · COQUINA | 0, 0 | 13 × 7 | hotové | `kitchen` |
| `cella` | Cella | CELLA | -6, 0 | 6 × 7 | hotové | nemá |
| `hibernaculum` | Zimní zahrada | HIBERNACULUM | 6, 7 | 7 × 3 | hotové | `storage.herbularius_ii` |
| `refectorium` | Refektář | REFECTORIUM | 13, 0 | 5 × 10 | hotové | `refectory` |
| `dvur` | Hospodářský dvůr | CURIA RUSTICA | -41, 0 | 16 × 16 | ohrada | nemá |
| `studna` | Studna | PUTEUS | -30, 18 | 3 × 3 | hotová | `well` |
| `konvrsi` | Dům konvršů | DOMUS CONVERSORUM | -22, 5 | 7 × 14 | základy | `storage.domus_conversorum_i`, `storage.domus_conversorum_ii`, `storage.domus_conversorum_iii` |
| `kolar` | Kolárenský dvůr | CURIA CARPENTARII | -41, 19 | 7 × 7 | základy | `landParcels.kolarensky_dvur`, `kolarna` |
| `brana` | Brána | PORTA | -41, 27 | 2 × 2 | hotová | `porta` |
| `hospoda` | Hospoda | TABERNA | -41, 34 | 7 × 6 | základy | `tavern` |
| `obchod` | Obchod | MERCATORIUM | -41, 43 | 7 × 6 | základy | `shop` |
| `opat` | Dům opata | DOMUS ABBATIS | -30, 22 | 7 × 7 | základy | nemá |
| `bednar` | Bednářská dílna | DOLIARIA | -30, 32 | 7 × 6 | základy | `storage.bedna_dilna` |
| `ubytovna` | Ubytovna | HOSPITIUM | -30, 41 | 7 × 7 | základy | `storage.ubytovna_ii`, `storage.ubytovna_iii`, `storage.ubytovna_iv` |
| `cellarium` | Cellarium | CELLARIUM | -9, 22 | 8 × 15 | základy | `storage.almarium`, `storage.cella`, `storage.cellarium_vini`, `storage.foudres` |
| `ambit` | Ambit | AMBITUS | 1, 22 | 15 × 15 | základy, arkády | `garth`, `library`, `studovna`, `scriptorium` |
| `hovorna` | Hovorna | LOCUTORIUM | 17, 22 | 7 × 3 | základy | nemá |
| `kapitula` | Kapitulní síň | CAPITULUM | 17, 25 | 7 × 5 | základy | `kapitula`, `dormitorium` |
| `scrinium` | Scrinium Abbatis | SCRINIUM ABBATIS | 17, 30 | 7 × 3 | základy | `scrinium` |
| `sakristie` | Sakristie | SACRISTIA | 17, 33 | 7 × 5 | základy | nemá |
| `kostel` | Kostel | ECCLESIA | -9, 40 | 24 × 11 | hotový | `templum` |
| `hrbitov` | Hřbitov vsi | COEMETERIUM | -17, 53 | 31 × 14 | hroby a kostnice | `cemetery` |
| `kridlo` | Severní křídlo | ALA SEPTENTRIONALIS | 3, -11 | 5 × 11 | hotové | nemá |
| `staryKostel` | Starý kostel | ECCLESIA GODEFRIDI | 9, -9 | 9 × 8 | zbytky | nemá |
| `pekar` | Pekařský dvůr | PISTRINUM | 19, -9 | 6 × 7 | základy | `landParcels.dvur_pekarsky`, `storage.furnus` |
| `kovarna` | Dvůr u zdi · kovárna | FABRICA | 27, -11 | 6 × 7 | základy | `landParcels.u_hradby`, `storage.kovarna`, `storage.fabrica`, `storage.fornax_ferraria` |
| `zvonar` | Zvonařský dvůr | CAMPANARIA | 34, -11 | 6 × 7 | základy | `landParcels.zvonarsky_dvur` |
| `osetrovna` | Ošetřovna a lázeň | INFIRMARIUM | 28, -2 | 12 × 8 | základy | `infirmarium` |
| `zahradaOsetrovny` | Zahrádka ošetřovny | HERBULARIUS | 28, 7 | 12 × 6 | záhony | `storage.herbularius` |
| `zelna` | Zelná zahrada | HORTUS | 28, 14 | 12 × 9 | záhony | `garden` |
| `sad` | Sad a včelín | POMARIUM | 28, 24 | 12 × 21 | stromy, úly | `orchard`, `apiary` |
| `bovile` | Kravín | ARMENTUM | -40, 1 | 5 × 3 | přístřešek | `cowbyre` |
| `stabulum` | Stáj | STABULUM | -34, 1 | 4 × 3 | přístřešek | `stable` |
| `asinarium` | Oslí stání | STABULUM ASINORUM | -29, 1 | 3 × 3 | přístřešek | `donkeyStall` |
| `ovile` | Ovčín | OVILE | -40, 5 | 4 × 3 | přístřešek | `sheepfold` |
| `caprile` | Kozí chlívek | CAPRILE | -40, 9 | 4 × 2 | přístřešek | `goatpen` |
| `suile` | Prasečí chlév | SUILE | -40, 12 | 4 × 3 | přístřešek | `pigsty` |
| `gallinarium` | Kurník | GALLINARIUM | -29, 5 | 3 × 2 | přístřešek | `henhouse` |
| `cuniculi` | Králíkárna | CUNICULI | -29, 8 | 3 × 2 | přístřešek | `rabbitry` |
| `columbarium` | Holubník | COLUMBARIUM | -29, 11 | 2 × 2 | přístřešek | `columbarium` |
| `horreum` | Sýpka | HORREUM | -35, 9 | 5 × 4 | hrubá stavba | `storage.horreum` |
| `susarna` | Sušárna dřeva | SICCATORIUM | -41, 51 | 7 × 5 | základy | `storage.susarna` |
| `vinohrad` | Vinohrad u jižní zdi | VINEA | 24, 53 | 16 × 6 | hotový | `storage.vinea` |
| `lis` | Lis a kvasírna | PRELUM | 15, 54 | 5 × 4 | základy | `storage.prelum`, `storage.cella_fermentaria`, `storage.uvarium`, `storage.prelum_olei` |
| `piscinaIII` | Rybník na kapry | PISCINA CORPORUM | -33, -11 | 10 × 6 | hotový | `piscina.3` |
| `piscinaII` | Rybník na násadu | PISCINA EDUCATORIA | -21, -10 | 7 × 5 | hotový | `piscina.2` |
| `piscinaI` | Rybník na plůdek | PISCINA FECUNDATIONIS | -13, -9 | 4 × 4 | hotový | `piscina.1` |
| `ledovna` | Jáma na led | FOVEA GLACIALIS | -14, -13 | 3 × 2 | hotová | `storage.ice_pit` |
| `athanor` | Pec za zdí | ATHANOR | -8, -8 | 2 × 2 | hotová | `athanor` |
<!-- /tabulka -->
