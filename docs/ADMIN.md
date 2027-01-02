# Admin Cella (golden)

**Stav: golden od 1. 1. 2027. Sprint S1: oddělená cela. Sprint S2: admin moucha. Sprint S3: let nad klášter. Sprint S4: funkce. Sprint S5: veřejný základ Celly. Sprint S6: živý model na stole. Sprint S7: zkoušení.**

Autorova kopie Celly mimo svět. Stejná místnost a stejná hra, jen s vlastní uloženou hrou. Dveře do Foculu nikam nevedou.

## Jak se dovnitř a ven
| Odkud | Co | Pro koho |
|---|---|---|
| Psací stůl v Celle | volba „Admin Cella“, heslo stejné jako pro „Vydat se“ | kdo zná heslo |
| Úvodní obrazovka | tlačítko „Admin Cella“, bez hesla | jen prohlížeč, který už uvnitř byl |
| Uvnitř: stůl, pauza, úvodní obrazovka | „Zpět do hry“ | |

- Vstup i odchod stránku jednou obnoví a rovnou pokračuje. Zvuk se po obnovení ozve až po prvním dotyku nebo klávese (pravidlo prohlížeče).
- Po zavření karty je hra zase normální; do admina se jde znovu z úvodní obrazovky.
- Veřejná edice a hra poslaná ze Scriptoria admin nemají.

## Moucha bez limitů (S2)
Totéž dnes platí pro všechna těla z oddílu níže.

Stojíš v admin Celle a dáš Muscu obvyklou cestou (klávesa `Y`, tlačítko Musca). V adminu:
- nestojí klid, nemá čas (panel ukazuje ∞) ani cooldown,
- nemusíš být u ní ani na ni koukat, vezme tě odkudkoli z místnosti,
- nic ji nepřeruší ani nezraní,
- chybí-li moucha v kopii hry (zabitá, v kleci), vrátí se.

Zpět klávesou `Y` nebo tlačítkem Návrat; tělo je, jak bylo. Platí režim boje v reálném čase jako v normální hře. Zdmi ani zavřenými dveřmi moucha neproletí. Kód: `adminFlight.ts`, letové hodnoty `LETCI.md`, výjimka z pravidel `PRAVIDLA-DND.md`.

## Let ven (S3)
S mouchou přiletíš k dvojitému oknu a tlačíš dopředu: jsi nad klášterem, u okna skutečné Celly. Zpět týmž oknem, nebo `Y` odkudkoli. Tělo zůstává u stolu, hra se venku nemění. Vše o letu, kolizích a větru je v `LET-VENKU.md`.

## Funkce (S4)
Psací stůl → **Vybavení Celly**: co z Celly dostane veřejnost, náhled, výpis do kódu, reset objevů a zakázek, nová kopie vlastní hry. Vše v `CELLA-FUNKCE.md`.

## Model kláštera (S6)
V křesle u velkého stolu otevře `F` živý model. V adminu se dá ze stolu vzít (Vybavení Celly) a z karty stavby jde „Přeletět muškou sem“. Vše v `MODEL-KLASTERA.md`.

## Zkoušení (S7)
Štítek **Zkoušení** na obraze: jiná hodina, počasí a roční období, věci do batohu, Klid, zdraví, kamna a krb, měřič výkonu. Vše v `ZKOUSENI.md`.

## Co drží tvou hru
- Klíče uložené hry v adminu končí `_admin` (`SLOT` v `edition.ts`): výprava, kočka s truhlou, poznámky, výsledky, denní lahvička.
- Nastavení (ovládání, zvuk, vzhled) je společné.
- Poprvé se vezme kopie hry, jaká je v tu chvíli, a postaví se k psacímu stolu. Dál si admin žije sám; novou kopii vezme „Nová kopie mé hry“ v panelu Vybavení Celly.
- Každý pohyb v adminu prochází `holdAdmin` (`admin.ts`): co by vedlo z místnosti, zůstane stát. Platí i pro cestu přidanou později.
- Nový klíč ukládání musí mít `+SLOT`, jinak spadne test.

## Co to není
Heslo jen drží běžného hráče venku. Hra běží v prohlížeči, kdo čte kód, dostane se dovnitř; uvidí ale jen svou vlastní hru.

## Sprinty
S1 oddělit (hotovo) → S2 admin moucha v Celle (hotovo) → S3 let oknem nad klášter (hotovo) → S4 admin funkce (hotovo) → S5 veřejný základ Celly (hotovo) → S6 živý model kláštera na stole (hotovo) → S7 zkoušení (hotovo).

## Vtělení (od 2. 1. 2027)
Zkoušení → **Vtělení**: moucha, pavouček, matka pavouků, netopýr, kavka, kočka. Kavka nosí věci v zobáku. Vše v `VTELENI.md`. Zkoušení → **Protivník** přivolá cvičného obřího netopýra nebo kavku (`VESPERTILIO-MONEDULA.md`).

**Dál:** ladění veřejných zakázek, potom S8: nová veřejná hra od nuly.

**Hlídač:** `src/game/admin.test.ts`, `src/game/adminPocket.test.ts`, `src/game/adminFlight.test.ts`, `src/game/outdoorFlight.test.ts`, `src/game/cellaFeatures.test.ts`, `src/game/abbeyModel.test.ts`, `src/game/adminTrial.test.ts`.
