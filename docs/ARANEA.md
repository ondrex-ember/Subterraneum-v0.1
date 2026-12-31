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

## Etapa 2: pavoučí matka a síť
Schváleno: úroveň 2 po studiu spisu; síť sváže na 20 s / 3 tahy; záchrana Síly k20+opravka proti 12 jednou za tah; bossové s výhodou; síť nezraňuje; jedna na převtělení; nepřítel se jen brání.

## Etapa 3: kontejner v knihovně Celly
Spis *Tractatus de Araneis* a mapa kláštera.

Testy: `src/game/aranea.test.ts`.
