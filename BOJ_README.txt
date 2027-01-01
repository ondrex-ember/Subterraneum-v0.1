SUBTERRANEUM — BOJ / QUINQUE MODI v1.0
=====================================
Výchozí veřejný main: 53994bb9a46d9cccef0738e24b62d4bef9bd2e6d (foculus maior)
Repozitář: https://github.com/ondrex-ember/Subterraneum-v0.1/

INSTALACE (pouze jeden z postupů):
1) ZIP: rozbal do kořene lokálního repozitáře, aby složka src/ splynula se stávající src/.
   Nahraď jen soubory v tomto balíku. BOJ_README.txt není potřeba pro běh hry.
   Pokud máš vlastní rozpracované změny, nejprve je zálohuj a sjednoť diff.
2) PATCH v kořeni repozitáře:
   git apply --check Subterraneum_BOJ_5Smeru_v1.0.patch
   git apply Subterraneum_BOJ_5Smeru_v1.0.patch
   Pokud první příkaz selže (jiný main či rozpracovaná změna), patch nevnucuj.
3) Node 22: npm ci (pokud chybí node_modules), npm run check a npm run dev.
   Není třeba měnit save ani ručně registrovat nové assety. Nic necommitováno/pushováno.

OVLÁDÁNÍ — v režimu RT 3D:
- Rychlý pohyb myši mění čtyři okrajové postoje; drobný pohyb zachová vybraný postoj.
- Kolečko přepíná všech pět směrů. Klik do scény zamkne myš, Esc odemkne.
- 1: sek zprava, 2: sek shora, 3: výpad, Shift+1: sek zleva, Shift+2: spodní sek.
- LMB nebo J: drž pro rozmach, pusť pro útok. MMB (zamčená myš): rychlý výpad.
- RMB: kryt štítem, nebo zbraní bez štítu; načasovaný kryt rozhodí protivníka.
- Mobil: pět tlačítek ve stávajícím bojovém HUD, stávající dotykový Úder a Kryt.
- Space: úskok, Tab: taktická pauza, G: zbraň ven/dovnitř; Písař 4–7, 0 a další klávesy zachovány.

INTEGRACE:
- src/game/meleeCombat.ts a src/game/melee/MeleeSlashVisuals.ts jsou kopií z přílohy byte za bytem.
- meleeAdapter.ts: převod stávajících předmětů a třímetrového měřítka na kontrakt dodaných modulů.
  Příloha neobsahovala weapons.ts, proto výchozí časování/dosah zbraní jsou integrační profily.
  Výchozí D&D kostky, AC, statistiky, resistence, odměny, audio a morálka zůstávají z původního enginu.
- realtimeCombat.ts: pět směrů, časování, zásah jednou za švih, combo, výdrž, úskok, kryt, efekty.
- engine.ts: násobiče směru a komba, cleave decay, podraz/rozhození, ochrana přátel/klecí, kryt zbraní.
- renderer3d.ts: původní FirstPersonWeapons, voxelové ruce, navržené sekery a halapartny, fyzika řetězu cepu;
  pouze nové RT pózy, camera kick a připojení importované třídy efektů, převod lokálního souřadného systému.
- DungeonViewport.tsx, App.tsx, viewportAnimState.ts: most mezi ovládáním, stavem, vyhodnocením a vykreslením.
- MeleeCombatRose.tsx, RealtimeCombatHud.tsx: pětidílná růžice, rozmach, aktivní směr, kombo, pět postojů.
- Tahový boj a formát GameState/save se nemění. Dočasný bojový stav není ukládán.
- Změna dvou testových asercí odpovídá záměrnému výchozímu postoji slash_right; legacy slash/bash jsou v resolveru zachovány.
- Přidáno pět integrovaných regresních testů pokrývajících volbu směru, časování/kombo, zásahy, kryt a 3D pool bez WebGL.

KONTROLY:
Node 22.24.0, npm run check — typová kontrola, 854/854 testů, 0 selhání, úspěšný produkční build.
Patch aplikován na čisté kopie výchozích souborů: všech 15 výsledných souborů binárně shodných.
SHA-256 převzatých souborů:
meleeCombat.ts: 60aad337e1f6f24188760cc06e64fcf9d03f8460a39c31b56924de4c8192fd18
MeleeSlashVisuals.ts: da859328cd4e572e6a9944095a6b7c03f63100b5672410e2aa8a9e298ad69c19
Node 22.24.0, npm run check:full — typová kontrola, 996/996 testů, 0 selhání, úspěšný produkční build.
Chromium (produkční build, nový profil bez uživatelského save): ověřeno přepínání všech pěti postojů,
klávesa 3, podržení a uvolnění J, růžice při mobilním viewportu 390 × 844; žádná JS chyba.
Poznámky k dalšímu ladění: při 1000 × 650 může původní kontextová výzva [F] částečně překrýt
růžici. Fyzický telefon a finální vyvážení zbraní nebyly ověřeny. Build hlásí stávající výstrahu
o velikosti JS chunků; není to chyba buildu.
Žádný commit, push ani změna uložené hry.
