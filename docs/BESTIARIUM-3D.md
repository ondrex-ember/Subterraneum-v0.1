# Bestiarium 3D – aktualizace modelů, pohybu, zvuku

Výchozí veřejná revize: `7af96dfc932488ad59dfafd4e500f23b0eee8b6b`.
Balíček obsahuje pouze změněné či nové soubory. Číslo 7.13 je označení balíčku, nikoliv změna herního formátu uložení.

## Co přibylo
- Osm jeskynních modelů: podzemní pes, velká krysa, velký had, velká ropucha, kopáč, přízrak horníka, ohnivý strážce a jeho varianta podle Oldovy kresby. Texturované objemy, článkované končetiny, čelisti, ocas, pohyb a útoky. Původní ilustrace zůstávají nezměněny jako zdroj pixelů a bezpečná náhradní grafika.
- Vlk, Vít, přízrak a oba pavouci používají i průběžnou animaci pro real-time pohyb. Krok či změna orientace vyvolává kontakt s terénem, nikoli jen posun celého modelu.
- Dekorativní krysy, žáby, hadi, pavouci, brouci a stonožky mají instancované 3D objemy a animované části. Netopýři mají ponechanou stávající animaci křídel; světlušky zůstávají světelnými sprity. Generační kotvy, sběr a kolize jsou beze změn.
- Vlk má nové kňučení při zlomení morálky, pes jemně odlišnou variantu. Ostatní druhy používají své stávající bolestivé zvuky s individuální variantou pro ústup. Ústup již nepřehrává pád mrtvoly. V real-time souboji zablokovaný či minutý úder zachovává zvuk námahy a pohybu.
- Pro modely se zachovává existující editor: vybírá již existující typy nepřátel, které renderer zobrazí v 3D bez změny mapových dat. Nezměněny jsou pravidla, generátor, AI, loot a saves.

## Nasazení
Rozbal ZIP přímo do kořene repozitáře a přepiš soubory. Alternativně v kořeni použij `git apply --check cesta-k-souboru.patch` a následně `git apply cesta-k-souboru.patch`. Použij pouze jednu metodu. Pokud mezitím proběhla další úprava některého z těchto souborů, zkontroluj diff a začleň změny jednotlivě.

## Ověření
- `npm run lint`: OK.
- `node --import tsx --test $(find src -name '*.test.ts' -print)`: 337/337 OK (Linux shell).
- `npm run build`: OK (Vite hlásí stávající upozornění na velikost balíčku).
- Geometrie osmi nových aktérů ověřena offline 3D renderem z jejich skutečných herních modelů. Nejde o screenshot ze hry. WebGL herní scénu v této relaci nebylo možné živě spustit.

## Kontrola ve hře
1. Sleduj vlka při přibližování, otáčení i útoku v reálném čase a v tahovém režimu.
2. Vyzkoušej jeho ústup po zranění; neměla by se objevit animace mrtvého těla ani zvuk jeho pádu.
3. Projdi jeskyní s loučí i bez louče, zkontroluj čitelnost velkých nepřátel a drobných krys/žab/hadů.
4. V editoru vyzkoušej existující typy nepřátel a obě varianty ohnivého strážce při jejich obvyklé konfiguraci.
5. Poslechni hlasitost kroků za rohem, ústupu, zásahu, minutí a blokace. Změř mobilní FPS v hustém chunku.
