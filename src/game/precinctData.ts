import staticFloors from '../maps/static-floors.json';
import shippedEdits from '../maps/precinct-edits.json';
import {blocks,editsKey,noEdits,readPrecinctEdits,type PrecinctBrush,type PrecinctEdits} from './precinctEdits';
import {cemeterySquare} from './cemeteryData';
import {churchSquare} from './churchData';
import {PONDS,SLUICES,depthAt,readPonds,wadeable,type PondState} from './ponds';
import {CELLA,HOME_POS,MONASTERY_FLOOR,WING} from './monasteryData';
import {SILVA_ARBORETUM_ROWS,SILVA_EXTENSION_ROWS,silvaArboretumTile,silvaAsset,silvaSampleTile,type SilvaTile} from './silvaData';
import type {Direction,DungeonTile,FloorMap,FloorRoomZone,GameState,TileNote} from './types';

/** THE CORE MAP. The abbey and the land around it, one square = 3 m, in the coordinates of the common plan: the Foculus
 * begins at 1,1, x grows to the east, y to the south. Since 27 December 2026 its places are fixed; `precinctLock.test.ts`
 * fails when one of them moves. The rules and the brief for artists and writers are in docs/JADRO-MAPY.md. */
export const PRECINCT=-2 as const;
export const PLAN={x0:-49,y0:-20,x1:41,y1:70} as const;
/** On 28 December 2026 the abbey grew to the west: everything west of the yard by the Foculus went `by` squares further,
 * the wall with it. `movedWest` says what a square of the plan before that day is called now. */
export const WEST_GROWTH={by:8} as const;
export const movedWest=(p:{x:number;y:number})=>p.x<=-8&&p.y>=-2||p.x<=-35?{x:p.x-WEST_GROWTH.by,y:p.y}:p;
export const PRECINCT_W=PLAN.x1-PLAN.x0+1,PRECINCT_H=PLAN.y1-PLAN.y0+1;
/** From the plan to the squares of the map. */
export const onMap=(x:number,y:number)=>({x:x-PLAN.x0,y:y-PLAN.y0});
/** The abbey wall. West of the north wing it runs behind the farmyard, so that the scrub lies outside it. On the south it
 * steps out round the churchyard of the village (29 December 2026). */
export const WALLS={west:-42,east:41,south:60,northWest:-2,northEast:-12,step:3,bulge:{west:-19,east:14,south:68}} as const;
/** The scrub is floor 0 of static-floors.json, pasted in square for square; it is still drawn in the map editor. */
export const SCRUB={x:-5,y:-10,w:8,h:8} as const;
/** Bertold's ladder comes out here. It has to lie exactly over the ladder of the cellar: hatch of the Foculus and the
 * ladder are two squares and seven squares apart below as well as above. */
export const LADDER={x:-1,y:-4,dir:0 as Direction} as const;
/** The small gate in the north wall, always open to the party and never to beasts. */
export const POSTERN={x:1,y:-2} as const;
/** The main gate, two squares wide, barred from inside. */
export const MAIN_GATE={x:-42,ys:[29,30]} as const;
/** Kept free for buildings nobody has thought of yet. */
export const RESERVE={x:28,y:46,w:12,h:5} as const;

export type SiteStyle='pen'|'barn'|'vines'|'pond'|'pit'|'athanor'|'found'|'cloister'|'church'|'ruin'|'yard'|'well'|'gate'|'beds'|'orchard'|'graves'|'built';
export interface Site {id:string;x:number;y:number;w:number;h:number;style:SiteStyle;name:string;latin:string;body:string;
 /** A pen: the side of the parcel its gate is in. */
 entry?:'N'|'S'|'W'|'E';
 more?:readonly (readonly [number,number,number,number])[];sign?:false;
 /** What Scriptorium calls the same thing: keys of its GameState, for later when a finished house there should stand here too. */
 keys?:readonly string[]}
export const SITES:readonly Site[]=[
 {id:'foculus',x:0,y:0,w:13,h:7,style:'built',name:'Foculus a kuchyně',latin:'FOCULUS · COQUINA',body:'Za zdí je teplo. Dovnitř se jde jižními dveřmi ze zahrady.',sign:false,keys:['kitchen']},
 {id:'cella',x:-6,y:0,w:6,h:7,style:'built',name:'Cella',latin:'CELLA',body:'Tvůj pokoj. Dovnitř se jde z Foculu, západními dveřmi.',sign:false},
 {id:'hibernaculum',x:6,y:7,w:7,h:3,style:'built',name:'Zimní zahrada',latin:'HIBERNACULUM',body:'Za vysokými okny je vidět zelené truhlíky. Dveře má na západ, do arboreta.',sign:false,keys:['storage.herbularius_ii']},
 {id:'refectorium',x:13,y:0,w:5,h:10,style:'built',name:'Refektář',latin:'REFECTORIUM',body:'Jídelna bratří. Chodí se do ní z kuchyně nebo ze zimní zahrady.',sign:false,keys:['refectory']},
 {id:'dvur',x:-41,y:0,w:16,h:16,style:'yard',name:'Hospodářský dvůr',latin:'CURIA RUSTICA',body:'Dřevěná ohrada hospodářského dvora. Zvířata mají přístřešky, zděné chlévy a sýpka teprve přijdou.'},
 {id:'studna',x:-30,y:18,w:3,h:3,style:'well',name:'Studna',latin:'PUTEUS',body:'Voda je hluboko a studená. Rumpál vrže tak, že je ho slyšet až u brány.',sign:false,keys:['well']},
 {id:'konvrsi',x:-22,y:5,w:7,h:14,style:'found',name:'Dům konvršů',latin:'DOMUS CONVERSORUM',body:'Základy domu pro bratry laiky. Zdi budou stát hned u zahrady, aby to měli blízko k práci.',keys:['storage.domus_conversorum_i','storage.domus_conversorum_ii','storage.domus_conversorum_iii']},
 {id:'kolar',x:-41,y:19,w:7,h:7,style:'found',name:'Kolárenský dvůr',latin:'CURIA CARPENTARII',body:'Kolář už má kůlnu, dům mu teprve vyměřili.',keys:['landParcels.kolarensky_dvur','kolarna']},
 {id:'brana',x:-41,y:27,w:2,h:2,more:[[-41,31,2,2]],style:'gate',name:'Brána',latin:'PORTA',body:'Hlavní brána na cestu do vsi. Drží ji dubová závora, kterou lze odsunout jen zevnitř. Fortnýř na klepání neslyší.',sign:false,keys:['porta']},
 {id:'hospoda',x:-41,y:34,w:7,h:6,style:'found',name:'Hospoda',latin:'TABERNA',body:'Sklep je vykopaný, šenk zatím jen slíbený.',keys:['tavern']},
 {id:'obchod',x:-41,y:43,w:7,h:6,style:'found',name:'Obchod',latin:'MERCATORIUM',body:'Tady se bude prodávat, co klášter sám nespotřebuje.',keys:['shop']},
 {id:'opat',x:-30,y:22,w:7,h:7,style:'found',name:'Dům opata',latin:'DOMUS ABBATIS',body:'Dům pro opata, když se vrátí z Olomouce. Základy jsou opracované pečlivěji než jinde.'},
 {id:'bednar',x:-30,y:32,w:7,h:6,style:'found',name:'Bednářská dílna',latin:'DOLIARIA',body:'Hromady dubových dužin čekají na střechu.',keys:['storage.bedna_dilna']},
 {id:'ubytovna',x:-30,y:41,w:7,h:7,style:'found',name:'Ubytovna',latin:'HOSPITIUM',body:'Dům pro hosty. Zatím by přespali jen pod lešením.',keys:['storage.ubytovna_ii','storage.ubytovna_iii','storage.ubytovna_iv']},
 {id:'cellarium',x:-9,y:22,w:8,h:15,style:'found',name:'Cellarium',latin:'CELLARIUM',body:'Sklady a vinný sklep. Dolů už vedou schody, nahoře chybí strop.',keys:['storage.almarium','storage.cella','storage.cellarium_vini','storage.foudres']},
 {id:'ambit',x:1,y:22,w:15,h:15,style:'cloister',name:'Ambit',latin:'AMBITUS',body:'Křížová chodba kolem rajského dvora. Nad její severní částí bude knihovna, studovna a scriptorium.',keys:['garth','library','studovna','scriptorium']},
 {id:'hovorna',x:17,y:22,w:7,h:3,style:'found',name:'Hovorna',latin:'LOCUTORIUM',body:'Jediné místo v klauzuře, kde se bude smět mluvit nahlas.'},
 {id:'kapitula',x:17,y:25,w:7,h:5,style:'found',name:'Kapitulní síň',latin:'CAPITULUM',body:'Tady se bude každý den číst kapitola řehole a soudit spory. Nad celým východním křídlem má být dormitář bratří.',keys:['kapitula','dormitorium']},
 {id:'scrinium',x:17,y:30,w:7,h:3,style:'found',name:'Scrinium Abbatis',latin:'SCRINIUM ABBATIS',body:'Malá pevná místnost pro listiny. Zdi budou silnější než u sousedů.',keys:['scrinium']},
 {id:'sakristie',x:17,y:33,w:7,h:5,style:'found',name:'Sakristie',latin:'SACRISTIA',body:'Přiléhá ke kostelu. Budou v ní roucha a nádoby.'},
 {id:'kostel',x:-9,y:40,w:24,h:11,more:[[15,41,6,9]],style:'church',name:'Kostel',latin:'ECCLESIA',body:'Chrám stojí celý. Dveře jsou otevřené a uvnitř hoří svíce.',sign:false,keys:['templum']},
 {id:'hrbitov',x:-17,y:53,w:31,h:14,style:'graves',name:'Hřbitov vsi',latin:'COEMETERIUM',body:'Dřevěné kříže, jména na nich déšť už skoro smyl.',keys:['cemetery']},
 {id:'kridlo',x:3,y:-11,w:5,h:11,style:'built',name:'Severní křídlo',latin:'ALA SEPTENTRIONALIS',body:'Za tlustou zdí vedou schody dolů do Foculu a kuchyně. Dveře má na západ, do křovin.',sign:false},
 {id:'staryKostel',x:9,y:-9,w:9,h:8,style:'ruin',name:'Starý kostel',latin:'ECCLESIA GODEFRIDI',body:'Zbytky prvního kamenného kostela, který dal postavit opat Godefrid. Kámen z něj mizí do nových staveb.'},
 {id:'pekar',x:19,y:-9,w:6,h:7,style:'found',name:'Pekařský dvůr',latin:'PISTRINUM',body:'Pec se staví jako první, bez ní by dům neměl smysl.',keys:['landParcels.dvur_pekarsky','storage.furnus']},
 {id:'kovarna',x:27,y:-11,w:6,h:7,style:'found',name:'Dvůr u zdi · kovárna',latin:'FABRICA',body:'Kovárna patří ke zdi, daleko od slámy a od opisovačů. Vedle ní zbývá místo na huť.',keys:['landParcels.u_hradby','storage.kovarna','storage.fabrica','storage.fornax_ferraria']},
 {id:'zvonar',x:34,y:-11,w:6,h:7,style:'found',name:'Zvonařský dvůr',latin:'CAMPANARIA',body:'Přístavek ke kovárně. Jáma na formu je vykopaná, na zvon se teprve sbírá.',keys:['landParcels.zvonarsky_dvur']},
 {id:'osetrovna',x:28,y:-2,w:12,h:8,style:'found',name:'Ošetřovna a lázeň',latin:'INFIRMARIUM',body:'Stojí stranou, aby nemocní měli klid a zdraví nenastydli.',keys:['infirmarium']},
 {id:'zahradaOsetrovny',x:28,y:7,w:12,h:6,style:'beds',name:'Zahrádka ošetřovny',latin:'HERBULARIUS',body:'Záhony léčivých bylin, oplocené proutím.',keys:['storage.herbularius']},
 {id:'zelna',x:28,y:14,w:12,h:9,style:'beds',name:'Zelná zahrada',latin:'HORTUS',body:'Zelí, pór a řepa. Kuchyně sem posílá dvakrát denně.',keys:['garden']},
 {id:'sad',x:28,y:24,w:12,h:21,style:'orchard',name:'Sad a včelín',latin:'POMARIUM',body:'Jabloně a hrušně v řadách, na jihu u plotu včelí úly.',keys:['orchard','apiary']},
 // The farmyard: every pen of Scriptorium has its own place inside the fence
 {id:'bovile',x:-40,y:1,w:5,h:3,style:'pen',entry:'S',name:'Kravín',latin:'ARMENTUM',body:'Zatím přístřešek na kůlech. Kravín má být z kamene, aby zimu přestály i dojnice.',keys:['cowbyre']},
 {id:'stabulum',x:-34,y:1,w:4,h:3,style:'pen',entry:'S',name:'Stáj',latin:'STABULUM',body:'Místo pro koně, který doveze zboží na vzdálené trhy a opata do Olomouce.',keys:['stable']},
 {id:'asinarium',x:-29,y:1,w:3,h:3,style:'pen',entry:'W',name:'Oslí stání',latin:'STABULUM ASINORUM',body:'Osel tu stojí nerad a dává to najevo.',keys:['donkeyStall']},
 {id:'ovile',x:-40,y:5,w:4,h:3,style:'pen',entry:'E',name:'Ovčín',latin:'OVILE',body:'Vlna, mléko a kůže na pergamen. Po setmění se zavírá, kvůli vlkovi.',keys:['sheepfold']},
 {id:'caprile',x:-40,y:9,w:4,h:2,style:'pen',entry:'E',name:'Kozí chlívek',latin:'CAPRILE',body:'Kozy už jednou spásly sousedovi zelí. Plot je od té doby o dvě příčky vyšší.',keys:['goatpen']},
 {id:'suile',x:-40,y:12,w:4,h:3,style:'pen',entry:'N',name:'Prasečí chlév',latin:'SUILE',body:'Sele tu doroste za dva měsíce.',keys:['pigsty']},
 {id:'gallinarium',x:-29,y:5,w:3,h:2,style:'pen',entry:'W',name:'Kurník',latin:'GALLINARIUM',body:'Slepice o zimě mlčí a šetří vejci.',keys:['henhouse']},
 {id:'cuniculi',x:-29,y:8,w:3,h:2,style:'pen',entry:'W',name:'Králíkárna',latin:'CUNICULI',body:'Dva králíci stačí, o zbytek se postarají sami.',keys:['rabbitry']},
 {id:'columbarium',x:-29,y:11,w:2,h:2,style:'pen',entry:'W',name:'Holubník',latin:'COLUMBARIUM',body:'Poštovní holubi odtud létají k opatovi do Olomouce a zpátky.',keys:['columbarium']},
 {id:'horreum',x:-35,y:9,w:5,h:4,style:'barn',name:'Sýpka',latin:'HORREUM',body:'Má stát v suchu, chráněná před myšmi i vlhkem. Plná sýpka je prý modlitba nejjistější.',keys:['storage.horreum']},
 {id:'susarna',x:-41,y:51,w:7,h:5,style:'found',name:'Sušárna dřeva',latin:'SICCATORIUM',body:'Kamenná stavba se železnými rošty nad tlejícím ohništěm. Stojí stranou, kvůli ohni.',keys:['storage.susarna']},
 {id:'vinohrad',x:24,y:53,w:16,h:6,style:'vines',name:'Vinohrad u jižní zdi',latin:'VINEA',body:'Zeď drží teplo ještě večer. Víno odtud pil opat na svatého Martina a povolil bratřím pohár navíc.',keys:['storage.vinea']},
 {id:'lis',x:15,y:54,w:5,h:4,style:'found',name:'Lis a kvasírna',latin:'PRELUM',body:'Dřevěný rám lisu už leží na trámech, nádoby na mošt teprve přijdou.',keys:['storage.prelum','storage.cella_fermentaria','storage.uvarium','storage.prelum_olei']},
 // Outside the wall, between it and the river
 {id:'piscinaIII',x:-33,y:-11,w:10,h:6,style:'pond',name:'Rybník na kapry',latin:'PISCINA CORPORUM',body:'Největší ze tří rybníků. V zimě se tu seká led, na jaře loví.',keys:['piscina.3']},
 {id:'piscinaII',x:-21,y:-10,w:7,h:5,style:'pond',name:'Rybník na násadu',latin:'PISCINA EDUCATORIA',body:'Tady dorůstá mladé hejno.',keys:['piscina.2']},
 {id:'piscinaI',x:-13,y:-9,w:4,h:4,style:'pond',name:'Rybník na plůdek',latin:'PISCINA FECUNDATIONIS',body:'Nejmenší rybník, mělký a teplý. První rybníky tu dal vyhloubit opat Ctibor.',keys:['piscina.1']},
 {id:'ledovna',x:-14,y:-13,w:3,h:2,style:'pit',name:'Jáma na led',latin:'FOVEA GLACIALIS',body:'Zahloubená jáma vystlaná slámou. Led z rybníka v ní prý vydrží do léta.',keys:['storage.ice_pit']},
 {id:'athanor',x:-8,y:-8,w:2,h:2,style:'athanor',name:'Pec za zdí',latin:'ATHANOR',body:'Nízká cihlová pec v trní. Široko daleko nikdo není, a přece jsou cihly teplé. „Jest místo za zdí, kde oheň nespí.“',sign:false,keys:['athanor']},
];
export const siteById=(id:string)=>SITES.find(s=>s.id===id);
const NOTES:Record<string,TileNote>={...Object.fromEntries(SITES.map(s=>[s.id,{title:s.name,latin:s.latin,body:s.body}])),
 morava:{title:'Řeka Morava',latin:'MARCHA',body:'Voda je šedá a rychlá. Ve sněhu na břehu jsou stopy velkého vlka: obchází zeď a vrací se do křovin.'},
 studnaZahradni:{title:'Zahradní studna',latin:'PUTEUS HORTI',body:'Za husitských válek v ní tři léta ležely ostatky patrona, než je opat dal vyzvednout. Kámen dosud nese stopu vlhka. Nad hladinou zeje v šachtě otvor a od roubení k němu vedou zarezlé kramle.',well:'garden'},
 brod:{title:'Brod pod klášterem',latin:'VADUM',body:'Led je tenký a zrádný, nedávno se tu probořil vůz a kůň jen taktak vyvázl. Formani radí jít oklikou přes most.'},
 mlyn:{title:'Cesta k mlýnu',latin:'AD MOLENDINUM',body:'Podél řeky se jde k mlýnskému náhonu, dál k lomu, vápenici a dolu. Dnes ti stačí doly pod klášterem.'},
 lavabo:{title:'Kašna',latin:'LAVATORIUM',body:'Bratři si tu před jídlem budou mýt ruce. Trubky od studny teprve vedou.'},
 cesta:{title:'Cesta do vsi',latin:'VIA PUBLICA',body:'Cesta běží do vsi a k Olomouci, odbočky vedou k polím, chmelnici a do hvozdu. Dnes po ní nepůjdeš, práce čeká dole.'},
};
NOTES.studna={...NOTES.studna,well:'yard'};
const rects=(s:Site)=>[[s.x,s.y,s.w,s.h] as const,...(s.more??[])];

/** Doors between the rooms of the monastery and the open air. `inside` is the door square in the rooms (floor -1), `door`
 * the one on the other side; for floor -2 it is given in the plan. One stands on `enter` or `out` after passing. */
export const HOME_DOORS=[
 {inside:{x:3,y:6},enter:{x:HOME_POS.entry.x,y:HOME_POS.entry.y,dir:HOME_POS.entry.dir},floor:PRECINCT,door:{x:3,y:6},out:{x:3,y:7,dir:2 as Direction},leave:'Vyjít do klášterní zahrady',come:'Vejít do Foculu',left:'Vyšel jsi jižními dveřmi do klášterní zahrady.',entered:'Vešel jsi do Foculu. V krbu praská dřevo.'},
 {inside:{x:6,y:8},enter:{x:7,y:8,dir:1 as Direction},floor:PRECINCT,door:{x:6,y:8},out:{x:5,y:8,dir:3 as Direction},leave:'Vyjít do arboreta',come:'Vejít do zimní zahrady',left:'Zavřel jsi za sebou dveře zimní zahrady. Venku voní hlína a listí.',entered:'Vešel jsi do zimní zahrady. Vzduch je tu vlhký a teplý.'},
 {inside:{x:6,y:2},enter:{x:6,y:3,dir:2 as Direction},floor:MONASTERY_FLOOR,door:{x:6+WING.dx,y:-1+WING.dy},out:{x:6+WING.dx,y:-2+WING.dy,dir:0 as Direction},leave:'Vystoupat do severního křídla',come:'Sejít do Foculu a kuchyně',left:'Vyšel jsi po schodech do severního křídla. Táhne tu od dveří.',entered:'Sešel jsi po schodech. Ve Foculu žhne krb, vedle voní kuchyně.'},
 {inside:{x:3+WING.dx,y:-6+WING.dy},enter:{x:4+WING.dx,y:-6+WING.dy,dir:1 as Direction},floor:PRECINCT,door:{x:3,y:-6},out:{x:2,y:-6,dir:3 as Direction},leave:'Vyjít do křovin za zdí',come:'Vejít do severního křídla',left:'Otevřel jsi těžké dveře. Venku je trní, šero a kdesi za ním řeka.',entered:'Vešel jsi do severního křídla kláštera a zabouchl za sebou mráz.'},
 {inside:{x:0,y:2},enter:{x:1,y:2,dir:1 as Direction},floor:MONASTERY_FLOOR,door:{x:0+CELLA.dx,y:2},out:{x:-1+CELLA.dx,y:2,dir:3 as Direction},leave:'Vejít do cely',come:'Vrátit se do Foculu',left:'Otevřel jsi dveře v západní zdi. Tvoje cela: postel, stůl a ticho.',entered:'Vrátil ses z cely do Foculu.'},
] as const;

const BEDS:readonly (readonly [number,number,number,number])[]=[-7,-4,-1].flatMap(x=>([[8,3],[12,2],[15,3]] as const).map(([y,h])=>[x,y,x===-1?3:2,h] as const));
export const GARDEN={x0:-7,y0:7,x1:3,y1:18} as const,GARDEN_BEDS=BEDS;
export const HEDGE={y:18,gaps:[-3,2,3]} as const;
/** Arboretum and forest: both old maps were pasted in whole, here are their upper left corners. */
export const WOODS={x0:4,y0:7,x1:24,y1:19} as const;
const ARBORETUM_AT={x:4,y:10},FOREST_AT={x:13,y:10};
const FOREST_ROWS=[...SILVA_EXTENSION_ROWS.slice(0,8),SILVA_ARBORETUM_ROWS[0]];
/** The strip of the arboretum along the garden, its wider part to the south, and the forest behind. */
export function woodland(x:number,y:number):'arboretum'|'forest'|null{
 if(x>=4&&x<=5&&y>=7&&y<=9||x>=4&&x<=12&&y>=10&&y<=19)return 'arboretum';
 return x>=13&&x<=24&&y>=10&&y<=19?'forest':null;
}
/** Openings cut into the borders of the pasted maps, so that one can walk from one to the other and out. */
const OPENED=new Set(['5,10','5,11','8,18','8,19','12,12','13,12','21,12','21,15','21,18','20,12','20,15','20,18','19,18','17,19','20,19','23,19','22,12','22,15','22,18','24,13','24,18']);
const ADDED_TREES=new Set(['23,12','23,16']);
const LINKS=new Set(['5,8','4,8','5,9','5,10','5,11','6,11','6,12','8,18','8,19','10,12','11,12','12,12','13,12','14,12','15,12','15,11','16,11','17,11','17,12','17,18','17,19','20,12','21,12','22,12','23,13','24,13']);
function wood(x:number,y:number):{free:boolean;silva:SilvaTile}|null{
 const part=woodland(x,y);if(!part)return null;
 const k=x+','+y,ax=x-ARBORETUM_AT.x,ay=y-ARBORETUM_AT.y,fx=x-FOREST_AT.x,fy=y-FOREST_AT.y;
 const old=part==='arboretum'?SILVA_ARBORETUM_ROWS[ay]?.[ax]:FOREST_ROWS[fy]?.[fx];
 const free=OPENED.has(k)||!ADDED_TREES.has(k)&&(old?old!=='#':part==='arboretum'?y<=9:x===23&&y<19);
 const silva=old===undefined?silvaArboretumTile(x+60,y+60,!free):part==='arboretum'||fy===8?silvaArboretumTile(part==='arboretum'?ax:fx,part==='arboretum'?ay+15:15,!free):silvaSampleTile(fx,fy+7,!free);
 if(LINKS.has(k)&&free){silva.ground='path';silva.density='clearing';silva.pathWidth=2;silva.pathCurve=((x*3+y)%5-2)*.11;silva.bank=.12;}
 return {free,silva};
}
/** Ways trodden between the sites. */
const WAYS:readonly (readonly [number,number,number,number])[]=[
 [-8,-1,-7,6],[-24,-1,-23,20],[-23,-1,2,-1],[-41,16,-23,17],[-34,18,-32,52],[-13,20,-12,52],[-41,29,-12,30],[-22,20,26,21],[-1,22,0,38],[16,22,16,38],[-13,38,26,39],[-32,51,26,52],
 [25,-11,26,52],[8,-1,26,-1],[8,-11,8,-1],[8,-11,26,-10],[18,-1,19,9],[26,-3,40,-3],[26,6,40,6],[26,13,40,13],[26,23,40,23],[26,45,40,45],[21,53,22,58],[-7,7,3,18],[-3,19,-3,19],[2,19,3,19],
];
/** Trails in the open land: from the wayside cross to the river, along it, and round the wall to the main gate. */
const TRAILS:readonly (readonly [number,number,number,number])[]=[[-1,-17,-1,-10],[-47,-15,40,-15],[-22,-14,-22,-4],[-22,-4,-6,-4],[-9,-6,-9,-4],[-47,-15,-46,30],[-48,29,-43,30],
 // The way to the sluice of the carp pond, the dyke between the two small ponds and the foot of the race
 [-29,-14,-29,-12],[-14,-8,-14,-5],[-9,-7,-9,-7]];
const within=(list:readonly (readonly [number,number,number,number])[],x:number,y:number)=>list.some(([a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d);
const block=(list:readonly (readonly [number,number,number,number])[],x:number,y:number)=>list.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h);
/** Is the square inside the abbey wall? */
export const enclosed=(x:number,y:number)=>x>WALLS.west&&x<WALLS.east&&y<WALLS.south&&y>(x>WALLS.step?WALLS.northEast:WALLS.northWest)
 ||x>WALLS.bulge.west&&x<WALLS.bulge.east&&y>=WALLS.south&&y<WALLS.bulge.south;
const onBulge=(x:number,y:number)=>(x===WALLS.bulge.west||x===WALLS.bulge.east)&&y>=WALLS.south&&y<=WALLS.bulge.south||y===WALLS.bulge.south&&x>=WALLS.bulge.west&&x<=WALLS.bulge.east;
const onWall=(x:number,y:number)=>onBulge(x,y)||y>=WALLS.northWest&&y<=WALLS.south&&(x===WALLS.west||x===WALLS.east)||x===WALLS.east&&y>=WALLS.northEast&&y<=WALLS.south
 ||y===WALLS.south&&x>=WALLS.west&&!(x>WALLS.bulge.west&&x<WALLS.bulge.east)||y===WALLS.northWest&&x>=WALLS.west&&x<=WALLS.step||y===WALLS.northEast&&x>=WALLS.step||x===WALLS.step&&y>=WALLS.northEast&&y<=WALLS.northWest;
const ROOMS:FloorRoomZone[]=[
 {id:'garden',name:'Klášterní zahrada',color:'#b9c78f',...GARDEN},
 {id:'arboretum_strip',name:'Arboretum',color:'#d9cc7a',x0:4,y0:7,x1:5,y1:9},
 {id:'arboretum',name:'Arboretum',color:'#d9cc7a',x0:4,y0:10,x1:12,y1:19},
 {id:'forest',name:'Les',color:'#7f9a68',x0:13,y0:10,x1:24,y1:19},
 {id:'garth',name:'Rajský dvůr',color:'#b9c78f',x0:3,y0:24,x1:13,y1:34},
 {id:'ambit',name:'Ambit',color:'#c9b48a',x0:1,y0:22,x1:15,y1:36},
 {id:'church',name:'Kostel',color:'#d6c9a8',x0:-9,y0:40,x1:14,y1:50},
 {id:'church_east',name:'Kostel',color:'#d6c9a8',x0:15,y0:41,x1:20,y1:49},
 {id:'cemetery',name:'Hřbitov vsi',color:'#c9d0a6',x0:-16,y0:54,x1:12,y1:65},
 {id:'farmyard',name:'Hospodářský dvůr',color:'#c9b48a',x0:-41,y0:0,x1:-26,y1:15},
 {id:'ponds',name:'U rybníků',color:'#a9c4cc',x0:-34,y0:-12,x1:-9,y1:-3},
 {id:'scrub',name:'Křoviny za klášterem',color:'#8f9d6a',x0:-5,y0:-10,x1:2,y1:-3},
 {id:'river',name:'U řeky Moravy',color:'#a9c4cc',x0:-49,y0:-20,x1:41,y1:-13},
 {id:'outside',name:'Před zdí kláštera',color:'#c9d0a6',x0:-49,y0:-12,x1:2,y1:-3},
 {id:'road',name:'Před zdí kláštera',color:'#c9d0a6',x0:-49,y0:-2,x1:-43,y1:60},
].map(r=>{const a=onMap(r.x0,r.y0),b=onMap(r.x1,r.y1);return {...r,x0:a.x,y0:a.y,x1:b.x,y1:b.y};});

type Pack={floors:{id:number;name:string;subtitle:string;era:string;rows:string[];legend:Record<string,string>;tileProps?:Record<string,Partial<DungeonTile>>;entryFromBelow?:{x:number;y:number;dir:number}}[]};
/** Floor 0 as it is shipped. */
function shippedScrub():FloorMap{
 const f=(staticFloors as unknown as Pack).floors.find(q=>q.id===0)!;
 const tiles=f.rows.map((row,y)=>[...row].map((c,x):DungeonTile=>({kind:(c==='#'?'bush_wall':c==='.'?'floor':f.legend[c]) as DungeonTile['kind'],...structuredClone(f.tileProps?.[x+','+y]??{})})));
 // The map file does not say that a hiding place is still full, and a save is refused without it
 for(const row of tiles)for(const t of row)if(t.loot)t.loot.collected??=false;
 return {id:0,name:f.name,subtitle:f.subtitle,era:f.era,isOutdoors:true,width:f.rows[0].length,height:f.rows.length,tiles,explored:tiles.map(r=>r.map(()=>false)),entryFromBelow:f.entryFromBelow as FloorMap['entryFromBelow']};
}
const fitsIn=(f:FloorMap):boolean=>f.width===9&&f.height===8&&f.tiles[LADDER.y-SCRUB.y]?.[LADDER.x-SCRUB.x]?.kind==='hatch_down'&&!f.tiles.some(r=>r.some(t=>t.portal));
/** Gates in the fence of the farmyard. */
export const YARD_GATES=['-33,15','-32,15','-26,9','-26,10'] as const;
const inYard=(x:number,y:number)=>x>=-41&&x<=-26&&y>=0&&y<=15;
/** What the renderer of the scrub gets: its own eight columns, the ninth is the wall of the north wing. */
export const cutScrub=(map:FloorMap):FloorMap=>{const o=onMap(SCRUB.x,SCRUB.y);return {...map,width:SCRUB.w,height:SCRUB.h,tiles:map.tiles.slice(o.y,o.y+SCRUB.h).map(r=>r.slice(o.x,o.x+SCRUB.w)),explored:[]};};

/** The painted squares the game is built with; the editor and its playtest put their own draft here. */
export const SHIPPED_EDITS:PrecinctEdits=readPrecinctEdits(shippedEdits)??noEdits();
let painted=SHIPPED_EDITS;
export function setPrecinctEdits(edits:PrecinctEdits|null):void{painted=edits??SHIPPED_EDITS;}
const inSite=(id:string,x:number,y:number)=>rects(SITES.find(s=>s.id===id)!).some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h);
/** Open ground the brushes may change. Houses, walls, gates, ponds, the river, the beds, the cloister, the churchyard and
 * everything that carries a text or a hiding place stay as the code builds them. */
export function editableGround(t:DungeonTile|undefined,x:number,y:number):boolean{
 if(!t||t.kind!=='floor'&&t.kind!=='bush_wall'||t.site||t.gate||t.note||t.loot||t.portal)return false;
 if(t.silva?silvaAsset(t.silva.asset)?.family==='shrine':!['path','grass','wild','trail','scrub','hedge','tree'].includes(t.yard??''))return false;
 // The edge of the map and the bank of the river; the ambit; the churchyard; the land nobody walks south of the wall
 return !(x<=PLAN.x0||x>=PLAN.x1||y>=PLAN.y1||y<=PLAN.y0+3||x>=1&&x<=15&&y>=22&&y<=36||inSite('hrbitov',x,y)||y>WALLS.south&&!enclosed(x,y));
}
/** Squares something leads to: they may be cleared or paved, never grown over. */
export const KEPT_OPEN:ReadonlySet<string>=new Set([
 ...HOME_DOORS.filter(d=>d.floor===PRECINCT).map(d=>d.out.x+','+d.out.y),
 ...SLUICES.map(s=>s.x+','+s.y),
 LADDER.x+','+LADDER.y,POSTERN.x+','+(POSTERN.y-1),POSTERN.x+','+(POSTERN.y+1),'0,11','-46,20',
 '-1,-8', // where the wolf lies
 ...MAIN_GATE.ys.flatMap(y=>[(MAIN_GATE.x-1)+','+y,(MAIN_GATE.x+1)+','+y]),
]);
/** What the brush makes of the square as the code built it. */
export function paintedGround(base:DungeonTile,brush:PrecinctBrush,x:number,y:number):DungeonTile{
 if(base.silva){
  const s=base.silva,clean:SilvaTile={...s};
  if(silvaAsset(s.asset)?.blocking){delete clean.asset;delete clean.scale;delete clean.rotation;delete clean.seed;}
  if(brush==='way')return {kind:'floor',silva:{...clean,ground:'path',density:'clearing',pathWidth:2,pathCurve:s.pathCurve??0,bank:.12}};
  if(brush==='clear')return {kind:'floor',silva:{...clean,ground:s.ground==='path'?'leaves':s.ground,density:'sparse',bank:.16}};
  const trees=['birch_young','beech_young','spruce_young','beech_old'];
  return {kind:'bush_wall',silva:{...silvaArboretumTile(x+60,y+60,true),asset:brush==='bush'?'shrub_copper':trees[(((x*7+y*13)%4)+4)%4],scale:brush==='bush'?1.2:1,rotation:(((x*31+y*17)%360)+360)%360,seed:(((x*71+y*131)%65536)+65536)%65536}};
 }
 const scrub=base.yard==='scrub',inside=enclosed(x,y);
 if(brush==='way')return {kind:'floor',yard:inside?'path':'trail'};
 if(brush==='clear')return {kind:'floor',yard:scrub?'scrub':inside?'grass':'wild'};
 return {kind:'bush_wall',yard:scrub?'scrub':brush==='bush'?'hedge':'tree'};
}
/** Did a brush grow something over this square of the map? Whoever was saved standing there has to step aside. */
export const grownOver=(i:number,j:number)=>{const b=painted.squares[(i+PLAN.x0)+','+(j+PLAN.y0)];return !!b&&blocks(b);};

let ready:{key:string;map:FloorMap;rows:WeakSet<object>}|null=null;
/** Rows nobody has written into. They never have to be checked or saved. */
export const untouched=(row:unknown)=>!!ready&&typeof row==='object'&&row!==null&&ready.rows.has(row);
/** Its squares never change, so all states share them; see cloneState and patchTile. */
export function createPrecinct(scrub?:FloorMap,edits:PrecinctEdits=painted):FloorMap{
 const own=scrub&&fitsIn(scrub)?scrub:shippedScrub();
 const revision=editsKey(edits),key=revision+JSON.stringify(own.tiles.map(r=>r.map(t=>[t.kind,t.note,t.loot&&{...t.loot,collected:false}])));
 if(ready?.key===key)return {...ready.map};
 const sites=new Map<string,Site>();
 for(const s of SITES)for(const [x0,y0,w,h] of rects(s))for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)sites.set(x+','+y,s);
 // The cloister: a walk with three ways in goes round the free garth
 for(let y=23;y<=35;y++)for(let x=2;x<=14;x++)sites.delete(x+','+y);
 for(const k of ['8,22','1,29','15,29'])sites.delete(k);
 // Of the farmyard only the fence is solid, with a gate to the south and one to the east; the pens stand inside
 const yard=siteById('dvur')!;
 for(let y=yard.y+1;y<yard.y+yard.h-1;y++)for(let x=yard.x+1;x<yard.x+yard.w-1;x++)if(sites.get(x+','+y)===yard)sites.delete(x+','+y);
 for(const k of YARD_GATES)sites.delete(k);
 // The church is walked inside: its walls, pillars, stalls and altar stay
 const church=siteById('kostel')!,paved=new Set<string>();
 for(const [x0,y0,w,h] of rects(church))for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)if(churchSquare(x-church.x,y-church.y)==='floor'){sites.delete(x+','+y);paved.add(x+','+y);}
 // The churchyard is walked: its wall, its chapel and its graves stay
 const churchyard=siteById('hrbitov')!,walked=new Map<string,string>();
 for(let row=0;row<churchyard.h;row++)for(let col=0;col<churchyard.w;col++){const q=cemeterySquare(col,row),k=(churchyard.x+col)+','+(churchyard.y+row);if(q==='path'||q==='grass'){sites.delete(k);walked.set(k,q);}}
 const make=(x:number,y:number):DungeonTile=>{
  const k=x+','+y,site=sites.get(k),door=HOME_DOORS.find(d=>d.floor===PRECINCT&&d.door.x===x&&d.door.y===y),w=wood(x,y);
  if(door)return {kind:'monastery_up',note:{title:door.come,body:door.entered}};
  if(x===POSTERN.x&&y===POSTERN.y)return {kind:'floor',yard:'path',gate:true};
  if(x===MAIN_GATE.x&&(MAIN_GATE.ys as readonly number[]).includes(y))return {kind:'fixture',site:'brana',gate:true,note:NOTES.brana};
  // Where the water of a full pond is shallow enough, or there is none, one walks
  if(site)return site.style==='pond'&&wadeable(undefined,x,y)?{kind:'floor',yard:'pond'}:{kind:'fixture',site:site.id,note:NOTES[site.id]};
  if(k==='0,12')return {kind:'fixture',site:'studnaZahradni',note:NOTES.studnaZahradni};
  if(k==='12,25')return {kind:'fixture',site:'lavabo',note:NOTES.lavabo};
  if(onWall(x,y))return {kind:'wall'};
  if(enclosed(x,y)){
   if(w)return {kind:w.free?'floor':'bush_wall',silva:w.silva};
   if(paved.has(k))return {kind:'floor',yard:'walk'};
   const green=walked.get(k);if(green)return {kind:'floor',yard:green as 'path'|'grass'};
   if(block(BEDS,x,y))return {kind:'bush_wall',yard:'bed'};
   if(y===HEDGE.y&&x>=GARDEN.x0&&x<=GARDEN.x1&&!(HEDGE.gaps as readonly number[]).includes(x))return {kind:'bush_wall',yard:'hedge'};
   if(x>=2&&x<=14&&y>=23&&y<=35)return {kind:'floor',yard:x>=3&&x<=13&&y>=24&&y<=34?'grass':'walk'};
   return {kind:'floor',yard:inYard(x,y)||within(WAYS,x,y)||k==='8,22'||k==='1,29'||k==='15,29'?'path':'grass'};
  }
  const i=x-SCRUB.x,j=y-SCRUB.y;
  if(i>=0&&i<SCRUB.w&&j>=0&&j<SCRUB.h){
   if(i===4&&j===0)return {kind:'floor',yard:'scrub'}; // the way out to the river, behind the cross
   const {portal:_,...t}=structuredClone(own.tiles[j][i]);
   return t.kind==='monastery_up'?{kind:'floor',yard:'scrub'}:{...t,...(t.loot&&{loot:{...t.loot,collected:false}}),yard:'scrub'};
  }
  if(y<=PLAN.y0+2)return x>=-2&&x<=0?{kind:'fixture',site:'brod',note:NOTES.brod}:{kind:'fixture',site:'morava',note:NOTES.morava};
  if(x===PLAN.x1&&y===-15)return {kind:'fixture',site:'mlyn',note:NOTES.mlyn};
  if(x===PLAN.x0&&(MAIN_GATE.ys as readonly number[]).includes(y))return {kind:'fixture',site:'cesta',note:NOTES.cesta};
  if(within(TRAILS,x,y))return {kind:'floor',yard:'trail'};
  if(x===PLAN.x0||x===PLAN.x1||y===PLAN.y1||(((x+90)*73856093^(y+90)*19349663)>>>4)%100<20)return {kind:'bush_wall',yard:'tree'};
  // South of the wall there is nothing to walk to: open land with a tree here and there
  if(y>WALLS.south)return {kind:'bush_wall',yard:'wild'};
  return {kind:'floor',yard:y===PLAN.y0+3?'bank':'wild'};
 };
 const tiles=Array.from({length:PRECINCT_H},(_,j)=>Array.from({length:PRECINCT_W},(_,i)=>make(i+PLAN.x0,j+PLAN.y0)));
 // What the author painted in the editor goes over the built map
 const touched=new Set<string>();
 for(const [k,brush] of Object.entries(edits.squares)){
  const [x,y]=k.split(',').map(Number),p=onMap(x,y),base=tiles[p.y]?.[p.x];
  if(!base||!editableGround(base,x,y)||blocks(brush)&&KEPT_OPEN.has(k))continue;
  tiles[p.y][p.x]=paintedGround(base,brush,x,y);touched.add(p.x+','+p.y);
 }
 // A clearing nobody can get to grows over
 const seen=new Set<string>(),q=[onMap(LADDER.x,LADDER.y),onMap(3,7),onMap(-46,20)];
 while(q.length){const {x,y}=q.pop()!,t=tiles[y]?.[x],k=x+','+y;if(!t||seen.has(k)||['wall','bush_wall','fixture','monastery_up'].includes(t.kind))continue;seen.add(k);q.push({x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1});}
 tiles.forEach((row,y)=>row.forEach((t,x)=>{if(t.kind==='floor'&&t.yard==='wild'&&!seen.has(x+','+y)&&!touched.has(x+','+y))row[x]={kind:'bush_wall',yard:'tree'};}));
 const map:FloorMap={id:PRECINCT,name:'Klášter sv. Carbuncula',subtitle:'Klášter a jeho okolí · Olomoucko 1465',era:'L. P. 1465',isOutdoors:true,width:PRECINCT_W,height:PRECINCT_H,tiles,explored:tiles.map(r=>r.map(()=>true)),
  entryFromBelow:{...onMap(LADDER.x,LADDER.y),dir:LADDER.dir},rooms:ROOMS,revision};
 ready={key,map,rows:new WeakSet(tiles)};
 return {...map};
}
const open=(t:DungeonTile|undefined)=>!!t&&(t.kind==='floor'||t.kind==='shrine');
/** The nearest square one can stand on. */
export function footing(f:FloorMap,x:number,y:number):{x:number;y:number}{
 for(let r=0;r<PRECINCT_W;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===r&&open(f.tiles[y+dy]?.[x+dx])&&!f.tiles[y+dy][x+dx].gate)return {x:x+dx,y:y+dy};
 return onMap(LADDER.x,LADDER.y);
}
/** Where a square of the old floor 0 lies now. Its forest and arboretum were pasted in as they were. */
export function fromScrub(x:number,y:number):{x:number;y:number}{
 return y>=15?onMap(x+ARBORETUM_AT.x,y-15+ARBORETUM_AT.y):y>=8?onMap(x+FOREST_AT.x,y-7+FOREST_AT.y):onMap(x+SCRUB.x,y+SCRUB.y);
}
/** Beasts and boxes that the editor has put on floor 0 stand in the scrub of the big map. */
export function outOfScrub<T extends {floor:number;x:number;y:number}>(list:T[]):T[]{
 for(const e of list)if(e.floor===0&&e.y<8&&e.x<SCRUB.w){Object.assign(e,fromScrub(e.x,e.y));e.floor=PRECINCT;}
 return list;
}
/** Adds the grounds to a new game and to an older save. Whoever was in the scrub, the old forest or the old arboretum
 * stands on the same square of it as before. */
export function installPrecinct(s:Pick<GameState,'floors'>&Partial<Pick<GameState,'floor'|'x'|'y'|'dir'|'enemies'|'containers'|'crates'|'explorationSmoke'>>):void{
 const scrub=s.floors[0];
 if(!s.floors[PRECINCT])s.floors[PRECINCT]=createPrecinct(scrub);
 const map=s.floors[PRECINCT];
 if(scrub){
  // What the party has marked and emptied on the old floor 0 goes along
  let moved=!fitsIn(scrub);
  if(scrub.width===9)scrub.tiles.forEach((row,y)=>row.forEach((t,x)=>{
   if(!t.chalkMark&&!t.loot?.collected)return;
   const p=fromScrub(x,y),now=map.tiles[p.y]?.[p.x];moved=true;
   if(t.chalkMark&&open(now))chalkPrecinct(map,p.x,p.y,{chalkMark:true});
   if(t.loot?.collected&&now?.loot)chalkPrecinct(map,p.x,p.y,{loot:{...now.loot,collected:true}});
  }));
  if(moved)s.floors[0]=shippedScrub();
 }
 if(s.floor===0&&s.x!==undefined&&s.y!==undefined){const p=fromScrub(s.x,s.y);Object.assign(s,footing(map,p.x,p.y));s.floor=PRECINCT;delete s.explorationSmoke;}
 for(const e of s.enemies??[])if(e.floor===0){
  // A beast that had strayed into the woods is outside the wall again
  const p=e.y>=8&&!e.defeated?onMap(-1,-8):fromScrub(Math.min(e.x,SCRUB.w-1),e.y);Object.assign(e,footing(map,p.x,p.y));e.floor=PRECINCT;delete e.roam;
 }
 for(const c of [...(s.containers??[]),...(s.crates??[])])if(c.floor===0){const p=fromScrub(c.x,c.y);Object.assign(c,footing(map,p.x,p.y));c.floor=PRECINCT;}
}
/** Makes the squares of the ponds fit the water in them: deep water bars the way, shallows and the bare bed do not.
 * Says whether anything changed. */
export function applyPonds(f:FloorMap,s:PondState):boolean{
 let changed=false;
 for(const pond of PONDS)for(let y=pond.y;y<pond.y+pond.h;y++)for(let x=pond.x;x<pond.x+pond.w;x++){
  const p=onMap(x,y),dry=wadeable(s,x,y);
  if(dry===(f.tiles[p.y][p.x].kind==='floor'))continue;
  chalkPrecinct(f,p.x,p.y,dry?{kind:'floor',yard:'pond',site:undefined,note:undefined}:{kind:'fixture',yard:undefined,site:pond.site,note:NOTES[pond.site],chalkMark:undefined});
  changed=true;
 }
 return changed;
}
/** Water over the bottom of the square, in metres; only the fish ponds have any. */
export const pondDepth=(s:{floor:number;ponds?:PondState},x:number,y:number)=>s.floor===PRECINCT?depthAt(s.ponds,x+PLAN.x0+.5,y+PLAN.y0+.5):0;
export const gateOpen=(f:FloorMap)=>f.tiles[MAIN_GATE.ys[0]-PLAN.y0][MAIN_GATE.x-PLAN.x0].kind==='floor';
export function openMainGate(f:FloorMap):void{
 for(const y of MAIN_GATE.ys){const p=onMap(MAIN_GATE.x,y);chalkPrecinct(f,p.x,p.y,{kind:'floor',yard:'path',site:undefined,note:undefined});}
}
/** What a save keeps of the grounds: chalk, emptied hiding places and the open gate. The rest is built again on load. */
export function foldPrecinct<T extends {floors?:Record<number,FloorMap>}>(s:T):T{
 const f=s.floors?.[PRECINCT];if(!f)return s;
 const chalk:string[]=[],taken:string[]=[];
 f.tiles.forEach((row,y)=>{if(!untouched(row))row.forEach((t,x)=>{if(t.chalkMark)chalk.push(x+','+y);if(t.loot?.collected)taken.push(x+','+y);});});
 const {[PRECINCT]:_,...floors}=s.floors!;
 return {...s,floors,precinct:{v:3,chalk,...(taken.length&&{taken}),...(gateOpen(f)&&{gate:true})}};
}
export function unfoldPrecinct(s:unknown):unknown{
 const v=s as {floor?:number;x?:number;y?:number;enemies?:unknown;containers?:unknown;crates?:unknown;friendlyCat?:any;floors?:Record<number,FloorMap>;precinct?:{v?:number;chalk?:unknown;taken?:unknown;gate?:unknown}}|null;
 if(typeof v!=='object'||v===null||!v.precinct||typeof v.floors!=='object'||v.floors===null)return s;
 const {precinct,...rest}=v,floor=createPrecinct(v.floors[0]),list=(a:unknown)=>Array.isArray(a)?a.filter((k):k is string=>typeof k==='string').map(k=>k.split(',').map(Number)):[];
 // Three sizes of the grounds have been saved: the first small one, then 83 squares wide, now 91
 const current=precinct.v===3;
 const at=(x:number,y:number)=>{if(current)return {x,y};const p=movedWest(precinct.v===2?{x:x-41,y:y-20}:{x:x-20,y:y-5});return onMap(p.x,p.y);};
 // The water first: what was marked on a drained bed has to find it drained
 const ponds=readPonds((rest as {ponds?:unknown}).ponds);if(ponds)applyPonds(floor,ponds);
 for(const [a,b] of list(precinct.chalk)){const {x,y}=at(a,b);if(open(floor.tiles[y]?.[x]))chalkPrecinct(floor,x,y,{chalkMark:true});}
 for(const [a,b] of list(precinct.taken)){const {x,y}=at(a,b),l=floor.tiles[y]?.[x]?.loot;if(l)chalkPrecinct(floor,x,y,{loot:{...l,collected:true}});}
 if(precinct.gate===true)openMainGate(floor);
 // A beast that remembers places keeps its home and its wounds; what it last heard or meant to do is forgotten
 const memory=(m:any)=>{const home=at(m.homeX,m.homeY);return {homeX:home.x,homeY:home.y,...(m.retreatWound&&{retreatWound:true}),...(m.rangedWound&&{rangedWound:true})};};
 // Nothing loose comes back standing in deep water, whatever the save says; the party may be swimming there
 const sunk=(o:any)=>o?.floor===PRECINCT&&!!floor.tiles[o.y]?.[o.x]?.site?.startsWith('piscina');
 // Ground that has since become the wall or a grave of the churchyard
 const buried=(o:any)=>o?.floor===PRECINCT&&floor.tiles[o.y]?.[o.x]?.site==='hrbitov';
 // Ground the author has since grown over in the editor
 const grown=(o:any)=>o?.floor===PRECINCT&&floor.tiles[o.y]?.[o.x]?.kind==='bush_wall'&&grownOver(o.x,o.y);
 const place=(o:any)=>{if(current&&(sunk(o)||buried(o)||grown(o)))return {...o,...footing(floor,o.x,o.y)};if(current||o?.floor!==PRECINCT||!Number.isInteger(o.x)||!Number.isInteger(o.y))return o;const p=at(o.x,o.y);return {...o,...footing(floor,p.x,p.y),...(o.roam&&{roam:memory(o.roam)})};};
 return {...(current&&!buried(rest)&&!grown(rest)?rest:place(rest)),...(Array.isArray(rest.enemies)&&{enemies:rest.enemies.map(place)}),...(Array.isArray(rest.containers)&&{containers:rest.containers.map(place)}),
  ...(Array.isArray(rest.crates)&&{crates:rest.crates.map(place)}),...(rest.friendlyCat&&{friendlyCat:place(rest.friendlyCat)}),floors:{...v.floors,[PRECINCT]:floor}};
}
/** Writes into a copy of the one row, the shared map stays clean. */
export function chalkPrecinct(f:FloorMap,x:number,y:number,patch:Partial<DungeonTile>):void{
 f.tiles=f.tiles.slice();f.tiles[y]=f.tiles[y].slice();f.tiles[y][x]={...f.tiles[y][x],...structuredClone(patch)};
}
export type HomeDoor=typeof HOME_DOORS[number];
/** The door the party stands in or faces, and which side of it they are on. */
export function homeDoor(s:Pick<GameState,'floor'|'x'|'y'|'dir'>):{door:HomeDoor;leaving:boolean}|null{
 const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][s.dir],near=(p:{x:number;y:number})=>s.x===p.x&&s.y===p.y||s.x+dx===p.x&&s.y+dy===p.y;
 for(const door of HOME_DOORS){
  if(s.floor===MONASTERY_FLOOR&&near(door.inside))return {door,leaving:true};
  if(s.floor===door.floor&&near(door.floor===PRECINCT?onMap(door.door.x,door.door.y):door.door))return {door,leaving:false};
 }
 return null;
}
export const outside=(d:HomeDoor)=>d.floor===PRECINCT?{...onMap(d.out.x,d.out.y),dir:d.out.dir}:{...d.out};
