# Vlastní poznámky v Deníku (golden)

**Stav: golden od 31. 12. 2026.**

Hráč si v Deníku (záložka **Poznámky**) zapisuje vlastní text. K zápisu se sám přidá místo, počet kroků a čas.

## Pravidla

- Poznámky patří hráči, ne výpravě: nová výprava ani smrt je nemažou.
- Leží ve vlastním klíči `subterraneum_notes_v1`, mimo uloženou hru. Vadná poznámka nikdy nestojí hráče save.
- Co nejde přečíst, se před přepsáním odloží do `subterraneum_notes_v1_necitelne`.
- V souboru uložené hry cestují jako volitelné pole `notes`. Načtení je **přidá** k existujícím, nic nepřepíše.
- Nejvýš 200 poznámek po 2000 znacích.
- Písmena psaná do pole nejsou herní povely; Esc dál zavírá Deník.

## Kde to žije

| Co | Místo |
|---|---|
| Data | `src/game/notes.ts` |
| Stránka | `src/components/journal/NotesPage.tsx` |
| Vzhled | `.jr-note-*` v `src/components/Journal.css` |
| Přenos souborem | `src/game/saveFile.ts` |
| Hlídač | `src/game/notes.test.ts` |
