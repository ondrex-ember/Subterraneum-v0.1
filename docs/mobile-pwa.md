# Subterraneum — mobilní ovládání a PWA v0.2 (RAZR)

**Integrační základ:** main `b0dd4a0a9da2997d33ee31c202ec0ebd400f8c1e` z 30. 12. 2026.
Navazuje na v0.1, která už je v repo. Nic nebylo commitováno ani pushováno.

## Co se mění

- Manifest v0.1 vyžadoval `orientation: landscape`. Nově `orientation: any`, `display: standalone` bez vynuceného fullscreen. Portrait a landscape se řídí orientací zařízení; hra podporuje obě.
- Rozpoznání dotyku využije any-pointer/primary pointer, maxTouchPoints, rozměry a instalovaný režim. První skutečný dotyk funguje jako další detekce i na hybridním zařízení.
- **Dvě ruce:** viditelný neaktivní kruh Pohyb vlevo. Po dotyku levé půlky scény (nebo kruhu) se střed přesune pod palec; pravá půlka je touch-drag kamery. Po uvolnění se kruh vrátí na původní místo. Akce, Skok, Vak, Úder, Boj a 1 ruka jsou na pravé straně. Boj rozbalí původní RT panel, který je na dotykovém zařízení ve výchozím stavu složený, aby nepřekrýval 3D okno. Na malém portrait se skryje duplicitní krokový D-pad, ne ostatní nástroje.
- V klasickém mřížkovém režimu / při vypnutých dotycích je viditelné **3D · dotyk**, které zapne free3d a dotykový vstup, ale zachovává aktuální bojový model. V nastavení lze vše vrátit na původní ovládání.
- **1 ruka (experiment):** tlačítko v normálním mobilním režimu nebo Pauza → Ovládání. Stávající dock, boční vysouvací panely, běžná lišta a RT bojové ovladače zmizí, ale kontextové akce a varování zůstávají. V klidu zůstává jediná nabídka ••• dole uprostřed. Během pohybu je viditelný plovoucí kruh.
- Spodních 46 % aktuálního viewportu v režimu 1 ruka slouží pro analogovou chůzi vpřed/vzad a otáčení kolem svislé osy současně. Nad touto oblastí tažení řídí kameru yaw/pitch; krátké klepnutí (do 250 ms, maximální odchylka 9 px) provede kontextovou akci. Druhý prst se v 1 ruka ignoruje. Pohyb do strany v tomto režimu je nahrazen otáčením; pro strafe lze přepnout na 2 ruce.
- Menu •••: Akce, Skok, rychlý Úder, Vak, Pauza, Plný HUD / Skrýt HUD, 2 ruce. Plný HUD dočasně vrátí všechny původní funkce (štít, styl boje, kouzla, mapu, tempo, louč atd.) bez vypnutí režimu jednou rukou. Skok nebo úskok ze samostatného menu používá běžný výchozí směr enginu. Běžné modal/pauza, grid nebo tahový střet obnovují standardní HUD automaticky.
- Při změně orientace, rozměru viewportu, pauze, otevření inventáře, změně režimu a přechodu mezi patry se analogový vstup vynuluje, uvolní se příslušná pointer capture. Nezůstává viset chůze ani otáčení.

## Nasazení

Ve stávajícím repozitáři nejdřív zkontrolovat změny, pak aplikovat patch:

```powershell
git status --short
git apply --check "C:\cesta\Subterraneum_Mobile_PWA_v0.2.patch"
git apply "C:\cesta\Subterraneum_Mobile_PWA_v0.2.patch"
npm run lint
npx tsx --test src/game/touchInput.test.ts src/game/pwa.test.ts src/game/freeLook.test.ts
npm run build
npm run preview -- --host 0.0.0.0
```

Pokud check patche nepřejde, NEPŘEPISOVAT rozpracované soubory; provést ruční merge. Adresář `source/` v ZIP obsahuje pouze změněné zdrojové soubory pro uvedený základ, jako pomoc při merge.

Deploynout produkční build na stávající HTTPS URL. Na RAZRu nejdřív otevřít URL v Chrome a ověřit, že nové UI ukazuje kruh Pohyb a tlačítko 1 ruka. Android může stávající instalovanou PWA/WebAPK aktualizovat s odstupem. Pokud po novém nasazení stále startuje v landscape, nejdříve exportovat/zálohovat uloženou výpravu, poté odstranit **jen instalovanou PWA** a znovu ji přidat z aktualizované stránky; nevymazávat data webu ani Chrome. Ověřit, že není systémová orientace zařízení zamknutá. Změnu orientace manifestu může OS interpretovat různě.

PWA zůstává online-first; service worker, uložené výpravy a Scriptorium link jsou beze změny. Bluetooth gamepad není součástí tohoto testu.

## Rozhraní vstupu

```
Pointer IDs → TouchInput (role, radius, deadzone)
  dual:    forward + strafe → existující stepFree3DPosition
  onehand: forward + turnYaw → existující krok a yaw ve frame loop
  look:    delta → stejný yaw/pitch a sway jako v0.1
```

Žádná druhá fyzika, syntetické stisky WASD, ani knihovna třetí strany. Existující klávesový vstup zůstává. Režim se ukládá jen do nastavení ovládání (touchLayout), nikoliv do save formátu hry.

## QA (fyzický RAZR)

- [ ] Po nasazení otevřít v prohlížeči a z plochy: portrait, landscape, otočit zpět; otevřený i složený displej podle možností zařízení.
- [ ] Free3D: v obou orientacích je bez doteku vidět kruh Pohyb; dotknout se jej i libovolného místa v levé půlce scény.
- [ ] Levý pohyb + pravé rozhlížení současně; nezamění se po přejetí hranice. Zvednutí každého prstu zvlášť. Akce/Skok/Vak/Úder/Boj jsou dostupné, Boj obnoví původní schopnosti.
- [ ] V grid režimu / vypnutých dotycích ověřit tlačítko 3D · dotyk.
- [ ] 1 ruka: zmizí běžný HUD, zůstane •••. Spodní část pohyb a otáčení současně; nad ní tažení pohledu a krátké klepnutí. Nepohybuje se po uvolnění.
- [ ] Nabídka: otevřít Vak, Pauzu, Plný HUD, Skrýt HUD, 2 ruce. Přístup ke štítu a kouzlům ve full HUD; v podobě kočky zůstane dostupný návrat.
- [ ] Při držení pohybu otočit telefon, přepnout režim, otevřít modal; po návratu nesmí pokračovat žádný starý vstup.
- [ ] U testovacích dveří, schodů, puklin, plavání a souboje srovnat se stávajícím WASD. Kontrola Scriptorium link a uložených výprav.
- [ ] Desktop myš/klávesnice + pointer lock a tahový režim beze změny.

## Ověření v tomto prostředí

- 10/10 testů samostatných modulů (přidané scénáře pro foldable detekci, one-hand chůzi/yaw, odmítnutí druhého prstu, tap vs drag, reset a přechod zpět do dual).
- Manifest testuje any orientation, standalone, oba skutečné rozměry ikon a beze změny online-first chování workeru.
- Git blob SHA výchozích dotčených souborů odpovídají výše uvedenému commitu; patch se dá ověřit a aplikovat.
- **Neověřeno:** kompletní TypeScript lint/Vite build, skutečné vizuální rozložení v celé hře a fyzický RAZR; toto je podklad pro další test na zařízení.
