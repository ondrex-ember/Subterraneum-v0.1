import {applyCellaLayout,showCellaMap,SHIPPED_CELLA_LAYOUT,type CellaLayout} from './cellaLayout';
import type {HomeChest} from './stores';
import type {ItemId} from './itemCatalog';
import {burnStove,stoveLit,type StoveOp,type StoveState} from './stove';
import {createWinterGarden,TROUGH_COUNT,TROUGH_FIRST_X,TROUGH_Y,type GardenAction,type WinterGarden} from './winterGarden';
import type { Direction, DungeonTile, FloorMap, FloorRoomZone, GameState, TileNote } from './types';

export const MONASTERY_FLOOR=-1 as const;
export type FacilityId='desk'|'bookshelf'|'cabinet'|'armory'|'toolCabinet'|'bed'|'washstand'|'tray'|'cellaWindow'|'roundWindow'|'vestiary'|'woodpile'|'wingStairs'|'hearth'|'window'|'gardenWindow'|'tea'|'drying'|'incense'|'bench'|'shelves'|'gossip'|'cookfire'|'blackKitchen'|'smokehouse'|'lordKitchen'|'cheese'|'pantry'|'trough'|'abbotTable'|'refectoryTable'|'pulpit'|'herbShelf'|'chest'|'stove';
export type FuelId='stick'|'log'|'charcoal'|'wood';
export const FUEL_SECONDS:Record<FuelId,number>={stick:3600,log:14400,charcoal:28800,wood:7200};
export const FUEL_LABEL:Record<FuelId,string>={stick:'Větev',log:'Kulatina',charcoal:'Uhel',wood:'Dřevo'};
export const HOME_FUEL_MAX=86400;
/** The north wing stands on the common plan at x 3-7, y -11 to -1. Floor -1 has no room above its first row, so the wing
 * is kept far to the right, beyond the scenery behind the windows, and moved by this much; the map draws it in its true place. */
export const WING={dx:42,dy:11,x0:45} as const;
/** The player's own room west of the Foculus: plan x -6 to 0, y 0 to 6. Floor -1 has no column left of the Foculus, so it
 * is kept to the right, between the refectory and the north wing, and reached by the door in the Foculus' west wall. */
export const CELLA={dx:35,x0:29,x1:35,y0:0,y1:6} as const;
/** Grid squares under its two windows: the bifora to the south, the round one to the west. */
export const CELLA_WINDOW={x:32,y:5} as const,CELLA_ROSE={x:30,y:2} as const;
/** Where one stands at the desk, and where setting out from it leads: the cave, below the Refuge. */
export const CELLA_DESK={x:30,y:1,dir:3} as const,DESK_OUT={floor:3,x:8,y:25,dir:0} as const;
/** Three bookcases along the north wall; the first shares the corner with the desk. */
export const CELLA_BOOKSHELVES=[{x:30,y:1,dir:0},{x:31,y:1,dir:0},{x:32,y:1,dir:0}] as const;
/** The stool is kept clear of the north-wall bookcase, still within the selected square. */
export const CELLA_DESK_ALONG_OFFSET=.25;
export function wallFacilityFacing(tile:DungeonTile|null|undefined,dir:Direction):FacilityId|undefined{
  if(tile?.wallFacility?.face===dir)return tile.wallFacility.facility;
  return tile?.wallFacilities?.find(w=>w.face===dir)?.facility;
}
export const inCella=(x:number)=>x>=CELLA.x0&&x<=CELLA.x1+.5;
/** The fire the HUD watches at home, in percent of a day: the stove in the Cella, elsewhere the hearth of the Foculus. */
export const houseGlow=(s:{x:number;monastery:MonasteryState})=>{
  if(!inCella(s.x))return {label:'Žár krbu',pct:s.monastery.fuel/864};
  return {label:'Žár kamen',pct:stoveLit(s.monastery.stove)?s.monastery.stove!.heat/864:0};
};
/** First column of the refectory. */
export const REFECTORY_X=13;
export const HOME_POS={entry:{x:3,y:6,dir:0 as Direction},preview:{x:3,y:5,dir:0 as Direction},garden:{x:6,y:4,dir:3 as Direction},hatch:{x:1,y:3,dir:1 as Direction},cellar:{x:3,y:8,dir:0 as Direction}};
export const FACILITIES:Record<FacilityId,{label:string;latin:string;description:string}> = {
  desk:{label:'Psací stůl',latin:'SCRIPTORIUM MEUM',description:'Šikmá pulpitní deska z dubu, kalamář, brky a svíce. Leží tu tvůj Deník a vedle něj Kniha zakázek.'},
  bookshelf:{label:'Knihovnička',latin:'ARMARIUM LIBRORUM',description:'Dubové police s vazbami v kůži, kodexy a pergamenovými svitky převázanými řemínkem. Některé tu leží, jiné čekají na četbu.'},
  cabinet:{label:'Skříňka',latin:'ARMARIOLUM',description:'Úzká skříňka s kovanými závěsy. Uvnitř je čistá košile, náhradní řemen a krabička s křesadlem.'},
  armory:{label:'Skříň na zbraně',latin:'ARMAMENTARIUM',description:'Vysoká dubová skříň s dveřmi dokořán. Visí tu od každé zbraně jedna a nikdy neubude. Co si vezmeš, je jen půjčené: do Scriptoria to neodejde.'},
  toolCabinet:{label:'Skříň na nářadí',latin:'INSTRUMENTA',description:'Krumpáče a louče. Věci k práci, kterými se dá v nouzi i bít. Co si vezmeš, je jen půjčené: do Scriptoria to neodejde.'},
  stove:{label:'Kachlová kamna',latin:'FORNAX',description:'Zelená kachlová kamna na kamenném soklu a vedle nich proutěný koš na polena. Chtějí dřevo, troud a jiskru z křesadla.'},
  bed:{label:'Postel',latin:'LECTUS',description:'Dubové lůžko se slamníkem, lněným prostěradlem a vlněnou přikrývkou. Tvrdé, ale tvoje.'},
  washstand:{label:'Umyvadlo',latin:'LAVABUM',description:'Cínová mísa na stolku, džbán studené vody a lněný ručník. Ráno se tu lámou ledové střípky.'},
  tray:{label:'Tác s jídlem',latin:'PRANDIUM',description:'Dřevěný tác s chlebem, kusem sýra, cibulí a džbánkem slabého piva. Někdo z kuchyně na tebe myslel.'},
  cellaWindow:{label:'Okno cely',latin:'FENESTRA CELLAE',description:'Dvojité gotické okno s okenicemi, jako ve Foculu. Hledí k jihu do zahrady.'},
  roundWindow:{label:'Kulaté okno',latin:'OCULUS',description:'Kruhové okno s kamenným křížem a lomenými oblouky mezi rameny. Večer jím padá poslední světlo na podlahu.'},
  hearth:{label:'Hřejivý krb',latin:'FOCULUS',description:'Vestavěný kamenný krb s gotickou kružbou a zděným komínem. Větví, kulatinou, uhlem a dřevem udržuješ žár; z popelníku lze vymést popel i saze.'},
  window:{label:'Okenice a bifora',latin:'FENESTRA',description:'Olověné tabulky v gotickém ostění. Okenice lze otevřít a zavřít. V této ukázce venku zůstává soumrak.'},
  gardenWindow:{label:'Jednokřídlové okno do zahrady',latin:'FENESTRA HORTI',description:'Otevíravé gotické okno s olověnými tabulkami, kamenným ostěním a výhledem do klášterní zahrady.'},
  tea:{label:'Čaj a kávovina',latin:'INFUSIO',description:'Konvice, voda, heřmánek, tymián a lípa; pražené žaludy a cikorka. Připrav si nápoj u teplého krbu.'},
  drying:{label:'Sušárna',latin:'SICCATORIUM',description:'Na trámu jsou zavěšené svazky bylin. V Scriptoriu se zde zpracovávají rostliny v samostatných dávkách.'},
  incense:{label:'Kadidlo',latin:'THURIBULUM',description:'Závěsná kadidelnice a uhlíky. Kadidlo je samostatná zásoba; kouř je viditelný jen po jeho použití.'},
  bench:{label:'Lavice u ohně',latin:'QUIES',description:'Místo pro odpočinek, čtení a pohled do plamenů. U ohně se odvíjí čas této lokální výpravy.'},
  shelves:{label:'Domácí nádoby a zásoby',latin:'UTENSILIA',description:'Dřevěné police s keramikou, lněné plátno, koše a palivo. Zásoby Foculu jsou oddělené od vybavení do podzemí.'},
  gossip:{label:'U ohně se šeptá…',latin:'FAMA',description:'U ohně se budou zobrazovat zvěsti z Chroniconu a GossipMillu. Tato místnost zatím nečte živý svět ani nevytváří falešné zprávy.'},
  cookfire:{label:'Ohniště a kotlík',latin:'COQUINA · TIER I',description:'Trojnožka, železný kotlík a žhavé uhlíky. Ukázkový recept ovesná kaše používá dvě dávky ovsa a jednu soli.'},
  blackKitchen:{label:'Černá kuchyně',latin:'COQUINA · TIER II',description:'Pec a široký soplouch odvádějí kouř. V originále je lepším stupněm uzení po odemčení Tacuinum Sanitatis.'},
  smokehouse:{label:'Soplouch udírny',latin:'COQUINA · TIER III',description:'Uzavřený průhled do technologické komory udírny; původní hra ji staví samostatně. Zde je předvedena jako související stanice za kuchyní.'},
  lordKitchen:{label:'Panská kuchyně',latin:'COQUINA · TIER IV',description:'Velký hmoždíř na koření a rožeň, recepty Platiny pro slavnostní tabuli. V ukázce lze připravit mandlovou pastu.'},
  cheese:{label:'Sýrárna',latin:'CASEARIUM',description:'Police pro zrající bochníky sýra, samostatný systém Casearium. Je zde jen návštěvnická ukázka; produkce a dozrávání zůstávají ve Scriptoriu.'},
  pantry:{label:'Přípravný stůl a zásoby',latin:'PROMPTUARIUM',description:'Dřevěná deska, keramika, koše s chlebem, cibulí a solí. Všechny položky patří pouze lokálnímu prototypu.'},
  trough:{label:'Truhlík s bylinami',latin:'HIBERNACULUM',description:'Dubový truhlík pod oknem na jih. Bratři sem kdysi na podzim odstavili pár nádob a zjistili, že bylinám se tu daří i v zimě.'},
  herbShelf:{label:'Police bylináře',latin:'ARMARIUM HERBARUM',description:'Džbány, svazky sušených bylin a čisté hadry. Před cestou dolů si tu můžeš připravit jeden obvaz navíc.'},
  chest:{label:'Truhla',latin:'ARCA',description:'Dubová truhla s železným kováním. Co do ní uložíš, počká tu i na příští výpravu a neztratí se, ani když dole padnete.'},
  abbotTable:{label:'Opatův stůl',latin:'MENSA ABBATIS',description:'Stůl na stupni pod křížem. Sedává tu opat a hosté, které k sobě pozve. Lněný ubrus je čistý, i když dnes nikdo nepřijde.'},
  refectoryTable:{label:'Stůl bratří',latin:'MENSA FRATRUM',description:'Dlouhý dubový stůl a lavice jen u zdi. Bratři sedí bok po boku a hledí do síně. Při jídle se mlčí, o chléb se žádá znamením ruky.'},
  vestiary:{label:'Věšák a boty',latin:'VESTIARIUM',description:'Vlněné pláště s kapucí, slaměné klobouky a řada zablácených bot. Kdo jde ven, vezme si, co mu padne.'},
  woodpile:{label:'Zásoba dřeva',latin:'LIGNARIUM',description:'Naštípaný buk vyrovnaný až po parapet. Odtud se nosí ke krbu do Foculu.'},
  wingStairs:{label:'Schody do patra',latin:'SCALA',description:'Úzké schody podél zdi. Dveře nahoře jsou zamčené a pod nimi je proužek světla.'},
  pulpit:{label:'Pult předčitatele',latin:'LECTOR MENSAE',description:'Zatímco ostatní mlčky jedí, jeden z bratří tu čte nahlas. Po týdnu ho vystřídá další, tak to chce Řehole svatého Benedikta v kapitole 38. Na pultu leží otevřená kniha.'},
};
export type LocalJobId='tea'|'coffee'|'porridge'|'smoked'|'cured'|'almond';
export type HomeJob={id:LocalJobId;readyAt:number;collected:boolean};
export type HomeStock=Record<FuelId|'water'|'chamomile'|'acorn'|'oats'|'salt'|'saltedPork'|'almond'|'incense'|'ash'|'carbonBlack'|'tea'|'coffee'|'porridge'|'smoked'|'cured'|'almondPaste',number>;
export interface MonasteryState {
  time:number; fuel:number; windowOpen:boolean; gardenWindowOpen:boolean; candleLit:boolean; incenseUntil:number; lastSweep:number|null;
  stock:HomeStock; jobs:HomeJob[];
  /** Optional: expeditions saved before the Winter Garden get it on load. */
  garden?:WinterGarden;
  /** Optional: the shutters of the Cella, open unless closed. */
  cellaWindowOpen?:boolean;
  /** Optional: the chest in the Cella. No places = none has been made yet. */
  chest?:HomeChest;
  /** Optional: the tiled stove of the Cella and its basket. Missing = cold and empty. */
  stove?:StoveState;
}
export function createMonasteryState():MonasteryState {
  return {time:0,fuel:8*3600,windowOpen:true,gardenWindowOpen:true,candleLit:true,incenseUntil:0,lastSweep:null,
    stock:{stick:5,log:3,charcoal:1,wood:2,water:5,chamomile:3,acorn:3,oats:6,salt:4,saltedPork:3,almond:6,incense:3,ash:0,carbonBlack:0,tea:0,coffee:0,porridge:0,smoked:0,cured:0,almondPaste:0},jobs:[],garden:createWinterGarden()};
}
export function facilityNote(id:FacilityId):TileNote {
 const f=FACILITIES[id];return {title:f.label,body:f.description,latin:f.latin,facility:id};
}
/** Foculus and kitchen, the refectory behind the kitchen's east wall and the Winter Garden below the kitchen. */
const rows=[
  '##################################################',
  '#DWHES#O.K.U#.AA.#############.....###########Q.T#',
  'n.....n.....#....#############.....n##########...#',
  '#X....+.....+...J#############.....###########...#',
  '#B...I#C...P#M...#############.....###########...#',
  '#G....#...R.#M..M#############.....##########n...#',
  '###V####.####M..M#############################...#',
  '#######.....+...M#############################...#',
  '######n.....#....#############################Z..#',
  '##############################################...#',
  '################################################n#',
];
const ids:Record<string,FacilityId>={D:'drying',W:'window',H:'hearth',E:'tea',S:'shelves',B:'bench',I:'incense',G:'gossip',O:'blackKitchen',K:'cookfire',U:'smokehouse',C:'cheese',P:'pantry',R:'lordKitchen',A:'abbotTable',M:'refectoryTable',J:'pulpit',Q:'vestiary',Z:'woodpile',T:'wingStairs'};
const MONASTERY_ROOMS:FloorRoomZone[]=[
 {id:'cella',name:'Cella',color:'#b08a4a',x0:CELLA.x0,y0:CELLA.y0,x1:CELLA.x1,y1:CELLA.y1},
 {id:'foculus',name:'Foculus',color:'#b06a4a',x0:1,y0:1,x1:6,y1:6},
 {id:'coquina',name:'Kuchyně · Coquina',color:'#a87b47',x0:7,y0:1,x1:11,y1:6},
 {id:'refectorium',name:'Refektář',color:'#9a8a68',x0:12,y0:1,x1:16,y1:8},
 {id:'hibernaculum',name:'Zimní zahrada',color:'#7f9a68',x0:7,y0:7,x1:11,y1:8},
 {id:'ala',name:'Severní křídlo',color:'#8b8577',x0:WING.x0,y0:0,x1:WING.x0+4,y1:10},
];
export function createMonasteryFloor(layout:CellaLayout=SHIPPED_CELLA_LAYOUT):FloorMap {
 const tiles:DungeonTile[][]=rows.map(row=>[...row].map(c=>{
   if(c==='#')return {kind:'wall'};
   if(c==='X')return {kind:'hatch_down',note:{title:'Moravský dubový poklop',body:'Původní kovaný dubový poklop vede přímo na začátek Bertoldovy chodby v patře I.'}};
   if(c==='V')return {kind:'monastery_down',note:{title:'Dveře do zahrady',body:'Dubové dveře vedou na jih, do klášterní zahrady.'}};
   if(c==='n')return {kind:'monastery_down',note:{title:'Dveře ven',body:'Dubové dveře s kovanými závěsy.'}};
   if(ids[c])return {kind:'fixture',facility:ids[c],note:facilityNote(ids[c])};
   return {kind:'floor'};
 }));
 // Window hangs on the southern wall; the player's square stays walkable.
 tiles[5][5].wallFacility={face:2,facility:'gardenWindow'};
 // The troughs hang on the wall as well: the squares under the windows stay walkable.
 for(let i=0;i<TROUGH_COUNT;i++)tiles[TROUGH_Y][TROUGH_FIRST_X+i].wallFacility={face:2,facility:'trough'};
 tiles[7][7].wallFacility={face:3,facility:'herbShelf'};
 // The Cella: the things stand against its walls, every square stays walkable. The chest moved here from the Foculus.
 for(const [x,y,face,facility] of [[CELLA_DESK.x,CELLA_DESK.y,CELLA_DESK.dir,'desk'],[34,1,0,'cabinet'],[34,3,1,'armory'],[34,4,1,'toolCabinet'],[CELLA_ROSE.x,CELLA_ROSE.y,3,'roundWindow'],[30,3,3,'washstand'],[30,4,3,'stove'],[31,4,3,'stove'],[30,5,3,'bed'],[31,5,2,'chest'],[CELLA_WINDOW.x,CELLA_WINDOW.y,2,'cellaWindow'],[34,5,2,'tray']] as const)tiles[y][x].wallFacility={face,facility};
 // A corner can have a station on both walls. The desk remains the primary station
 // for the original downward camera glance; turning north opens the bookcase.
 for(const shelf of CELLA_BOOKSHELVES){
  const t=tiles[shelf.y][shelf.x],w={face:shelf.dir,facility:'bookshelf'} as const;
  if(t.wallFacility)(t.wallFacilities??=[]).push(w);else t.wallFacility=w;
 }
 const map:FloorMap={id:MONASTERY_FLOOR,name:'Foculus · Coquina',subtitle:'Klášter · Foculus, kuchyně, refektář, zimní zahrada a severní křídlo',era:'L. P. 1465',isOutdoors:false,width:rows[0].length,height:rows.length,tiles,explored:tiles.map(r=>r.map(()=>true)),entryFromBelow:HOME_POS.entry,rooms:MONASTERY_ROOMS.map(r=>({...r}))};
 applyCellaLayout(map,layout);return map;
}
export function currentMonasteryRoom(state:Pick<GameState,'floor'|'x'|'y'>):'cella'|'foculus'|'coquina'|'hibernaculum'|'refectorium'|'ala'|null{
  return state.floor!==MONASTERY_FLOOR?null:state.x>=WING.x0?'ala':state.x>=CELLA.x0?'cella':state.x>=REFECTORY_X-1?'refectorium':state.y>=7?'hibernaculum':state.x<6?'foculus':'coquina';
}
/** Expeditions saved with an older, smaller floor get the corridor with its troughs, the refectory, the north wing and the Cella; chalk marks stay. */
export function installWinterGarden(state:Pick<GameState,'floors'|'monastery'>&Partial<Pick<GameState,'activeInscription'>>){
  const old=state.floors[MONASTERY_FLOOR],fresh=createMonasteryFloor();
  if(old.height<fresh.height||old.width<fresh.width||old.tiles[8]?.[6]?.kind!=='monastery_down'||!old.tiles[7][7].wallFacility||old.tiles[2][0]?.kind!=='monastery_down'){
    old.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(t.chalkMark&&fresh.tiles[y]?.[x]?.kind==='floor')fresh.tiles[y][x].chalkMark=true;}));
    state.floors[MONASTERY_FLOOR]=fresh;
  }
  // The two cabinets of the Cella came later: hung on the wall of a floor already saved
  const floor=state.floors[MONASTERY_FLOOR];
  // A save never keeps things of the Cella out of sight: whoever hides them says so again (cellaFeatures.ts)
  if(floor.cellaHidden)showCellaMap(floor,[]);
  // Older saves carry an evening written into the year; the hour is the sky's to tell
  floor.era=fresh.era;
  fresh.tiles.forEach((row,y)=>row.forEach((t,x)=>{
    const w=t.wallFacility;
    if(w&&(w.facility==='armory'||w.facility==='toolCabinet'))floor.tiles[y][x].wallFacility??=w;
  }));
  // The square beside the bed, once a second bed station, is the stove's
  const stoveWall=floor.tiles[4]?.[30];
  if(stoveWall&&(!stoveWall.wallFacility||stoveWall.wallFacility.facility==='bed'))stoveWall.wallFacility={...fresh.tiles[4][30].wallFacility!};
  const stoveFront=floor.tiles[4]?.[31];
  if(stoveFront&&!stoveFront.wallFacility)stoveFront.wallFacility={...fresh.tiles[4][31].wallFacility!};
  // The desk moved from (32,1) north to (30,1) west; install only the three
  // affected stations into older saves. Keep their tile kind, chalk, notes, etc.
  const legacyDesk=old.tiles[1]?.[32]?.wallFacility?.facility==='desk';
  for(const {x,y} of CELLA_BOOKSHELVES){
    const t=floor.tiles[y][x],next=fresh.tiles[y][x];
    t.wallFacility=next.wallFacility?{...next.wallFacility}:undefined;
    if(next.wallFacilities)t.wallFacilities=next.wallFacilities.map(w=>({...w}));
    else delete t.wallFacilities;
  }
  applyCellaLayout(floor,SHIPPED_CELLA_LAYOUT);
  if(legacyDesk&&state.activeInscription?.facility==='desk')state.activeInscription=null;
  // The door at the end of the corridor is open now, its description is gone
  const read=state.activeInscription?.facility;
  if(read&&!Object.hasOwn(FACILITIES,read))state.activeInscription=null;
  state.monastery.garden??=createWinterGarden(state.monastery.time);
  if(!state.monastery.garden.linked)state.monastery.garden.prep??={done:false,rags:2,from:{}};
}
export function advanceMonastery(home:MonasteryState,seconds:number){
  const n=Math.max(0,Math.floor(seconds));
  home.time+=n;
  home.fuel=Math.max(0,home.fuel-n);
  if(home.stove)burnStove(home.stove,n);
}
export const JOB_DEFS:Record<LocalJobId,{label:string;duration:number;inputs:Partial<HomeStock>;output:keyof HomeStock;facility:FacilityId;needsFire?:boolean}> = {
 tea:{label:'Heřmánkový čaj',duration:43,inputs:{chamomile:1,water:1},output:'tea',facility:'tea',needsFire:true},
 coffee:{label:'Žaludovka',duration:43,inputs:{acorn:1,water:1},output:'coffee',facility:'tea',needsFire:true},
 porridge:{label:'Ovesná kaše',duration:3600,inputs:{oats:2,salt:1},output:'porridge',facility:'cookfire'},
 smoked:{label:'Maso ze soplouchu',duration:20*3600,inputs:{saltedPork:1},output:'smoked',facility:'blackKitchen'},
 cured:{label:'Uzené maso',duration:16*3600,inputs:{saltedPork:1,log:2},output:'cured',facility:'smokehouse'},
 almond:{label:'Mandlová pasta',duration:3600,inputs:{almond:3},output:'almondPaste',facility:'lordKitchen'},
};
export type HomeAction={kind:'take';item:ItemId}|{kind:'giveBack';item:ItemId}|{kind:'fuel';fuel:FuelId}|{kind:'sweep'}|{kind:'window'}|{kind:'candle'}|{kind:'incense'}|{kind:'wait';seconds:60|3600}|{kind:'start';job:LocalJobId}|{kind:'collect';job:LocalJobId}|{kind:'rest'}|{kind:'setOut'}|{kind:'toYard'}|{kind:'study';item:string}|{kind:'stove';op:StoveOp}|GardenAction;
export function canStartJob(home:MonasteryState,id:LocalJobId):boolean {
 const d=JOB_DEFS[id];return (!d.needsFire||home.fuel>0)&&!home.jobs.some(j=>j.id===id&&!j.collected)&&Object.entries(d.inputs).every(([k,n])=>home.stock[k as keyof HomeStock]>=n!);
}
