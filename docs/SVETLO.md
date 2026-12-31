# Světlo v domě (klášter, patro -1)

**Stav: golden.** Nastavení je na jednom místě: `src/game/houseLight.ts`, objekt `HOUSE_LIGHT`.
Hlídač: `src/game/houseLight.test.ts`. Plánované ladění osvětlení bude vycházet odsud.

## Pravidlo

- Dům má vlastní světlo v místnostech i v noci. Noc je tmavší než den, ale dá se v ní chodit a je vidět do kouta.
- Cella je teplejší a o něco světlejší než zbytek domu. Přechod přes práh je plynulý.
- Svíce, pochodně a lustry hoří v domě silněji (`lamps`, v Celle ještě `cella.lamps`).
- Okna (`moon`) se nezesilují, řídí je jen obloha.
- Venek, jeskyně a podzemí tímto nejsou dotčené.

## Kde co měnit

| Co | Klíč |
|---|---|
| Jas v noci a ve dne | `night.intensity`, `day.intensity` |
| Barva shora a od podlahy | `night`, `day` (`sky`, `ground`) |
| Mlha v dálce | `fog` |
| Svíce a pochodně | `lamps` |
| Útulnost Celly | `cella` (`sky`, `ground`, `extra`, `lamps`) |

## Použití jinde

`houseLight(den, měsíc, blesk, útulnost, barvaShora, barvaZdola)` vrátí sílu a naplní barvy.
`lampGain(druhSvětla, útulnost)` vrátí násobek pro lampu. Další obytný vnitřek použije stejné dvě funkce.

Tím se mění dřívější rozhodnutí „noc neosvětlovat uměle“ pro vnitřek domu (přání autora).

## Ověření

Jen v prohlížeči se softwarovým vykreslováním. Skutečný displej a telefon mohou jas ukazovat jinak.
