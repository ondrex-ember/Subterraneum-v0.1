# Admin Cella (golden)

**Stav: golden od 1. 1. 2027. Sprint S1: oddělená cela.**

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

## Co drží tvou hru
- Klíče uložené hry v adminu končí `_admin` (`SLOT` v `edition.ts`): výprava, kočka s truhlou, poznámky, výsledky, denní lahvička.
- Nastavení (ovládání, zvuk, vzhled) je společné.
- Poprvé se vezme kopie hry, jaká je v tu chvíli, a postaví se k psacímu stolu. Dál si admin žije sám; nové vzetí kopie přijde se sprintem S4.
- Každý pohyb v adminu prochází `holdAdmin` (`admin.ts`): co by vedlo z místnosti, zůstane stát. Platí i pro cestu přidanou později.
- Nový klíč ukládání musí mít `+SLOT`, jinak spadne test.

## Co to není
Heslo jen drží běžného hráče venku. Hra běží v prohlížeči, kdo čte kód, dostane se dovnitř; uvidí ale jen svou vlastní hru.

## Sprinty
S1 oddělit (hotovo) → S2 admin moucha v Celle → S3 let oknem nad klášter → S4 admin funkce → S5 veřejný základ Celly → S6 živý model kláštera na stole.

**Hlídač:** `src/game/admin.test.ts`, `src/game/adminPocket.test.ts`.
