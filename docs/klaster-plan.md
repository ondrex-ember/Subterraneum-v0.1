# Klášter sv. Carbuncula: pevný plán areálu

Venkovní mapa uvnitř zdí je patro `-2` (`src/game/precinctData.ts`), 49 × 43 polí po 3 m. Souřadnice jsou společné s patrem `-1`: Foculus začíná na 1,1, x roste na východ, y na jih.

![Plán](klaster-plan.svg)

## Pravidla jádra
1. Místa se neposouvají. Nová budova nahradí staveniště na stejném půdorysu.
2. Nové místo dostane nejdřív řádek v `SITES`, teprve pak vzhled a pravidla.
3. Na areálu nejsou nepřátelé. Uložená hra z něj drží jen značky křídou, zbytek se staví znovu.

## Průchody
| Odkud | Kam |
|---|---|
| Foculus, jižní dveře (3,6) | klášterní zahrada (3,7) |
| Zimní zahrada, západní dveře (6,8) | arboretum (5,8) |
| Průchod mezi Foculem a kuchyní, severní dveře (6,2) | křoviny, schody |
| Severní branka (-1,-5) | křoviny, branka na jihu |

## Místa
| id | Místo | x,y | šířka × výška | Stav |
|---|---|---|---|---|
| `foculus` | Foculus a kuchyně | 0,0 | 13 × 7 | hotové |
| `hibernaculum` | Zimní zahrada | 6,7 | 7 × 3 | hotové |
| `refectorium` | Refektář | 13,0 | 5 × 10 | hotové |
| `dvur` | Hospodářský dvůr | -19,-3 | 12 × 13 | ohrada, kolny |
| `studna` | Studna | -11,11 | 2 × 2 | hotová |
| `konvrsi` | Dům konvršů | -6,1 | 4 × 12 | základy |
| `kolar` | Kolárenský dvůr | -19,13 | 5 × 5 | základy |
| `brana` | Brána | -19,20 | 2 × 1 | věže, zavřená |
| `hospoda` | Hospoda | -19,25 | 5 × 3 | základy |
| `obchod` | Obchod | -19,29 | 5 × 3 | základy |
| `opat` | Dům opata | -11,14 | 4 × 4 | základy |
| `bednar` | Bednářská dílna | -11,19 | 4 × 4 | základy |
| `ubytovna` | Ubytovna | -11,25 | 4 × 4 | základy |
| `cellarium` | Cellarium | -4,15 | 4 × 10 | základy |
| `ambit` | Ambit | 1,15 | 11 × 11 | základy, arkády |
| `hovorna` | Hovorna | 13,15 | 4 × 2 | základy |
| `kapitula` | Kapitulní síň | 13,17 | 4 × 4 | základy |
| `scrinium` | Scrinium Abbatis | 13,21 | 4 × 2 | základy |
| `sakristie` | Sakristie | 13,23 | 4 × 3 | základy |
| `kostel` | Kostel | -4,27 | 18 × 6 | rostoucí zdi, jeřáb |
| `hrbitov` | Hřbitov vsi | -4,34 | 16 × 3 | kříže |
| `kridlo` | Severní křídlo | 3,-4 | 3 × 4 | základy |
| `staryKostel` | Starý kostel | 7,-4 | 6 × 3 | zbytky |
| `pekar` | Pekařský dvůr | 14,-4 | 4 × 3 | základy |
| `kovarna` | Dvůr u zdi · kovárna | 20,-4 | 4 × 3 | základy |
| `zvonar` | Zvonařský dvůr | 25,-4 | 3 × 3 | základy |
| `osetrovna` | Ošetřovna a lázeň | 20,1 | 8 × 5 | základy |
| `zahradaOsetrovny` | Zahrádka ošetřovny | 20,7 | 8 × 4 | záhony |
| `zelna` | Zelná zahrada | 20,12 | 8 × 6 | záhony |
| `sad` | Sad a včelín | 20,19 | 8 × 13 | stromy, úly |
| | Klášterní zahrada | -2,7 | 6 × 6 | hotová |
| | Arboretum | 4,7 | 2 × 3 a 6 × 3 | hotové |
| | Les | 10,10 | 8 × 3 | hotový |
