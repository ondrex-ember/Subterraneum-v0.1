# Aranea — golden

Převtělení do pavouka. Stavěno na mechanice Muscy; platí pro každého dalšího tvora, který leze a nelétá.

## Etapa 1 (hotová): mládě
| Co | Kde | Pravidlo |
|---|---|---|
| Přátelský pavouček | `src/game/cellaSpider.ts` | Cella (32,4), 60 % mláděte, neútočí, není cíl ani překážka, bez XP a kořisti |
| Formule | `spells.ts`, `musca.ts` (`HOSTS`) | Shift+Y / tlačítko; −12 Klidu, 30 s, nevšímavé mládě do 3 polí, mimo boj |
| Pohyb | `src/game/araneaMotion.ts` | nelétá; podlaha, stěna, strop; G chytí povrch / spustí po vlákně / seskočí |
| Pohled | `src/game/araneaVision.ts` | zaostřený kruh, šedozelené rozostření; sady `young` a `mother`; filtr funguje kdekoli |
| Smysly | `src/game/araneaSense.ts` | chvění: směr a blízkost pohybu (mládě 3,5 pole, matka 6) |
| HUD | `src/components/AraneaHud.tsx` | život z dat bestiáře, čas, povrch, návrat; na telefonu nahoře |

Meze: přilnutí funguje ve statických interiérech (ne jeskyně ve 3. patře, ne venku). Vnitřní rohy přejde sám, na vnější hraně zastaví.

## Etapa 2 (hotová): pavoučí matka a síť
| Co | Kde | Pravidlo |
|---|---|---|
| Proměna (F) | `araneaForm.ts` | úroveň 2 (`GameState.aranea`), na zemi a kde má 1,3 m kolem sebe; život z bestiáře, zranění se přenáší |
| Síť (R) | `araneaWeb.ts` | jen matka, jedna na převtělení, 3 pole před sebou; 20 s / 3 tahy, nezraňuje |
| Vytržení | `webEscape` v `dndRules.ts` | k20 + SIL proti 12 jednou za tah; strážci s výhodou; vyproštěný jednou udeří, pokud je matka do 2,2 pole |
| Ovinutí | `webWrap.ts` | golden pro jakoukoli postavu (výška, šířka) |

V běžné hře dá 2. úroveň studium spisu v knihovničce v Celle (`KNIHOVNA.md`).

Zkouška: `npm run dev` a `?araneaDev=1` (úroveň 2 a cvičná krysa v Celle, neukládá se).
Meze: síť žije jen v běžícím 3D boji; po přechodu do jiného patra nebo po nahrání hry zmizí.

## Etapa 3: kontejner v knihovně Celly
Spis *Tractatus de Araneis* a mapa kláštera.

Testy: `src/game/aranea.test.ts`.

## Where the friends wait

A friendly fly and a friendly spiderling stand in three places: the Cella, the Foculus and the path by the infirmary's herb beds (`FLY_HOMES`, `SPIDER_HOMES`). Out of doors there are no surfaces to climb: the spider, young or mother, keeps to the ground there. Another place is one more row in each list.
