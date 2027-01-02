# Vtělení: těla z admin Celly a zobák (golden)

**Stav: golden od 2. 1. 2027.**

## Všechna těla v admin Celle
Štítek **Zkoušení** → oddíl **Vtělení**. Jen autor, jen z místnosti admin Celly.

| Tělo | Klávesy navíc |
|---|---|
| Moucha | `G` přisednout |
| Pavouček | `F` proměna, `R` síť (matka) |
| Matka pavouků | bere se přes pavoučka |
| Netopýr | `F` ozvěna, `G` zavěsit |
| Kavka | `F` zaostřit, `R` zobák, `G` přistát |
| Kočka | jako při výpravě, bez pouta |

Let: `W A S D`, `Q E` otáčení, `Space` výš, `X` níž, `Y` zpět. V adminu bez ceny klidu, bez času a bez cooldownu. Létající těla smějí i oknem ven (`LET-VENKU.md`). „Všechna těla“ znamená těchto šest; obří a nepřátelské podoby se obléct nedají.

Nové tělo = řádek v `ADMIN_BODIES` (`adminBodies.ts`); panel ho nabídne sám.

## Zobák: kavka nosí věci
Pro questy i veřejnou hru. Platí pro každé vtělení do kavky, nejen v adminu.

| `R` (tlačítko na rámu) | Kdy |
|---|---|
| **Pustit** | kavka něco drží |
| **Vzít do zobáku** | věc je do 0,8 m od hlavy |
| Klovnout | jinak |

- Puštěná věc dopadne na to, co je pod kavkou: dlažba, stůl, vršek skříně. Pustit ji jde jen nad obyčejnou podlahou, ne nad zdí a ne venku nad klášterem po průletu oknem.
- Postava ji sebere `F` („Sebrat: …“), když leží na jejím poli nebo před ním a nejvýš 1,7 m nad zemí. Z věci se stane obyčejný předmět v batohu, takže ji přijme i zakázka typu „odevzdej“.
- **Sebrání zobákem se neukládá.** Dokud kavka nepustí, věc se po konci vtělení, novém načtení nebo změně patra vrátí, odkud byla. Nemůže se ztratit ani zdvojit.
- V uložené hře je jen `beak`: kam byla věc puštěna, nebo `null` po sebrání.

### Nová věc
Jeden řádek v `BEAK_THINGS` (`game/beakThings.ts`): `id`, patro, pole (se zlomky), výška, `item` z katalogu, popis a případně `on` (kus nábytku Celly; věc se s ním stěhuje a bez něj není). Kreslení, `R`, „Sebrat“ i uložení ji převezmou samy. Vlastní tvar se přidá do `SHAPES` v `beakModels.ts`, jinak je to plátěný váček.

První věc na zkoušku: **paklíč nahoře na skříni s nářadím v Celle**.

## Znovu použít
| Potřebuju | Vezmu |
|---|---|
| věc, na kterou dosáhne jen letec | `BEAK_THINGS` s výškou nad 1,7 m |
| malý předmět ležící ve světě, s jiskrou | `createBeakModel` v `beakModels.ts` |
| zvuk sebrání a puštění | `birdBeakSound` v `audio.ts` |
| tlačítka formulí na dotyku jen pro známé formule | `knownForms` v `spells.ts` |

## Na co myslet
- „Nová kopie“ ani reset objevů věci z batohu neberou; reset objevů ale vrátí věci na původní místa (aby šly zkoušet znovu).
- Veřejná hra vidí věc na nábytku jen tehdy, když má Cella ten kus i kavku.
- Zobákový úkol (quest) zatím žádný není.

**Hlídač:** `game/adminBodies.test.ts`, `game/adminFlight.test.ts`, `game/beakThings.test.ts`.
