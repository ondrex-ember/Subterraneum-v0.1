# Let venku: oknem nad klášter (golden)

**Stav: golden od 1. 1. 2027 (sprint S3). Od 2. 1. 2027 i kavka a netopýr.**

Moucha v admin Celle proletí dvojitým oknem ven, obletí klášter a vrátí se. Tělo zůstává u stolu. Venku se jen dívá: hra se nemění, nic se neukládá a plán domu se neodkrývá.

## Ven a zpět
| Kam | Jak |
|---|---|
| Ven | přiletět k oknu a tlačit dopředu (do 0,5 m od zdi, v rámu, ve výšce 0,95 až 3,1 m) |
| Okenice zavřené | neproletí, hlásí „Okenice jsou zavřené“ |
| Zpět oknem | stejné okno zvenku (u něj se svítí), ve výšce 1,15 až 2,9 m |
| Zpět odkudkoli | `Y` nebo Návrat: rovnou do těla, moucha je zase na svém místě v cele |

## Kdo smí ven
Oknem z Celly: moucha, kavka a netopýr vzatí z admin Celly. Pod otevřené nebe rovnou: kavka a netopýr vzatí v zahradě, i v běžné hře (30 s, přelet odkrývá pole mapy). Pavouk ven nesmí. V dynamické jeskyni se zatím nelétá.

## Venkovní let
- Do 3 m nad zemí letí jako doma, od 14 m rychleji: 13 m/s vodorovně, 6 m/s nahoru a dolů (`outdoor` v `flyers.ts`, `LETCI.md`).
- Strop 62 m nad zemí. Na kraji mapy se zastaví.
- Dohled roste s výškou, z výšky až 170 m.

## Co stojí v cestě
Přesně to, co je nakresleno (`outdoorRayIndex.ts`). Nová stavba platí ode dne, kdy se kreslí; žádný seznam obálek se neudržuje.

| Stojí | Vzduch |
|---|---|
| zdi, střechy, zem, sloupy, neprůhledná okna kostela | listí a tráva (výřezy v textuře), průhledné sklo, les (víc než 64 kopií) |
| kostel v detailu, který je právě vidět (přepočítá se nejvýš 4× za vteřinu) | krypta pod kostelem, stín za dveřmi viděný z dálky |

Otevřenými dveřmi kostela se dá vletět dovnitř.

## Zvuk
Vítr je tentýž, co na titulní obrazovce (`TitleWeatherAudio`, bez deště), jen druhá instance. Sílí s výškou a rychlostí (`windLevel`). Mlčí, když je hra ztlumená, schovaná nebo pozastavená.

## Znovu použít
| Potřebuju | Vezmu |
|---|---|
| dalšího letce venku (kavka, netopýr) | profil s `outdoor`, `outdoorWorld(view, probe, ready)` |
| kolize s tím, co je venku vidět (kamera režiséra, vržený kámen z výšky) | `OutdoorRayIndex` |
| další průlet otvorem mezi domem a venkem | `Opening`, `atOpening`, `placeFly` v `outdoorFlight.ts` |
| pohled zvenčí, aniž by se hnula hra | `flightView(state)`; nikdy se neukládá |

## Na co myslet
- Při přechodu se venek i dům stavějí znovu: obraz na chvíli stojí.
- Denní doba a počasí venku jsou ty, co má hra: v noci je venku tma.
- Zvuk se jinak řídí tělem: kamna a zvuky cely jsou slyšet dál, venkovní zvuky míst ne.

**Hlídač:** `src/game/outdoorFlight.test.ts` (okno, rychlost, strop, průčelí tak, jak je nakreslené), `src/game/outdoorRayIndex.test.ts` (co stojí a co je vzduch).
