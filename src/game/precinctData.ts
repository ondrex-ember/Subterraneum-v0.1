import {HOME_POS,MONASTERY_FLOOR} from './monasteryData';
import {SILVA_ARBORETUM_ROWS,SILVA_EXTENSION_ROWS,SILVA_ORIGINAL_ROWS,type SilvaTile} from './silvaData';
import type {Direction,DungeonTile,FloorMap,FloorRoomZone,GameState,TileNote} from './types';

/** The whole abbey inside its walls, one square = 3 m, in the coordinates of the common plan: the Foculus begins at 1,1.
 * This is the fixed core: rooms, gardens and forest stay where they are, building sites get their houses later. */
export const PRECINCT=-2 as const;
export const PLAN={x0:-20,y0:-5,x1:28,y1:37} as const;
export const PRECINCT_W=PLAN.x1-PLAN.x0+1,PRECINCT_H=PLAN.y1-PLAN.y0+1;
/** From the plan to the squares of the map. */
export const onMap=(x:number,y:number)=>({x:x-PLAN.x0,y:y-PLAN.y0});

export type SiteStyle='found'|'cloister'|'church'|'ruin'|'yard'|'well'|'gate'|'beds'|'orchard'|'graves'|'built';
export interface Site {id:string;x:number;y:number;w:number;h:number;style:SiteStyle;name:string;latin:string;body:string;more?:readonly (readonly [number,number,number,number])[];sign?:false}
export const SITES:readonly Site[]=[
 {id:'foculus',x:0,y:0,w:13,h:7,style:'built',name:'Foculus a kuchyně',latin:'FOCULUS · COQUINA',body:'Za zdí je teplo. Dovnitř se jde jižními dveřmi ze zahrady.',sign:false},
 {id:'hibernaculum',x:6,y:7,w:7,h:3,style:'built',name:'Zimní zahrada',latin:'HIBERNACULUM',body:'Za vysokými okny je vidět zelené truhlíky. Dveře má na západ, do arboreta.',sign:false},
 {id:'refectorium',x:13,y:0,w:5,h:10,style:'built',name:'Refektář',latin:'REFECTORIUM',body:'Jídelna bratří. Chodí se do ní z kuchyně nebo ze zimní zahrady.',sign:false},
 {id:'dvur',x:-19,y:-3,w:12,h:13,style:'yard',name:'Hospodářský dvůr',latin:'CURIA RUSTICA',body:'Chlévy, stáj, kurník, holubník a humno. Zatím stojí ohrada a první kolny, zbytek je vytyčený kolíky.'},
 {id:'studna',x:-11,y:11,w:2,h:2,style:'well',name:'Studna',latin:'PUTEUS',body:'Voda je hluboko a studená. Rumpál vrže tak, že je ho slyšet až u brány.',sign:false},
 {id:'konvrsi',x:-6,y:1,w:4,h:12,style:'found',name:'Dům konvršů',latin:'DOMUS CONVERSORUM',body:'Základy domu pro bratry laiky. Zdi budou stát hned u zahrady, aby to měli blízko k práci.'},
 {id:'kolar',x:-19,y:13,w:5,h:5,style:'found',name:'Kolárenský dvůr',latin:'CURIA CARPENTARII',body:'Kolář už má kůlnu, dům mu teprve vyměřili.'},
 {id:'brana',x:-19,y:20,w:2,h:1,more:[[-19,22,2,1]],style:'gate',name:'Brána',latin:'PORTA',body:'Hlavní brána na cestu do vsi. Přes noc je zavřená a fortnýř na klepání neslyší.',sign:false},
 {id:'hospoda',x:-19,y:25,w:5,h:3,style:'found',name:'Hospoda',latin:'TABERNA',body:'Sklep je vykopaný, šenk zatím jen slíbený.'},
 {id:'obchod',x:-19,y:29,w:5,h:3,style:'found',name:'Obchod',latin:'MERCATORIUM',body:'Tady se bude prodávat, co klášter sám nespotřebuje.'},
 {id:'opat',x:-11,y:14,w:4,h:4,style:'found',name:'Dům opata',latin:'DOMUS ABBATIS',body:'Základy opatova domu. Kámen je opracovaný pečlivěji než jinde.'},
 {id:'bednar',x:-11,y:19,w:4,h:4,style:'found',name:'Bednářská dílna',latin:'DOLIARIA',body:'Hromady dubových dužin čekají na střechu.'},
 {id:'ubytovna',x:-11,y:25,w:4,h:4,style:'found',name:'Ubytovna',latin:'HOSPITIUM',body:'Dům pro hosty. Zatím by přespali jen pod lešením.'},
 {id:'cellarium',x:-4,y:15,w:4,h:10,style:'found',name:'Cellarium',latin:'CELLARIUM',body:'Sklady a vinný sklep. Dolů už vedou schody, nahoře chybí strop.'},
 {id:'ambit',x:1,y:15,w:11,h:11,style:'cloister',name:'Ambit',latin:'AMBITUS',body:'Křížová chodba kolem rajského dvora. Nad její severní částí bude knihovna a scriptorium.'},
 {id:'hovorna',x:13,y:15,w:4,h:2,style:'found',name:'Hovorna',latin:'LOCUTORIUM',body:'Jediné místo v klauzuře, kde se bude smět mluvit nahlas.'},
 {id:'kapitula',x:13,y:17,w:4,h:4,style:'found',name:'Kapitulní síň',latin:'CAPITULUM',body:'Tady se bude každý den číst kapitola řehole a mluvit o tom, co je potřeba.'},
 {id:'scrinium',x:13,y:21,w:4,h:2,style:'found',name:'Scrinium Abbatis',latin:'SCRINIUM ABBATIS',body:'Malá pevná místnost pro listiny. Zdi budou silnější než u sousedů.'},
 {id:'sakristie',x:13,y:23,w:4,h:3,style:'found',name:'Sakristie',latin:'SACRISTIA',body:'Přiléhá ke kostelu. Budou v ní roucha a nádoby.'},
 {id:'kostel',x:-4,y:27,w:18,h:6,more:[[14,28,3,4]],style:'church',name:'Kostel',latin:'ECCLESIA',body:'Dvě řady sloupů už mají patky. Jeřáb stojí, zdi rostou o pár loktů za léto.'},
 {id:'hrbitov',x:-4,y:34,w:16,h:3,style:'graves',name:'Hřbitov vsi',latin:'COEMETERIUM',body:'Dřevěné kříže, jména na nich déšť už skoro smyl.'},
 {id:'kridlo',x:3,y:-4,w:3,h:4,style:'found',name:'Severní křídlo',latin:'ALA SEPTENTRIONALIS',body:'Schodiště ke křovinám je hotové, křídlo kolem něj se teprve staví.'},
 {id:'staryKostel',x:7,y:-4,w:6,h:3,style:'ruin',name:'Starý kostel',latin:'ECCLESIA GODEFRIDI',body:'Zbytky Godefridova kostela. Kámen z něj mizí do nových staveb.'},
 {id:'pekar',x:14,y:-4,w:4,h:3,style:'found',name:'Pekařský dvůr',latin:'PISTRINUM',body:'Pec se staví jako první, bez ní by dům neměl smysl.'},
 {id:'kovarna',x:20,y:-4,w:4,h:3,style:'found',name:'Dvůr u zdi · kovárna',latin:'FABRICA',body:'Kovárna patří ke zdi, daleko od slámy.'},
 {id:'zvonar',x:25,y:-4,w:3,h:3,style:'found',name:'Zvonařský dvůr',latin:'CAMPANARIA',body:'Jáma na formu je vykopaná. Na zvon se teprve sbírá.'},
 {id:'osetrovna',x:20,y:1,w:8,h:5,style:'found',name:'Ošetřovna a lázeň',latin:'INFIRMARIUM',body:'Stojí stranou, aby nemocní měli klid a zdraví nenastydli.'},
 {id:'zahradaOsetrovny',x:20,y:7,w:8,h:4,style:'beds',name:'Zahrádka ošetřovny',latin:'HERBULARIUS',body:'Záhony léčivých bylin, oplocené proutím.'},
 {id:'zelna',x:20,y:12,w:8,h:6,style:'beds',name:'Zelná zahrada',latin:'HORTUS',body:'Zelí, pór a řepa. Kuchyně sem posílá dvakrát denně.'},
 {id:'sad',x:20,y:19,w:8,h:13,style:'orchard',name:'Sad a včelín',latin:'POMARIUM',body:'Jabloně a hrušně v řadách, na jihu u plotu včelí úly.'},
];
export const siteById=(id:string)=>SITES.find(s=>s.id===id);
const NOTES:Record<string,TileNote>=Object.fromEntries(SITES.map(s=>[s.id,{title:s.name,latin:s.latin,body:s.body}]));
const rects=(s:Site)=>[[s.x,s.y,s.w,s.h] as const,...(s.more??[])];

/** Doors between the rooms of the monastery and the open air. `out` is the square one stands on before the door outside. */
export const HOME_DOORS=[
 {inside:{x:3,y:6},enter:{x:HOME_POS.entry.x,y:HOME_POS.entry.y,dir:HOME_POS.entry.dir},floor:PRECINCT,door:{x:3,y:6},out:{x:3,y:7,dir:2 as Direction},leave:'Vyjít do klášterní zahrady',come:'Vejít do Foculu',left:'Vyšel jsi jižními dveřmi do klášterní zahrady.',entered:'Vešel jsi do Foculu. V krbu praská dřevo.'},
 {inside:{x:6,y:8},enter:{x:7,y:8,dir:1 as Direction},floor:PRECINCT,door:{x:6,y:8},out:{x:5,y:8,dir:3 as Direction},leave:'Vyjít do arboreta',come:'Vejít do zimní zahrady',left:'Zavřel jsi za sebou dveře zimní zahrady. Venku voní hlína a listí.',entered:'Vešel jsi do zimní zahrady. Vzduch je tu vlhký a teplý.'},
 {inside:{x:6,y:2},enter:{x:6,y:3,dir:2 as Direction},floor:0,door:null,out:{x:HOME_POS.garden.x,y:HOME_POS.garden.y,dir:HOME_POS.garden.dir},leave:'Vyjít severním křídlem do křovin',come:'Vystoupat do Foculu a kuchyně',left:'Prošel jsi severním křídlem a sešel po schodech do křovin.',entered:'Po kamenných schodech jsi vstoupil do kláštera. Ve Foculu žhne krb, vedle voní kuchyně.'},
] as const;

/** The gate in the north wall, and the gap in the scrub behind the abbey that leads to it. */
export const NORTH_GATE={x:-1,y:-5} as const,SCRUB_GATE={x:6,y:7} as const;

const GARDEN={x0:-2,y0:7,x1:3,y1:12};
const BEDS=new Set([-2,-1,1,2].flatMap(x=>[8,9,11,12].map(y=>x+','+y)));
/** Trees and rocks standing in the way; everything else in the arboretum and the forest is free to walk. */
const STANDING:Record<string,string>={
 '4,7':'oak_wide','4,9':'birch_tall','4,11':'beech_fork','6,11':'beech_moss','8,10':'oak_old','8,12':'rock_boulder',
 '10,10':'beech_old','11,12':'rock_outcrop','12,10':'spruce_tall','13,12':'beech_giant','15,11':'wayside_shrine','15,12':'fir_tall','17,10':'birch_tall','17,12':'beech_arch',
 '4,13':'beech_arch','5,13':'rock_long','6,13':'birch_bent','8,13':'oak_wide','9,13':'rock_moss','10,13':'fir_tall','11,13':'spruce_tall','12,13':'beech_moss','13,13':'rock_ledge','14,13':'fir_tall','15,13':'birch_tall','16,13':'beech_old','17,13':'spruce_tall','18,13':'oak_old',
 '18,9':'fir_tall','18,10':'beech_fork','18,12':'spruce_young',
};
const LYING:Record<string,string>={'5,7':'grass_patch','5,9':'fern_green','9,10':'grass_patch','6,12':'moss_pad','11,10':'fungi_cluster','13,10':'fern_green','14,12':'log_dark','16,12':'twigs_birch','10,12':'fern_dry','16,11':'moss_rocks','13,11':'root_steps'};
const TRAIL=new Set(['5,8','4,8','5,9','5,10','4,10','5,11','5,12','4,12','6,10','7,10','7,11','6,12','7,12','7,13','8,11','9,11','10,11','11,11','12,11','12,12','13,11','14,11','14,10','15,10','16,10','16,11','17,11','18,11']);
export const WOODS={x0:4,y0:7,x1:18,y1:13} as const;
/** The strip of the arboretum along the garden, its wider part to the south, and the forest behind. */
export function woodland(x:number,y:number):'arboretum'|'forest'|null{
 if(y===13&&x>=4&&x<=18||x===18&&y>=9&&y<=12)return x<=9?'arboretum':'forest';
 if(x>=4&&x<=5&&y>=7&&y<=9||x>=4&&x<=9&&y>=10&&y<=12)return 'arboretum';
 return x>=10&&x<=17&&y>=10&&y<=12?'forest':null;
}
function silvaFor(x:number,y:number,blocked:boolean):SilvaTile{
 const k=x+','+y,n=((x+40)*71+(y+40)*131)%65536,trail=TRAIL.has(k),forest=woodland(x,y)==='forest';
 const asset=blocked?STANDING[k]:LYING[k];
 return {ground:trail?'path':forest?(n%3?'leaves':'needles'):n%4===0?'moss':'leaves',density:blocked?'dense':trail?'clearing':forest?'sparse':'clearing',bank:blocked?.30+(n%5)*.08:trail?.10:.15,
  ...(trail?{pathWidth:forest?1.7:2.1,pathCurve:((n%5)-2)*.12}:{}),...(asset?{asset,scale:blocked?.80+(n%4)*.08:.72,rotation:(n*19)%360,seed:n}:{})};
}
/** Ways trodden between the sites. */
const WAYS:readonly (readonly [number,number,number,number])[]=[
 [-1,-4,-1,6],[-7,-4,-7,13],[-6,14,-6,33],[-19,10,-7,10],[-13,11,-13,33],[-18,21,-13,21],[-13,23,-6,23],[-7,14,19,14],
 [0,15,0,26],[12,15,12,26],[-6,26,19,26],[-13,33,19,33],[19,-4,19,33],[6,-1,19,-1],[19,0,27,0],[19,6,27,6],[19,11,27,11],[19,18,27,18],[-2,7,3,7],[0,7,0,13],[3,7,3,13],[-2,10,3,10],[-7,-4,2,-4],[18,14,18,14],
];
const isWay=(x:number,y:number)=>WAYS.some(([a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d);
const ROOMS:FloorRoomZone[]=[
 {id:'garden',name:'Klášterní zahrada',color:'#b9c78f',...GARDEN,y1:13},
 {id:'arboretum',name:'Arboretum',color:'#d9cc7a',x0:4,y0:7,x1:9,y1:13},
 {id:'forest',name:'Les',color:'#7f9a68',x0:10,y0:10,x1:18,y1:13},
 {id:'garth',name:'Rajský dvůr',color:'#b9c78f',x0:1,y0:15,x1:11,y1:25},
].map(r=>{const a=onMap(r.x0,r.y0),b=onMap(r.x1,r.y1);return {...r,x0:a.x,y0:a.y,x1:b.x,y1:b.y};});

let ready:FloorMap|null=null;
/** Its squares never change apart from chalk, so all states share them; see cloneState and patchTile. */
export function createPrecinct():FloorMap{
 if(ready)return {...ready};
 const sites=new Map<string,Site>();
 for(const s of SITES)for(const [x0,y0,w,h] of rects(s))for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)sites.set(x+','+y,s);
 // The garth inside the cloister is free, its walk is still a building site with one way in from the north
 for(let y=16;y<=24;y++)for(let x=2;x<=10;x++)sites.delete(x+','+y);
 sites.delete('6,15');
 const tiles:DungeonTile[][]=[];
 for(let y:number=PLAN.y0;y<=PLAN.y1;y++){
  const row:DungeonTile[]=[];
  for(let x:number=PLAN.x0;x<=PLAN.x1;x++){
   const k=x+','+y,site=sites.get(k),door=HOME_DOORS.find(d=>d.door&&d.door.x===x&&d.door.y===y),wood=woodland(x,y);
   if(door)row.push({kind:'monastery_up',note:{title:door.come,body:door.entered}});
   else if(x===NORTH_GATE.x&&y===NORTH_GATE.y)row.push({kind:'floor',yard:'path',portal:{targetFloor:0,targetX:SCRUB_GATE.x,targetY:SCRUB_GATE.y,targetDir:0,label:'Vyjít severní brankou do křovin',narrative:'Branka v severní zdi zaskřípala. Za ní začíná trní.'}});
   else if(x===PLAN.x0&&y===21)row.push({kind:'wall',site:'brana',note:NOTES.brana});
   else if(x===PLAN.x0||x===PLAN.x1||y===PLAN.y0||y===PLAN.y1)row.push({kind:'wall'});
   else if(site)row.push({kind:'fixture',site:site.id,note:NOTES[site.id]});
   else if(wood){const free=!Object.hasOwn(STANDING,k);row.push({kind:free?'floor':'bush_wall',silva:silvaFor(x,y,!free)});}
   else if(BEDS.has(k))row.push({kind:'bush_wall',yard:'bed'});
   else if(y===13&&x>=GARDEN.x0&&x<=GARDEN.x1&&x!==0&&x!==3)row.push({kind:'bush_wall',yard:'hedge'});
   else row.push({kind:'floor',yard:isWay(x,y)?'path':'grass'});
  }
  tiles.push(row);
 }
 ready={id:PRECINCT,name:'Klášter sv. Carbuncula',subtitle:'Areál uvnitř zdí · staví se',era:'L. P. 1465 · Soumrak',isOutdoors:true,width:PRECINCT_W,height:PRECINCT_H,tiles,explored:tiles.map(r=>r.map(()=>true)),
  entryFromBelow:{...onMap(3,7),dir:2},rooms:ROOMS};
 return {...ready};
}

const plainScrub=(f:FloorMap)=>f.isOutdoors&&f.width===9&&[8,16,24].includes(f.height)&&SILVA_ORIGINAL_ROWS.slice(0,7).every((row,y)=>[...row].every((c,x)=>(c==='#')===(f.tiles[y][x].kind==='bush_wall')));
/** The scrub used to run on into the forest and the arboretum, which would have lain in the middle of the abbey. Such
 * a map is cut back to the scrub and gets a gate; one that the author has redrawn is left alone. */
function cutScrub(f:FloorMap):boolean{
 if(!plainScrub(f))return false;
 const rows=[...SILVA_ORIGINAL_ROWS.slice(0,7),...SILVA_EXTENSION_ROWS.slice(0,8),...SILVA_ARBORETUM_ROWS];
 if(f.height>8&&!rows.slice(8,f.height-1).every((row,y)=>[...row].every((c,x)=>(c==='#')===(f.tiles[y+8][x].kind==='bush_wall'))))return false;
 f.tiles=f.tiles.slice(0,8);f.explored=f.explored.slice(0,8);f.height=8;delete f.rooms;
 f.tiles[7]=Array.from({length:9},(_,x):DungeonTile=>x!==SCRUB_GATE.x?{kind:'bush_wall'}:{kind:'floor',portal:{targetFloor:PRECINCT,...(({x,y})=>({targetX:x,targetY:y}))(onMap(NORTH_GATE.x,NORTH_GATE.y+1)),targetDir:2,label:'Vejít brankou do kláštera',narrative:'Prošel jsi brankou v severní zdi. Před tebou se staví klášter.'}});
 return true;
}
/** Adds the abbey grounds to a new game and to an older save. Whoever was standing in the old forest finds himself in the
 * new one, whoever was in the arboretum stays in the arboretum. */
export function installPrecinct(s:Pick<GameState,'floors'>&Partial<Pick<GameState,'floor'|'x'|'y'|'dir'|'enemies'|'containers'>>):void{
 const scrub=s.floors[0],tall=scrub?.height??0;
 if(!s.floors[PRECINCT])s.floors[PRECINCT]=createPrecinct();
 if(!scrub||tall===8&&scrub.tiles[7][SCRUB_GATE.x]?.portal)return;
 if(!cutScrub(scrub))return;
 const moved=(y:number)=>y>=15?onMap(5,10):onMap(11,11);
 if(s.floor===0&&s.y!==undefined&&s.y>=8){Object.assign(s,moved(s.y),{floor:PRECINCT});}
 for(const e of s.enemies??[])if(e.floor===0&&e.y>=8){e.x=4;e.y=2;delete e.roam;}
 for(const c of s.containers??[])if(c.floor===0&&c.y>=8){Object.assign(c,moved(c.y));c.floor=PRECINCT;}
}
/** What a save keeps of the grounds: only the chalk. The rest is built again on load. */
export function foldPrecinct<T extends {floors?:Record<number,FloorMap>}>(s:T):T{
 const f=s.floors?.[PRECINCT];if(!f)return s;
 const chalk:string[]=[];f.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(t.chalkMark)chalk.push(x+','+y);}));
 const {[PRECINCT]:_,...floors}=s.floors!;
 return {...s,floors,precinct:{chalk}};
}
export function unfoldPrecinct(s:unknown):unknown{
 const v=s as {floors?:Record<number,FloorMap>;precinct?:{chalk?:unknown}}|null;
 if(typeof v!=='object'||v===null||!v.precinct||typeof v.floors!=='object'||v.floors===null)return s;
 const {precinct,...rest}=v,floor=createPrecinct(),chalk=Array.isArray(precinct.chalk)?precinct.chalk.filter((k):k is string=>typeof k==='string'):[];
 for(const k of chalk){const [x,y]=k.split(',').map(Number);if(floor.tiles[y]?.[x]?.kind==='floor')chalkPrecinct(floor,x,y,{chalkMark:true});}
 return {...rest,floors:{...v.floors,[PRECINCT]:floor}};
}
/** Writes into a copy of the one row, the shared map stays clean. */
export function chalkPrecinct(f:FloorMap,x:number,y:number,patch:Partial<DungeonTile>):void{
 f.tiles=f.tiles.slice();f.tiles[y]=f.tiles[y].slice();f.tiles[y][x]={...f.tiles[y][x],...structuredClone(patch)};
}
export type HomeDoor=typeof HOME_DOORS[number];
/** The door the party stands in or faces, and which side of it they are on. */
export function homeDoor(s:Pick<GameState,'floor'|'x'|'y'|'dir'>):{door:HomeDoor;leaving:boolean}|null{
 const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][s.dir],near=(x:number,y:number)=>s.x===x&&s.y===y||s.x+dx===x&&s.y+dy===y;
 for(const door of HOME_DOORS){
  if(s.floor===MONASTERY_FLOOR&&near(door.inside.x,door.inside.y))return {door,leaving:true};
  if(s.floor===PRECINCT&&door.floor===PRECINCT&&door.door){const p=onMap(door.door.x,door.door.y);if(near(p.x,p.y))return {door,leaving:false};}
 }
 return null;
}
export const outside=(d:HomeDoor)=>d.floor===PRECINCT?{...onMap(d.out.x,d.out.y),dir:d.out.dir}:{...d.out};
