# Veřejná edice (golden)

**Stav: golden od 31. 12. 2026. Krok 1: cesta nahoru zavřená.**

Jeden engine, jedny assety, dvě edice. Veřejná má otevřené jen ověřené oblasti.

## Co je otevřené

Jediné místo: `PUBLIC_OPEN` v `src/game/edition.ts`.

| Oblast | Patra | Veřejná edice |
|---|---|---|
| `underground` | sklepy, krypta, jeskyně, studniční chodby, pod kostelem | otevřeno |
| `house` | Foculus, Cella, refektář, severní křídlo | zavřeno, uvolní se jako další (přidat `'house'`) |
| `surface` | klášter venku a okolí | zavřeno |

## Jak to drží

- Každý přechod prochází jednou kontrolou (`holdBack` v `editionGate.ts`), takže i nově přidaná cesta nahoru je zavřená.
- Uložená hra ze zavřené oblasti pokračuje ve sklepech, batoh a postavy zůstávají.
- Veřejná edice má vlastní uloženou hru (klíče s `_verejna`), plnou verzi nepřepisuje.
- Bez `?playtest=`, `?monastery=1`, `?felis=`, `?fyzika=1` a bez editoru map.

## Spuštění

- Náhled v plné verzi: přidat k adrese `?edice=verejna`.
- Build: `npm run build:public`.

**Hlídač:** `src/game/edition.test.ts`.
