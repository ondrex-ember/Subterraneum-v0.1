# SUBTERRA – CARSUS v0.1

Výchozí public main: `ba38032` (subterra tonikum). První výtvarná etapa; výhradně dynamické podzemí za Průlomem (patro 3). Hra, generátor a formát uložení zůstávají stejné. Modely nepřátel se nemění.

## Dvě pevné síně
- **Útočiště u světlíku:** šest skupin mechových polštářů, vějířovité kapradiny a listí v okolí dopadu skutečného světla; čtyři svazky geometrických, větvených kořenů ukotvených ve stropu kolem otvoru. Nízké skalní plotny a balvany, skalní rameno a stropní závoj; další nerovná dekorativní římsa v propasti v hloubce cca 5,4 m a suť při dně. Původní lano, průchody, pochozí dno a pád beze změny.
- **Síň ozvěn:** tři drobné sintrové tůňky v kaskádě při severozápadním břehu hlubokého jezírka; jejich voda je skutečná plocha uvnitř objemových kamenných lemů. Vápencová ramena, krápníkové závoje a krápníky u vysokého stropu. Přístup k táboru, plavání, potápění, pramen, schůdky a osvětlené dveře beze změny. Tůňky jsou dekorativní, nevytvářejí další herní zdroj vody.
- Dřívější křížové 2D sprity krápníků a suti nahradily instancované skutečné objemy, se stejnými pozicemi a měřítkem. U nápisu Síně ozvěn jsou místo vysokých špiček nízké kameny.

## Seedy
- V2 běžné biome chunky (dóm, pukliny, štoly, labyrint) vybírají 3–7 kompozic na okrajích chodeb. V mokrých puklinách jsou i drobné skutečně zahloubené kapsy (-0,17 až -0,34 m) s hladinou -0,055 m. Odstraňuje se pouze přesně odpovídající podlahová podplocha 1,5 × 1,5 m. Pohyb zůstává stejný, jde o mělkou dekorativní tůň; nejde o další generovanou propast nebo plavatelný bazén.
- Jednotlivé formace jsou stabilní funkcí seedu, verze a souřadnic; náhodný proud hry se nepoužívá. Mění je jen skutečná změna podkladového terénu, ne křída. U autorských kaplí, táborů, kováren, kostnic a cisteren zůstává původní kompozice. Starý generatorVersion 1 má pouze pevné síně a objemové náhrady dosavadní suti.
- Veškerá skála a voda se vkládají do existujících materiálových skupin chunku; rostliny a kořeny v jediném dalším mesh se sdílenými matnými SILVA texturami. Žádné nové světelné zdroje, žárovky ani samostatný per-object animátor. Limity streamingu se nemění.
- Skutečné náhodné hluboké jámy a vyšší **pochozí** galerie budou další fáze po obecné detekci pádu/lezení a dynamických výškových datech. Nové okrajové skály nejsou samostatné kolizní objekty; nejsou určeny k lezení.

## Kontrola
`npm run lint`, `npm run build`, `node --import tsx --test src/game/world/caveKarst.test.ts src/game/world/caveRelief.test.ts src/game/pitFall.test.ts`.
Vývojářský náhled `?caveDev=1`: `window.__subterraDev.stage(8,22,0)` (zahrada), `stage(9,9,0)` (jezírko), `stage(8,7,1)` (břeh), `stage(41,12,0)` (pukliny). Ve hře světlík respektuje živé počasí a denní dobu.

## Úpravy po kontrole (28. 12. 2026)
- Kameny nemají kolizi. Proto v pevných síních všechno vyšší než asi 30 cm stojí u stěny: sloup u východní stěny síně u jezírka, sloup a plotny u západních a severních stěn. Co zůstalo ve volném prostoru, je snížené: nejvýš asi 32 cm (tůňky asi 15–21 cm).
- Formace v generovaných chodbách se vyhýbají polím, kde se dá něco sebrat (mech, kořeny, kamínky, houby).
- Drobné instancované kamínky mají asi 50 trojúhelníků místo 120–130.
