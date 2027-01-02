# Vespertilio a Monedula: netopýr a kavka (golden)

**Stav: golden od 2. 1. 2027.** Vtělení z admin Celly a zobák: `VTELENI.md`.

| Forma | Přítel | Obr (nepřítel) |
|---|---|---|
| Vespertilio | 18 HP, rozpětí 0,5 m, let 6,24 m/s | 45 HP, 2,0 m, kousnutí 5–8 |
| Monedula | 25 HP, 0,7 m, let 7,8 m/s, klovne za 2–4 | 50 HP, 1,4 m, klovnutí 6–10 |

## Vtělení v běžné hře
`⇧V` netopýr, `⇧B` kavka, nebo tlačítko formule (jen známé formule). 12 klidu, 30 s, přátelský hostitel do 3 polí, jen ve 3D v reálném čase a mimo boj. Ovládání: `W A S D`, `Space` výš, `X` níž, `F` ozvěna nebo zaostření, `G` zavěsit nebo přistát, `R` zobák, `Y` zpět.

## Kde žijí přátelé
| Kde | Kdo |
|---|---|
| Cella | netopýr, kavka (jdou a mizí s funkcemi Celly) |
| Bertoldova chodba pod kostelem | netopýr |
| Lacus Quercus | netopýr |
| Foculus | kavka |
| Zahrada u infirmaria | kavka |

Každý obchází svou trasu: zastávky, výšky, odpočinek (netopýr visí, kavka sedí). Dál než 16 m od trasy se nehýbou, protože je nikdo nevidí.

**Nový obyvatel** = jeden záznam v `WINGED_ROUTES` (`wingedRoutes.ts`). Instalaci, obchůzku i hlídač převezme sám. Úsek mezi zastávkami letí rovně, takže v cestě nesmí být zeď ani dveře.

## Obři
| Kdo | Kde |
|---|---|
| Obří netopýr | východní komora Studničních chodeb |
| Obří kavka | severovýchod Západního lesa |

- Neútočí při pouhém spatření; vyruší je až úder.
- Zabitý se nevrací. Starší uložená hra je dostane při načtení.
- Nejsou v kryptě: její hluboké komory jsou sdílený kámen spojek.
- Výšky v boji (`FOE_FLIGHT` v `wingedFlight.ts`): klid 1,35 m, let 1,65 m, nápřah +0,6 m, střemhlavý útok z 2,2 m, útěk 2,5 m, pod stropem netopýr visí. Je to jen obraz: dosah a zásah počítá boj po zemi jako dřív.
- V admin Celle jde obra přivolat: Zkoušení → Protivník (bez zkušeností a kořisti).

## Let venku
Kavka a netopýr vzatí v zahradě létají rovnou pod otevřeným nebem; z Celly v adminu proletí oknem (`LET-VENKU.md`). V běžné hře přelet nad zdí odkrývá pole mapy.

**V dynamické jeskyni létat zatím nelze** (domluveno jako pozdější krok, `ROADMAP.md`).

## Křídla
`wingBeat` v `wingedFlight.ts` (jedna sada čísel `WING_BEAT`): tah dolů je delší, cestou nahoru se křídlo přitáhne v zápěstí, tělo se lehce pohupuje, klidná kavka občas plachtí. GLB má morph cíle `WingLift`, `WingDown`, `WingFold`; kostru nemá, takže úchop drápů ani plné anatomické složení model neumí.

## Čísla k potvrzení autorem
Převzatá nebo odhadnutá, zatím neschválená: 12 klidu (z Muscy), `⇧V` a `⇧B`, cooldown 5 s, klovnutí do 0,7 m, AC 14 a 20 XP za obra.

## Znovu použít
| Potřebuju | Vezmu |
|---|---|
| další okřídlený model s máváním | `WingedModel`, `wingBeat` |
| obchůzku po zastávkách | `createWingedPet` v `wingedPet.ts` a záznam trasy |
| výšku letícího nepřítele | `foeHeight`, `flyFoe` |
| ozvěnu a ptačí zrak | `wingedVision.ts` |
| zvuky | `game/audio/VespertilioAudio.ts`, `game/audio/MonedulaAudio.ts` (11 WAV a náhrada kódem) |

## Neověřeno rukou
Zvuk uchem, barevné vidění a ozvěna na skutečném telefonu, ovládání prsty, tahový boj s obry.

**Hlídač:** `game/winged.test.ts`, `game/wingedRoutes.test.ts`, `game/wingedFoes.test.ts`, `game/wingBeat.test.ts`.
