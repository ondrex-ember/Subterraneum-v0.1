# PR 0 — výchozí stav (25. 12. 2026)

Testovaný commit: `38eccb667666fd9feedaf385693a4fde450889e7`.

- `npm ci`: OK.
- `npm run lint`: OK (TypeScript).
- `npm run build`: OK (Vite); předem existovalo varování o velikosti velkého JS balíku a `__dirname`.
- `node --import tsx --test src/game/*.test.ts`: 77/77.
- Stávající `sealed_deep` na patře II, (7,7), je navázán na strážce a uzavření původního cíle. Nový průlom proto bude na sousední původní zdi (6,8), vstup z (6,7).
- Aktivní renderer je `renderer3d.ts`; `renderer25d.ts` není cílem tohoto rozšíření.
- v5 ukládal výpravu do localStorage; dokončená hra původní úložiště čistila. Vstup na výstupní žebřík neuzavíral výpravu. Závazek: zachovat v5 a umožnit návrat bez vítězství.
- Statická kořist nepodléhala ekonomice Scriptoria; schválení ekonomiky i zásah do druhého repozitáře jsou mimo tento krok.

Mezitím autor zveřejnil commit `709283407c11b1c46754a98cb4983d78f2a4edaa` (9 souborů). Dodávka je připravena proti tomuto commitu: zachovává `guardian`, výchozí snapshot `startedWith`, čisté změny inventáře včetně nošené výbavy, číslování výprav, zranění po prohře a dvojité potvrzení odchodu. Dříve existující save v6 bez world se migruje se zálohou `subterraneum_expedition_v6_pre_world_backup`. Starý pending result se nesmaže. Automatický wildcard postMessage je záměrně vypnut do schválení příjemce.
