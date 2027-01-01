# Hlavička místa: čas, počasí, teplota

Golden: `src/game/placeStatus.ts`. Hlídač: `src/game/placeStatus.test.ts`. Náhled: hra, vlevo nahoře
(zkoušení z adresy `?date=2027-01-01&hour=16.5&weather=snow&temp=-5`).

Jen zobrazení. Žádné pravidlo tyto hodnoty nečte a nic se neukládá.

## Řádky

| Kde | 2. řádek | 3. řádek |
|---|---|---|
| Dům | denní doba · počasí · venku °C | uvnitř °C · kamna · krb |
| Venku | denní doba · počasí · °C | rybníky zamrzlé |
| Pod zemí | podtitul patra (beze změny) | nic |

- Denní doba: obecná, klášterní hodinka, nebo obojí, podle volby na úvodní obrazovce.
- Teplota odhadnutá bez spojení se neukazuje, ani teplota v místnostech.
- „Kamna dohořívají“: v kamnech zbývá méně než jedno poleno. V Celle se hlásí i „kamna hoří“.
- „Krb vyhasl“: krb ve Foculu nemá palivo.

## Názvy denní doby (`sunEverydayLabel`)

Řídí je výška slunce nad Olomoucí, ne hodiny: Noc, Před úsvitem, Úsvit, Ráno, Dopoledne, Poledne,
Odpoledne, Podvečer, Soumrak, Večer. Platí i na úvodní obrazovce.

## Teplota v domě (`roomTemperature`)

Nevytopený dům: `9 + 0,4 × (venku − 9)` °C.

| Místnost | Navíc |
|---|---|
| Cela | kamna +12, krb ve Foculu +3 |
| Foculus a kuchyně | krb +15 |
| Ostatní | nic |

Při −5 °C venku má cela 3 °C, jen s krbem 6, jen s kamny 15, s obojím 18 °C.
