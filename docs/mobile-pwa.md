# Subterraneum — mobilní ovládání a PWA v0.1

Základ: **main 18a48e225d8ce7a65ce5b6290459c7f9a1b29943** (30. 12. 2026).
Zásah je určen pro tuto verzi; necommitoval jsem ani nepushoval nic na GitHub.

## Aplikace změn

Nejbezpečnější je patch, nikoli přepsání celého App.tsx/DungeonViewport.tsx.
V kořeni stávajícího repozitáře, s čistým pracovním stromem nebo po záloze:

```powershell
git status --short
git apply --check "C:\cesta\Subterraneum_Mobile_PWA_v0.1.patch"
git apply "C:\cesta\Subterraneum_Mobile_PWA_v0.1.patch"
git diff --stat
npm run lint
npx tsx --test src/game/touchInput.test.ts src/game/pwa.test.ts src/game/freeLook.test.ts
npm run build
npm run preview -- --host 0.0.0.0
```

Pokud kontrola patche nepřejde, NEPŘEPISOVAT celé soubory: zkontrolovat změny od uvedeného commitu, případně provést ruční merge. Patch obsahuje i binární PNG 192×192, takže nepoužívat textové kopírování patche přes chat. Adresář `source/` v ZIP je záloha dotčených souborů pro přesný základ; nelít do rozpracovaného repozitáře naslepo.

Pro test z telefonu nestačí běžné HTTP na adrese počítače v LAN — service worker potřebuje HTTPS (localhost je výjimka pouze na zařízení, kde server běží). Po build/deploy na HTTPS podadresář použít existující adresu hry. V Chrome Android nabídka **Instalovat aplikaci / Přidat na plochu**; v Safari iOS **Sdílet → Přidat na plochu**. Orientace landscape je požadavek manifestu, ne záruka zamknutí na každém iOS zařízení. Hra v prohlížeči nadále podporuje portrait.

## Ovládání

- Čisté JS/TS, žádná knihovna joysticku a žádné umělé keydown události.
- Levá polovina dostupného skutečného WebGL viewportu: plovoucí kruhový joystick, střed na místě prvního dotyku, poloměr nejvýše 52 CSS px (menší scény 32–52 px), radiální mrtvá zóna 16 %, analogový vektor forward/strafe -1 až 1.
- Pravá polovina: okamžitý touch-drag (yaw/pitch), ne další joystick. Citlivost i invertY se přebírají z nastavení myši. Role se drží podle PointerEvent.pointerId až do uvolnění a při přejetí hranice se nikdy nemění.
- Akce / Skok (v boji úskok, ve vodě ponor) / Vak v pravé dolní části scény nad existujícím RT dockem.
- Štít v původním RT doku dostává dotykovou pointer capture a cancel/lostpointercapture; rychlý úder a střelecké prvky v původním HUD zůstávají.
- WASD, šipky, pointer lock, krokový režim, navigační tlačítka, interakce se schodišti a kolize zůstávají napojené na původní logiku.
- V pauze → ovládání lze joystick vypnout. Hodnota se přidává do existujícího úložiště nastavení, nikoli do struktury uložené výpravy.
- Pokud hráč používá klávesy zároveň s joystickem, nenulový klávesový vstup má přednost; hodnoty se nesčítají.

## Technické propojení

```text
Pointer Events (2 ID) → TouchInput (ref, bez React renderu při pohybu)
                     ├→ movementAxes → frame loop → stepFree3DPosition
                     │  ↳ původní kolize, pukliny, plavání, tělo, zvuk, schody
                     └→ deltaX/deltaY → freePoseRef (yaw/pitch + sway)
```

Vektor se použije i pro směr skoku/úskoku. Nevytváří se alternativní fyzika ani nové herní akce. Kruh je HTML/CSS absolutně v rámci viewportu, nikoli absolutní vrstva přes celé zařízení; díky tomu neloví dotyky na inventáři či na ostatních HUD panelech. Hit-testuje jen WebGL mount; samotná grafika joysticku má pointer-events:none. Při blur, visibilitychange, změně rozměrů scény, změně patra nebo zablokování ovládání se stav vynuluje a capture uvolní. Nativní scroll knih a panelů zůstává aktivní.

## PWA

Vite v projektu má base:'./', takže manifest, scope, start_url a registrace SW jsou relativní. Použita existující ikona 512 z repo a její technicky zmenšená 192 verze. Registrace jen v produkčním buildu a jako top-level stránka; ne v dev režimu, editoru ani iframe. Žádné cizí balíčky. Worker síťově načítá pouze samostatný herní dokument, při výpadku nabídne offline informaci, ne starý engine. Nepřebírá editor, POST, assety, URL s parametry (včetně Scriptorium linku), ani nemanipuluje se save stavem.

**Tato verze není plně offline hratelná.** Offline cache velkého množství modelů, zvuků, textur a chunků musí být samostatná další fáze s rozpočtem storage a atomickým verzováním. Také Gamepad API zůstává další fází; implementace joysticku na ně má čistý vstupní bod (MoveAxes).

## Ověření

V prostředí asistenta:
- 6/6 samostatných testů (dotykový vektor, deadzone, síla, multi-touch vlastnictví, crossing, reset, klávesová priorita; manifest+ikony, scope a offline reakce SW v simulaci).
- node --check public/sw.js.
- git diff --check, git apply --check a porovnání aplikovaného patche s vytvořenými soubory.
- Zkontrolovány Git blob SHA dotčených originálů proti aktuálnímu main.

**Neověřeno:** kompletní Vite build/TypeScript lint, běh celé hry ani skutečný telefon. V pracovním prostředí nebyl celý repo klon se závislostmi a pokus o Chromium smoke test skončil chybějící binárkou prohlížeče. Výše uvedené příkazy a následující checklist před nasazením jsou tedy povinné.

### QA na zařízení
- [ ] Android Chrome: landscape a portrait, levý palec jde, pravý současně otáčí kamerou; zdvih každého zvlášť; diagonála a poloviční rychlost.
- [ ] iOS Safari / instalovaná PWA: stejné testy, výřez, home indicator; žádný pull-to-refresh ve scéně.
- [ ] Při držení pohybu kliknout Skok; otestovat úskok, vodu, schody (včetně věže), pukliny a sedátka. Porovnat s klávesnicí.
- [ ] Během chůze otevřít Vak, přepnout režim, zamknout telefon, otočit zařízení, přejít mezi patry; po návratu nesmí sám pokračovat pohyb.
- [ ] Štít: podržet prstem, táhnout a zvednout mimo tlačítko / zrušit dotyk. Rychlý útok a kočka zůstávají ovladatelní.
- [ ] V kompaktním i klasickém HUD zkontrolovat čitelnost na 390×844, 844×390 a malém landscape, přístup k mapě a knize. Zkontrolovat rozložení v nejdelším kontextovém promptu.
- [ ] Desktop myš + klávesnice, pointer lock, klasický/tahový režim; stávající save/restore a Scriptorium launch/result.
- [ ] HTTPS produkční URL podadresáře: manifest v DevTools, obě ikony, service worker scope, instalace, start z plochy.
- [ ] Offline start: jen informační obrazovka, po připojení načíst znovu, uložené hry zachované.
