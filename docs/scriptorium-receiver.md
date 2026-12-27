# Scriptorium ↔ Subterra: bezpečná hranice a návrh příjemce

Stav: Scriptorium výsledek skutečně připisuje (`SubterraneumBridge.js`), vchod je zatím skrytý. Subterra v6 umí archivovat a vyvézt `subterra-expedition-result/1`. Záznam obsahuje číslo výpravy (UUID v samostatné hře), seed, verzi generátoru, výsledek, počet kroků, průlom, stav cíle, inventář a vybavení, životy a dny zranění; čisté změny `items` a `grose` proti výchozímu snapshotu (u starého v5 bez snapshotu null); případně metadata hostem zahájené výpravy. `trust: "unverified-local"` je záměrné. Lokální JSON, localStorage ani postMessage samy o sobě neprokazují pravost; hash JSONu by nezabránil podvržení. Při ztrátě exportu jej lze znovu stáhnout z archivu. Každý skutečný příjemce MUSÍ rozhodovat nezávisle na tom, co klient o sobě tvrdí.

## Zapojení (25. 12. 2026)

Scriptorium otevře dungeon v rámu a vše předá adresou:

`?expedition=<číslo>&seed=<n>&mercenary=<hanus|marik>&tools=<krumpáč>&metallurgia=<0|1>&torches=<0-3>&bread=<0-2>&found=<jedinečné kusy>&gear=<výbava>&scribe=<co z ní má Písař>&player=<životy>,<obrana>,<úroveň>,<XP do dalšího zářezu>&man=<totéž>,<SIL>,<OBR>&life=<vlastnosti Písaře>`

- `torches` a `bread` jsou odečtené ze skladu Scriptoria a nahrazují volné zásoby samostatné hry (3 louče, 2 chleby). Bez `torches` platí volné zásoby.
- `found` jsou jedinečné kusy z dřívějších výprav (`pavise`, `mail_shirt`, `silvered_sword`, `silver_ring`, `scapular`, `worn_iron_pickaxe`). Z těl zmizí, krumpáč v kryptě je označený jako sebraný.
- `gear` je výbava ze skladu Scriptoria, kterou mají oba na sobě od začátku (hráč ji volí v Družině); základní kus na stejném místě zůstává doma. Co je i v `scribe`, má Písař, ostatní žoldnéř. Kus mimo `scribe`, který žoldnéř nosit nemůže (škapulíř), dostane Písař; jinak se kus, který určený nosit nemůže, vynechá. Ve výsledku se neobjeví a Scriptorium je nikdy neodečítá.
- `player` a `man` jsou postavy, jak je vypěstovalo Scriptorium (obrana bez výbavy). S nimi se XP během výpravy jen sčítá, úroveň se nemění a výsledek nese `xp` (získané každým z družiny, i po prohře). Bez nich postavy rostou během výpravy jako v samostatné hře a `xp` je `null`.
- `life` jsou vlastnosti Písaře (`odo`, `duv`, `vul`, `cha`), ke kterým mu život v klášteře přidal 1. Víc než +1 poslat nejde a jiná jména se vynechají.

`scriptoriumLink.ts` z toho složí `applyLinkedLaunch`. Po konci posílá záznam z archivu přes postMessage, dokud Scriptorium nepotvrdí totéž číslo; potvrzení přijme jen z `myscriptorium.cz` a localhostu. Scriptorium připíše výsledek jen k výpravě, kterou má otevřenou, právě jednou, a potvrdí ho až po uložení hry. Dungeon mimo rám nic neposílá. Lístek není podepsaný.

Pravidla výsledku: antimonit 0–2 na výpravu (`scatterAntimony`), při prohře propadají nálezy i nalezené groše.

## Truhlíky (26. 12. 2026)

Zimní zahrada patří Scriptoriu (stavba Herbularius II, `GameState.garden` od 17. záhonu). Dungeon nic nepočítá, jen se ptá:

- `{ type: 'subterraneum:garden', expeditionId, action? }` pošle při načtení, každých 5 sekund a po každé práci. `action` je `{ kind: 'sow' | 'water' | 'harvest', trough: 0-4, herb? }` nebo `{ kind: 'prepare', from }`.
- Scriptorium práci udělá podle svých pravidel (semínka, voda, motyka, výnos) a vrátí `{ type: 'subterraneum:garden', expeditionId, text, garden: { built, troughs: [{ herb, since, grow }], seeds, prep: { done, rags, from } } }`. `since` je začátek růstu v sekundách, u suchého záhonu `null`; `grow` je celá doba růstu v sekundách.
- Proto se po návratu nic nevyrovnává a záhony platí i po prohře nebo vzdané výpravě. Obvaz si Scriptorium pamatuje v otevřené výpravě (`prepared`), dungeon ho dá do batohu jednou, jakmile se to dozví.

## Kočka a truhla (26. 12. 2026)

Stav drží Scriptorium (`GameState.cat.subterra`, `GameState.subterraneum.chest`). Dolů jde adresou, zpět ve výsledku výpravy. Samostatná hra má totéž v `localStorage` pod `subterraneum_home_v1`.

- `catname=<jméno>&coat=<black|brownTabby|greyTabby|gingerTabby>`: kočka adoptovaná ve Scriptoriu. Jde s družinou od začátku.
- `cat=<pouto 0-1000>,<úroveň 1-5>,<playful|hunting|offended|mystic>,<0|1 péče už dnes byla>&scrolls=<svitky>&lore=<přečtené nápisy>&gifts=<dary>`: jen s výzkumem `tech_cura_felium`. Bez něj má kočka jméno a barvu, ale ne Pouto ani kapsu.
- `chest=<místa 0|24|48>&stored=<předmět>.<počet>,…`: truhla ve Foculu. `0` = truhla je pryč, obsah lze jen vybrat. Bez parametru truhla není. O to, co v ní leží z přídělu (3 obvazy, 2 šišky, 2 paklíče), se příděl zmenší.
- Dary: po každých 60 bodech Pouta mezi úrovněmi (160, 220, 340, 400, 460, 640, 700, 760) jeden ze dvou. Seznam je v `catBond.ts` (`CAT_GIFTS`) a stejný v `SubterraneumBridge.CAT_GIFTS`. Vybírá se dole, Scriptorium přijme z každé dvojice nejvýš jeden, a jen když na něj Pouto stačí.
- Výsledek nese `cat: { deed, whisper, care, lore, scrolls, level, gifts }`. Dungeon jen hlásí, co se stalo; body počítá Scriptorium (8 + 6 + 3 + 3, nejvýš 20 za výpravu). Úroveň zvedne, jen když sedí Pouto i svitek.
- Výsledek nese `chest: { <předmět>: <počet> }`, co zůstalo dole. Věci, které Scriptorium zná, jsou i z truhly v `items`.
- Při prohře smí být v `items` přírůstek jen z truhly a z kočičí kapsy (jedno místo za úroveň).
- Vše je nepovinné. Stará a nová verze obou her spolu fungují, jen bez kočky a truhly.

## Původní návrh příjemce

1. Před startem založit záznam `expeditionId: UUID` (unikátní), stav `issued`, ID uložené hry Scriptoria, skutečné ID pronajatého žoldnéře (nikoli laického bratra Havla), skutečný seed/verzi, výchozí výbavu a zavazadlo, snímek povolených odměn a technologie. Zamknout/reservovat zapůjčené předměty, případné náklady a dostupnost postavy. Náklady a povolené částky schválit zvlášť. Pro rozhraní host → Subterra je připravený `applyLinkedLaunch`: přijímá ID lístku, ID společníka, informaci o metalurgii a krumpáč. Není zapojen do žádné neověřené URL. Budoucí transport zvolit po ověření skutečné integrace (stejný origin nebo striktní origin + nonce při postMessage).
2. V příjemci ověřit schéma, velikost payloadu, typy, seznam povolených item ID, celé nezáporné počty, seed/verzi, stav výpravy, shodu lístku se správnou uloženou hrou a společníkem. Nevytvářet lístek zpětně z výsledku. Neznámé nebo již použité ID odmítnout; identický opakovaný import smí zobrazit původní potvrzení, nikdy znovu připsat.
3. Připsat pouze povolenou **čistou změnu**, nikoli celý vyexportovaný batoh ani počáteční vybavení. V samostatné hře (launch=null) nikdy neprovádět automatický připsatelný import. Rozlišit návrat, vítězství, smrt, ústup; politika ztrát/vrácení rezervace a odměn k odsouhlasení. Pro antimonit požadovat `tech_metallurgia_rara` v autoritativním Scriptoriu a případný samostatný povolený nárok, jedinečné kusy vydávat jen přes trvalý ledger; nikdy z náhodného chunku. Použít strop celé výpravy ze snímku lístku.
4. Výsledek, rezervace, kredit/debet zdrojů, ledger unikátů a zranění společníka (uložit pod skutečným ID; zraněný není k dispozici do zotavení) potvrdit v jedné transakci. V lokální implementaci pouze jeden autoritativní snapshot nebo transakce IndexedDB, ne nezávislé klíče, mezi nimiž může hra skončit. Při více záložkách zamykat a znovu načíst stav před potvrzením. Po potvrzení stav `settled` již neměnit.
5. Odpovědět potvrzením `expeditionId` + výsledná transakce. Subterra může výsledek nadále uchovávat pro audit. Při pádu mezi exportem a potvrzením se smí požadavek opakovat (idempotence).

## Hranice důvěry

Pokud bude Scriptorium zcela klientská hra, nelze zabránit úmyslnému ručnímu přepsání lokálních dat. Je možné chránit se před neúmyslným opakováním a ekonomickými chybami; pro skutečně ověřený výsledek je nutná autoritativní simulace nebo validace deterministického protokolu akcí mimo modifikovatelný klient. Lístek či podpis vydaný na serveru autentizuje autorizaci výpravy, nikoli samotné vítězství. Do schválení pravidel bezpečně zobrazovat/exportovat bez automatického kreditu.

## Návrh akceptačních testů příjemce

- Import dvakrát, paralelně ve dvou záložkách, po obnovení prohlížeče: právě jedna transakce.
- Cizí, neexistující nebo upravený lístek a lokální standalone export: žádné zdroje ani změna zranění.
- Nulový / záporný / obrovský počet, neznámé ID předmětu, nesoulad seedu a verze: odmítnout.
- Antimonit bez výzkumu, opakovaný unikát, nadlimitní součet i s dřívějšími částečnými nároky: odmítnout.
- Pád před a po potvrzení: buď žádné změny, nebo kompletní transakce; identické opakování pouze vrátí potvrzení.
- Zranění skutečného žoldnéře nezasáhne Havla vozku; nová výprava respektuje jeho dostupnost.
