# Scriptorium · Subterraneum — Nocturna v0.7 / Sonus

Samostatné pokračování poslední grafické verze Nocturna v0.6. Tato revize se týká zvuku; mapy, pravidla, obsah, výtvarné assety a 3D renderer zůstávají stejné.

## Spuštění
Rozbal ZIP do nové složky a spusť `START_SUBTERRANEUM.bat` nebo `python START_SUBTERRANEUM.py`. Výchozí URL je http://127.0.0.1:8070/. Případně spustit Python HTTP server ve složce dist. Viz SPUSTENI.txt.
Zvuk je aktivován gestem uživatele. M = mute. Esc → Zvuk = pět hlasitostí. Hudební kanál je zatím bez skladby; nehraje žádná fanfára ani náhradní hudba.

## Vývoj a zvuk
- `src/game/audio.ts` – životní cyklus audio kontextu, prostředí, hlasů a skladby.
- `src/game/audio/catalog.ts` – katalog 30 fyzických událostí / 36 WAV, hlasitost a persistence.
- `src/game/audio/events.ts` – čistá projekce herních událostí.
- `src/game/audio/mixer.ts` – prostorová akustika, čtyři sběrnice, master, komprese a analýza.
- `src/game/audio/bank.ts` – načítání lokálních WAV a omezená souběžnost dekódování.
- `src/game/audio/score.ts` – prázdná konfigurace budoucí vlastní skladby.
- `audio-reference/raw/` – původní generované realistické zvukové pásy, z nichž byly segmenty zpracovány.
- `audio-reference/prepare_samples.py` – reprodukovatelný střih, resampling, úprava úrovní a švů (NumPy, SciPy).
- `audio-reference/sample-analysis.json` – délka, formát, měřené úrovně a další informace o každém souboru.

`npm ci`, `npm run dev`, `npm run lint`, `npm run build`, `node --import tsx --test src/game/*.test.ts`.

Podrobný audit a plán rozšíření: AUDIT_AUDIO_v0.7.md.
