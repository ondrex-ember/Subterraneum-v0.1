# Scriptorium ↔ Subterra: bezpečná hranice a návrh příjemce

Stav: pouze návrh příjemce, nikoli nasazená integrace. Subterra v6 umí archivovat a vyvézt `subterra-expedition-result/1`. Záznam obsahuje číslo výpravy (UUID v samostatné hře), seed, verzi generátoru, výsledek, počet kroků, průlom, stav cíle, inventář a vybavení, životy a dny zranění; čisté změny `items` a `grose` proti výchozímu snapshotu (u starého v5 bez snapshotu null); případně metadata hostem zahájené výpravy. `trust: "unverified-local"` je záměrné. Lokální JSON, localStorage ani postMessage samy o sobě neprokazují pravost; hash JSONu by nezabránil podvržení. Při ztrátě exportu jej lze znovu stáhnout z archivu. Každý skutečný příjemce MUSÍ rozhodovat nezávisle na tom, co klient o sobě tvrdí.

## Skrytý test (zapojeno 25. 12. 2026)

Scriptorium na localhostu otevře dungeon v rámu a adresou předá číslo výpravy, seed, žoldnéře (`hanus`, `marik`), krumpáče ze skladu a `metallurgia`. `scriptoriumLink.ts` z toho složí `applyLinkedLaunch`. Po konci posílá záznam z archivu přes postMessage, dokud Scriptorium nepotvrdí totéž číslo; potvrzení přijme jen z `myscriptorium.cz` a localhostu. Scriptorium výsledek **jen vypíše, nic nepřipisuje**. Dungeon mimo rám nic neposílá. Lístek není podepsaný, pro skutečné připisování platí vše níže.

Pravidla výsledku: antimonit 0–2 na výpravu (`scatterAntimony`), při prohře propadají nálezy i nalezené groše.

## Stavový automat příjemce (budoucí změna Scriptoria)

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
