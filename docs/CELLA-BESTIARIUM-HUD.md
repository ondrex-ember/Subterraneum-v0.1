# Bestiarium v1.1 — pilotní HUD Cella (Musca / Aranea)

**Základ:** veřejný main Subterraneum-v0.1, `49b4fc2176efb888e593973d4404e685368ebb72` (kamna cell). Tento balík mění jen prezentační vrstvu, bez commitu nebo nasazení.

## Instalace
1. Ověřit čistý pracovní strom a porovnat aktuální HEAD s uvedeným základem. Rozbalit ZIP do kořene repozitáře; žádný nový balíček npm.
2. Pokud se mezitím změnily dotčené soubory, porovnat a sloučit změny, nepřepisovat novější logiku.
3. Node 22: `npm run check` (typy + cílené testy + build). Celou simulaci není nutné spouštět kvůli této izolované změně.
4. Normální test: v Celle se postavit k přátelské mouše/pavoučkovi čelem, do tří polí, mimo boj. Standardní Musca (Y) / Aranea (Shift+Y), popř. existující dotykové tlačítko. Nejde o nový spawn ani nové odemčení formule.

## Rozsah
- `cellaBestiaryTheme` vybírá přesný rezervovaný host ID, správný sprite a patro kláštera: `cella_friendly_fly`, `cella_friendly_spider`.
- Stejný druh v jeskyni či bestiáři mimo Cellu nechává původní HUD. Stejně tak kočka a všechny další formy.
- Matka se vykreslí pouze při existující dočasné proměně přátelského pavoučka na už odemčeném druhém stupni. Balík stupeň neodemkne a nemění pravidla sítí.
- Renderování světa, vidění, zvuk, detekce, fyzika, let, povrchy, snap, strop, timer, AI, save, journal, bestiář a data zůstanou beze změny. Tlačítka delegují na stávající handlery. Nevymýšlí se žádný nový senzor ani nový údaj.
- Během pilotního převtělení se standardní lidský boční/spodní panel skryje, viewport dostane celou plochu. Pauza a zvuk zůstávají dostupné (na plném UI vpravo nahoře, v kompaktním režimu jednou rukou vlastní existující menu). Konec převtělení vrátí běžné rozložení.

## Vizuální kontrakt
Zlatý standard Bestiarium 1.0: existující ručně působící malované bronzové transparentní výřezy arch, medailon, nápisová deska, časoměr, přesýpací hodiny a specifické emblémy. Zdroje z dodaného balíku převedeny bezeztrátově do WebP (~1,3 MB dohromady). Žádné vypálené údaje ani obrázek scény.

| Prvek | Musca | Aranea |
| --- | --- | --- |
| Levý medailon | Směr skutečně detekovaného pohybu, klid pokud žádný signál | Nejsilnější skutečné chvění, směr i síla; pavučinová kresba |
| Střed | Malovaný emblém mouchy | Emblém mláděte / matky |
| Vpravo | Skutečná výška v metrech a let/podlaha/stěna/strop | Povrch, u matky stav použití sítě; při zavěšení Na vlákně |
| Společné | Zbývající sekundy (z existujícího MUSCA_SECONDS), skutečné HP, kompas a akce | Stejný střed a typografie |

- Desktop: široký spodní panel mezi dvěma medailony, horní ornament s kompasem, zorné pole ponecháno volné.
- Mobil / krátké okno: panel nahoře v okně scény, malé emblémy, dvě zhuštěné senzorové hodnoty a tlačítka min. 44 CSS px. Klávesové popisky schované. Pohyb a rozhlížení po neinteraktivní ploše fungují stejně jako předtím. Spodní joystick i menu jednou rukou zůstávají.
- Layout se odvíjí od rozměru viewportu přes CSS container queries; nikoli podle značky zařízení nebo pouze podle šířky obrazovky. Bez nové animované 3D geometrie, render targetu či postprocess shadery.
- Přístupnost: skutečná tlačítka a stav disabled/pressed, život jako ARIA meter, směr senzorů jako status, dekorace bez interakce, žádné automatické blikání.

## Napojení pro kodéra
- `DungeonViewport.tsx`: pouze doplnění identifikace pilotního hostitele do stávajících snapshotů a scoped data atributů. Bez změny handlerů. Pouze při pilotním převtělení a návratu se resize framebufferu provede na startu dalšího vykreslovacího snímku.
- `MuscaHud.tsx`, `AraneaHud.tsx`: nová větev pouze pro `cellaTheme`; původní UI jinak zachováno.
- `CellaBestiaryHud.tsx` / `.css`: společný renderer a responzivní pravidla; `cellaBestiaryScope.ts`: izolace pilotu.
- `src/assets/subterraneum/ui/bestiarium/`: osm průhledných výřezů.
- `CellaBestiaryHud.test.tsx`: čtyři cílené regresní testy (scope, Musca, Aranea, responsive kontrakt).

## Akceptační test na zařízení
- Desktop: Musca Y, Space/X, G, Y; Aranea Shift+Y, G, Y. Panel, kompas, HP a sekundy odpovídají aktuálnímu stavu.
- V Aranea ve vývojovém běhu `?araneaDev=1` lze ověřit i F a R (stávající druhý stupeň). Vrstvy chvění a visícího vlákna zůstaly zachovány.
- Mobil portrait a landscape: převtělit se stávajícím tlačítkem, přichytit/odpoutat, vrátit se; joystick i 1 ruka zůstanou dostupné. Během převtělení zkusit otočit zařízení, nezakrývat herní svět neprůhlednou plochou.
- Ověřit, že bežné lidské UI po návratu či vypršení času znovu nastoupí. Ověřit host stejného druhu mimo Cellu — staré UI.
- Fyzické zařízení (např. RAZR): prověřit bezpečné okraje, čitelnost na slunci, velikost akčních tlačítek a hratelnost prsty.

## Výsledek QA na tomto základu
- Node 22.24.0: `npm run check` dokončen, lint OK, cílené 4/4 testy, produkční build OK. Vite hlásí upozornění na velikost existujícího velkého JS chunku, nikoli chybu buildu.
- Ve skutečné aplikaci v automatizovaném Chromium: vstup a návrat Musca 1280×720, Aranea 1280×720 včetně F → matka, Musca 390×844 dotykem (dual), Aranea 844×390 dotykem (onehand). Scoped panel i obnovení původního UI ověřeny.
- Finální kompaktní layout (včetně pěti akcí zavěšené matky) ověřen v Chromium na 844×390, 667×320, 390×844 a 320×620: všechny akce uvnitř okna, bez přetékání textu a s výškou 44 px.
- Softwarový WebGL je pomalejší než reálné GPU; na snímcích při proměně může být ještě předchozí obraz nebo prázdný buffer. Resize pilotního HUDu je proto synchronizovaný s dalším herním snímkem. Nezaměňovat UI test s měřením FPS/ověřením letu a fyziky na zařízení. Na fyzickém RAZR dosud netestováno.
