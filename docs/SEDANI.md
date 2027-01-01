# Sedání: golden karta

Zavedeno 30. 12. 2026. Platí pro každé sedadlo ve hře: lavice, křesla, židle, stoličky, kmeny, pelesti.

**Data:** `src/game/seats.ts` · **karta:** tento soubor · **hlídač:** `src/game/seats.guard.test.ts`, `seats.test.ts` · **náhled:** `docs/sedani-plan.svg`

## Pravidlo

Autor 30. 12. 2026: „na jakekoliv lavicky / sedatka apod. by se melo dat sednout, pokud se nerekne jinak nebo tam nekdo nesedi“ a „a kresla apod.. rodiny“.

1. Na každé nakreslené sedadlo si jde sednout.
2. Nejde to jen ve dvou případech: kus to sám říká (`closed` s důvodem), nebo tam právě někdo sedí.
3. Dřevo ve výšce sedadla, které sedadlem není, stojí v `NOT_SEATS` s důvodem.

## Rodiny

| Rodina | Oči nad sedadlem | Šířka na jednoho |
|---|---|---|
| `bench` lavice | 0,64 m | 1,1 m |
| `stall` chórové sedadlo | 0,64 m | 1,1 m |
| `chair` křeslo a židle | 0,64 m | 0,8 m |
| `stool` stolička | 0,64 m | 0,6 m |
| `log` kmen u ohně | 0,64 m | 1,2 m |
| `bed` pelest lůžka | 0,48 m | 1,5 m |

Kus s délkou (`length`) dostane místo pro každého, kdo se na něj vejde.

## Kde se dnes sedí

| Kde | Co |
|---|---|
| Kostel | 6 lavic po stěnách (po dvou místech), 24 chórových sedadel |
| Dům | 2 křesla hostů, lavice bratří, lavice u krbu, lavice v severním křídle, stolička a lůžko v Celle; gotická křesla vložená editorem (`NABYTEK.md`) |
| Tábořiště | 2 kmeny u tůně, stolička v táboře |
| Zavřené | opatovo křeslo |

Do kostelního sedadla se sedá jen zevnitř kostela. Když převor Augustin sedí u stolu, jeho místo se nenabízí.

## Jak přidat

- **Nový kus:** řádek v seznamu jeho světa (`HOUSE_FURNITURE`, `CHURCH_FURNITURE`, tábor): rodina, střed, výška sedadla, kam sedící hledí.
- **Nový model kostela nebo krypty:** do `FRAME` v `seats.guard.test.ts`.
- **Nový svět se sedadly:** vlastní seznam, větev v `seatsOn`, v `seatsInReach` hlídat, že se nesedá přes zeď.
- **Nová sedící postava:** její místo do `takenPlaces` v `monasteryFigures.ts`.

## Co hlídač neumí

- Kamenné sedátko od jiného kamene nerozezná. Zapisuje se ručně.
- Jeskynní tábořiště nečte z kresby, jen zkouší známá sedadla.
- Dřevo v domě pozná podle dvou barev (dub, tmavé dřevo), v modelech a stavebnicích podle názvu materiálu (`oak`, `wood`, `timber`). Jiné dřevo je potřeba do testu přidat.

## Ovládání

**F** sedne, když po ruce není nic jiného. Jinak **Shift+F** nebo tlačítko „Sednout si“. Sezení je jen pohled, do uložené hry se nic nezapisuje.
