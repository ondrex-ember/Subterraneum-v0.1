# Zkoušení v admin Celle (golden)

**Stav: golden od 2. 1. 2027 (S7).** Jen admin hra (`ADMIN.md`). Veřejná edice, vlastní hra ani hra ze Scriptoria nic z toho nemají.

## Otevření
Štítek **Zkoušení** vlevo na obraze. Panel je vpravo (na telefonu dole), zavře se `×` nebo `Esc`. Štítek vždy píše, co je právě přepsané, například „Noc · Déšť · Zima“, aby se zkoušená obloha nespletla se skutečnou.

## Čas, počasí, období
Každá ze tří věcí se volí zvlášť a „Teď“ ji vrací k tomu, co je venku.

| Volba | Co je k výběru | Poznámka |
|---|---|---|
| Čas | Úsvit, Den, Soumrak, Noc, posuvník po čtvrt hodině | úsvit a soumrak se počítají ze slunce, v létě i v zimě sedí |
| Počasí | Jasno, Zataženo, Mlha, Déšť, Sníh, Bouřka | |
| Období | Jaro 15. 5., Léto 15. 7., Podzim 12. 10., Zima 15. 1. (letošního roku) | listí, slunce, měsíc, sníh na zemi a led |

- Mění se to, co hra čte z oblohy: obraz, okna, venek, hlavička místa, teplota, mráz na rybníce.
- Teplota: samotná změna času ji nemění (zůstává naměřená). Změna počasí nebo období ji spočítá; sněží jen pod nulou, déšť nepadá v mrazu.
- Bílá zem patří k zimě; „Sníh“ v létě jen padá.
- Vše drží prohlížeč (klíč `subterraneum_zkouseni_v1_admin`), přežije obnovení stránky. Úvodní obrazovka ukazuje skutečnou oblohu.

## Postava a věci
| Co | Jak |
|---|---|
| Kterákoli věc ze seznamu | `+1` a `−1`; plný batoh další nevezme |
| „Sekera, křesadlo, troud, dřevo“ | doplní jen to, co chybí |
| „Batoh jako na začátku“ | batoh nové hry, půjčené věci se zapomenou |
| Klid | 0, 50, 100 % |
| Zdraví obou | čtvrtina, polovina, plné |
| Kamna v cele | studená, naložená, hoří |
| Krb ve Foculu | vyhaslý, hoří (teplota místností, kouř na modelu kláštera) |

Zásah se ukládá do admin hry a zapíše se do kroniky slovem „Zkouška“. Je to autorská výjimka z pravidel (`PRAVIDLA-DND.md`).

## Měřič výkonu
Zapne se v panelu, zůstane na obraze i po zavření panelu. Přepisuje se dvakrát za vteřinu.

| Údaj | Co znamená |
|---|---|
| snímků/s, ms (nejhorší) | jak rychle jde obraz za obrazem; nejhorší mezera za půl vteřiny |
| příprava | čas, který stránka strávila odesláním snímku; samotné kreslení běží vedle a sem se nepočítá |
| kreslení, trojúh. | počet dávek a trojúhelníků v posledním snímku |
| rozměr | obraz hry před zvětšením na displej |
| tvarů, textur | co drží grafická paměť |
| bez grafické karty | hra kreslí procesorem |

- Měří obraz hry. Okno s modelem kláštera má vlastní kreslení a to se neměří.
- Mezera delší než vteřina (odložená karta) se nepočítá.

## K opětovnému použití
| Co | Kde |
|---|---|
| Jiná hodina, počasí a období nad živou oblohou | `triedAtmosphere` v `adminTrial.ts`, den přes `skyDay` v `sky.ts` |
| Měřič snímků kdekoli, kde běží smyčka kreslení | `FrameMeter`, `meterText` v `frameMeter.ts`, `drawStats` v `renderer3d.ts` |

## Kód a hlídač
`adminTrial.ts` (volby a zásahy), `AdminTrialPanel.tsx`, `frameMeter.ts`. **Hlídač:** `src/game/adminTrial.test.ts`.
