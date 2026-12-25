# Scriptorium · Subterraneum — Nocturna v0.7 · Sonus
## Revize audio systému a plán rozšíření

**Rozsah:** samotný zvukový design, audio engine, mixáž a budoucí hudební integrace. Výchozí verze Nocturna v0.6. Zachovány herní pravidla, mapy, grafické assety, 3D viewport a ovládání. Audio není nositelem herního stavu; jeho selhání nesmí ovlivnit pravidla ani postup.

### 1. Audit původní verze

| Původní stav | Změna ve v0.7 |
|---|---|
| Kořist hrála vzestupné tóny, tajemství zvonilo; postupka hrála souzvuk. | Vypuštěno. Jen šustění a prohledávání předmětů, pohyb kamene a skutečný úder. XP, mince, úrovně, výhra ani úspěšný hod nemají odměnové audio. |
| Štít hrál dva umělé tóny, obvaz sdílel původní bonusový zvuk. Dým používal combový zvuk. | Pohyb a náraz štítu, látka, krátké syčení dýmu a kašel. |
| Kroky, zbraně, hradla a prostředí převážně generované oscilátory a šumem za běhu. | Samostatné zvukové vzorky se střídáním kroku a drobnou variací tempa; žádné audio oscilátory ve hře. |
| Umělý basový drone, tlukot srdce, falešné zvířecí tóny a náhodné zvony. | Odstraněny; povrchový háj, sklep, krypta a hořící pochodeň mají vlastní přírodní atmosféru. |
| Sdílený efekt místnosti také na atmosféře, závislost tónu celého mixu na klidu postavy. | Přírodní atmosféra je samostatná. Foley a bytosti posílají část signálu do dvou prostorových dozvuků. Venku je tento send vypnutý. |
| Zvukové efekty vyvolávané uvnitř React state updaterů, riziko opakování. | Události se odvodí čistou funkcí z předchozího a potvrzeného nového stavu; bez mutace pravidel. |
| Některé odmítnuté akce mohly hrát útok, příchod k protivníkovi nemusel hrát nic. | Odmítnuté bojové akce a neprovedené akce bez nového stavu/logu nevydají úder. Přiblížení i přímý kontakt s protivníkem mají vlastní cue. |
| Nepřítel neměl samostatnou zvukovou reakci. | Zvuk navázaný na skutečně provedený protiútok; fyzický úder do štítu nebo zásah, ztěžklý dech, zavrčení, pád. |
| Pozdní efekty přes setTimeout, problematické rušení při pauze a přechodu mezi patry. | Naplánování na audio hodinách, generační tokeny ruší zastaralé požadavky, jednotlivé uzly se po skončení odpojí. |
| Start spouštěl zvuk zapálení pochodně i bez nové pochodně; jednoduché mute. | Zapálení pouze při spotřebě reálné pochodně; při zhasnutí krátký zvuk, praskání končí. Pět nastavitelných hlasitostí s uložením. |

### 2. Zvuková banka

Nové originální, generované foley a ambience (nejde o terénní nahrávky). Hotové WAV jsou lokální součástí herního buildu. Žádné stockové skladby, žádné externě stahované audio.

| Skupina | Počet | Obsah |
|---|---:|---|
| Pohyb | 9 | Tři kroky na kameni, tři na hlíně/listí, tři v mělké vodě |
| Předměty a mechanismy | 9 | Mříž, kamenný blok, prohledávání, otočení/oděr boty, křída, obvaz, zapálení, poklop, zamčená mříž |
| Boj a bytosti | 8 | Švih a zásah cepu, švih a zásah dýky, zvednutí a úder štítu, vlk, dech |
| Drobné fyzické efekty | 6 | Dým, kašel, zhasnutí, pád, lehké naražení botou, šustnutí |
| Prostředí | 4 | Starý sklep, vlhká krypta, venkovní háj, praskání louče |
| **Celkem** | **36** | **32 jednorázových zvuků + 4 smyčky** |

Zdrojové zvukové pásy jsou v `audio-reference/raw`; zpracování je reprodukovatelné skriptem `prepare_samples.py`. Rozdělení podle událostí, odstranění hlubokého rumblu pod 45 Hz, tiché okraje, jemné náběhy a konce, úrovně podle charakteru zvuku, smyčky s překrytím švu. Runtime: jednorázové zvuky 32 kHz mono PCM16, environment 24 kHz stereo PCM16, dohromady přibližně 5,3 MiB. Délka environmentálních smyček cca 10–11 s. Přesná měření jsou v `audio-reference/sample-analysis.json`. Nejvyšší měřený peak zdrojových klipů je -2,38 dBFS. Všechny klipy byly validovány jako neprázdné PCM, žádný není clippingový.

### 3. Web Audio API — architektura

```text
Katalog + čisté herní audio události
               |
         SampleBank
       fetch + decodeAudioData + cache
               |
       AudioBufferSourceNode
      + gain envelope, variace kroku
       + position / stereo pan
               |
        +------+------+-----------+-------+
        |      |      |           |       |
      Foley  Bytosti  Prostředí   Hudba   |
        |      |         |         |      |
        +------+         |         |      |
          | |            |         |      |
          | +-> prostorový send / ConvolverNode
          |              |         |      |
          +--------------+---------+------+
                         |
                       Master
                         |
                  brána pauzy / viditelnosti
                         |
                DynamicsCompressorNode
                         |
                    AnalyserNode
                         |
                    reproduktory
```

- Jeden `AudioContext` aktivovaný skutečným gestem v prohlížeči.
- `PannerNode` v režimu HRTF a inverzní vzdálenost, pozice v mapových souřadnicích; listener sleduje směr hráče. Družina v místním stereo poli.
- Sklep a krypta používají odlišné modelované impulsní odezvy (cca 1,05 a 1,9 s); nejde o měřenou akustiku skutečných prostor. Přechody mezi místnostmi jsou plynulé.
- Souběžné dekódování omezeno na čtyři pracovníky; jednorázová polyfonie limitována na 22 aktivních hlasů, smyčky nezanikají kvůli jednorázovému zvuku.
- Pauza, skrytá karta, ztlumení a restart ruší neaktuální zvukové požadavky a ukončují smyčky. Při návratu se vrací odpovídající atmosféra.
- Mixáž (Esc → Zvuk): master 78 %, foley 80 %, prostředí 62 %, bytosti 72 %, hudba 45 %. Nezávislé nastavení lokálně uložené v prohlížeči. M = mute.
- Diagnostika z URL `?audioDebug=1`, v konzoli `window.__subterraneumAudioDiagnostics()`. Počet dekódovaných vzorků, kontext, aktuální smyčky, poslední fyzické události, počet hlasů, peak a RMS.

### 4. Připraveno pro budoucí skladbu

Hudba se v této verzi **záměrně nehraje**, ani při vítězství nebo combu. Samostatnou skladbu lze doplnit v jediném místě: `src/game/audio/score.ts`. Import vlastního nebo oprávněně poskytnutého souboru pomocí Vite URL a přiřazení k prostředí:

```ts
import type { MusicScore } from './catalog';
import cellarTrack from '../../assets/subterraneum/music/cellar.ogg?url';

export const NOCTURNA_SCORE: MusicScore = {
  cellar: [{id:'cellar-theme',url:cellarTrack,gain:0.65}],
};
```

Volitelné scény `grove`, `cellar`, `crypt`, `combat`. Jedna scéna má až čtyři nezávislé vrstvy (stems) s volitelným začátkem a koncem smyčky v sekundách. Při shodném ID a URL zůstane zvuk kontinuální. Přechod do jiné lokality nebo boje používá crossfade; hudba je oddělena od prostorového dozvuku. Tento příklad je rozhraní, odkazovaný hudební soubor zatím neexistuje.

**Další rozšíření po dodání skladby:**
1. Návrh vlastní střídmé kompozice pro Moravu roku 1465, ticho jako výchozí stav; klidné vrstvy místo fanfár.
2. Hudební metadata: tempo, takt, fráze, společná hudební časová osa. Stems zatím nejsou synchronizovány na úrovni jednotlivých taktů; před použitím skutečné vícevrstvé skladby doplnit preloading a společný čas startu.
3. Jemné zóny místních akustických zdrojů (kapání, průvan, svíce, tekoucí voda); stávající HRTF dovoluje pozici, zatím nemodeluje zakrytí stěnou ani šíření přes dveře.
4. Samostatné prostorové úrovně podle vzdálenosti, mokrého povrchu, otevřených dveří a geomet­rie sálu; případně AudioWorklet pro pokročilé měření.
5. Poslech a doladění dynamiky na běžných sluchátkách, reproduktorech a mobilu, včetně Safari/iOS.

### 5. Kontrola a omezení

- TypeScript a produkční Vite sestavení: v pořádku. Vite hlásí upozornění na velikost JS bundlu, což je očekávaný kompromis samostatného buildu s integrovanými texturami a WAV. 
- 35 automatických testů, bez selhání, včetně nových 11 testů pro zvukovou banku, mapování fyzických akcí, ticho u nepovolených akcí, nastavení a reakce nepřítele.
- Herní soubory engine.ts, dungeonData.ts, types.ts a renderer25d.ts jsou ve v0.7 byte po bytu shodné s Nocturna v0.6. Vizuální materiály a sprity nejsou změněny.
- Headless Chromium přes skutečný lokální Python server: 36/36 WAV dekódováno; nulová selhání lokálních souborů, JS a WebGL, měřený digitální audio signál. Celý průchod třemi lokacemi, boji, vítězstvím, restartem a vyhasnutím a opětovným zapálením pochodně. Mixáž, pauza, mute, uložení hlasitosti a mobilní rozměry ověřeny.
- Poznámka: při blokování externích odkazů pro offline test se objevilo upozornění na nedostupný externí prostředek (font z předchozí verze). Lokální hra fungovala bez jakéhokoli stahování WAV nebo PNG.
- Zatím neproběhlo subjektivní poslechové hodnocení na reálných reproduktorech ani na fyzickém zařízení s Windows/iOS/Android. Vzorky byly kontrolovány měřením, dekódováním a analyzérem; přirozenost a poměr hlasitostí je potřeba finálně potvrdit sluchem. Ne všechny efekty jsou fyzicky unikátní pro každý materiál či druh boje.
- Propojení se Scriptoriem a Chroniconem je jako dříve věcí další vývojové etapy. Hudební mix je připraven, ale žádný nový soundtrack není součástí této verze.
