import type {HomeChest} from './stores';
import {createWinterGarden,TROUGH_COUNT,TROUGH_FIRST_X,TROUGH_Y,type GardenAction,type WinterGarden} from './winterGarden';
import type { Direction, DungeonTile, FloorMap, FloorRoomZone, GameState, TileNote } from './types';

export const MONASTERY_FLOOR=-1 as const;
export type FacilityId='vestiary'|'woodpile'|'wingStairs'|'hearth'|'window'|'gardenWindow'|'tea'|'drying'|'incense'|'bench'|'shelves'|'gossip'|'cookfire'|'blackKitchen'|'smokehouse'|'lordKitchen'|'cheese'|'pantry'|'trough'|'abbotTable'|'refectoryTable'|'pulpit'|'herbShelf'|'chest';
export type FuelId='stick'|'log'|'charcoal'|'wood';
export const FUEL_SECONDS:Record<FuelId,number>={stick:3600,log:14400,charcoal:28800,wood:7200};
export const FUEL_LABEL:Record<FuelId,string>={stick:'Větev',log:'Kulatina',charcoal:'Uhel',wood:'Dřevo'};
export const HOME_FUEL_MAX=86400;
/** The north wing stands on the common plan at x 3-7, y -11 to -1. Floor -1 has no room above its first row, so the wing
 * is kept far to the right, beyond the scenery behind the windows, and moved by this much; the map draws it in its true place. */
export const WING={dx:42,dy:11,x0:45} as const;
/** First column of the refectory. */
export const REFECTORY_X=13;
export const HOME_POS={entry:{x:3,y:6,dir:0 as Direction},preview:{x:3,y:5,dir:0 as Direction},garden:{x:6,y:4,dir:3 as Direction},hatch:{x:1,y:3,dir:1 as Direction},cellar:{x:3,y:8,dir:0 as Direction}};
export const FACILITIES:Record<FacilityId,{label:string;latin:string;description:string}> = {
  hearth:{label:'Hřejivý krb',latin:'FOCULUS',description:'Kamenný krb s dubovou římsou. Větví, kulatinou, uhlem a dřevem udržuješ žár; z popelníku lze vymést popel i saze.'},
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
  /** Optional: the chest at the west wall. No places = none has been made yet. */
  chest?:HomeChest;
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
  '#DWHES#O.K.U#.AA.#############################Q.T#',
  '#.....n.....#....#############################...#',
  '#X....+.....+...J#############################...#',
  '#B...I#C...P#M...#############################...#',
  '#G....#...R.#M..M############################n...#',
  '###V####.####M..M#############################...#',
  '#######.....+...M#############################...#',
  '######n.....#....#############################Z..#',
  '##############################################...#',
  '################################################n#',
];
const ids:Record<string,FacilityId>={D:'drying',W:'window',H:'hearth',E:'tea',S:'shelves',B:'bench',I:'incense',G:'gossip',O:'blackKitchen',K:'cookfire',U:'smokehouse',C:'cheese',P:'pantry',R:'lordKitchen',A:'abbotTable',M:'refectoryTable',J:'pulpit',Q:'vestiary',Z:'woodpile',T:'wingStairs'};
const MONASTERY_ROOMS:FloorRoomZone[]=[
 {id:'foculus',name:'Foculus',color:'#b06a4a',x0:1,y0:1,x1:6,y1:6},
 {id:'coquina',name:'Kuchyně · Coquina',color:'#a87b47',x0:7,y0:1,x1:11,y1:6},
 {id:'refectorium',name:'Refektář',color:'#9a8a68',x0:12,y0:1,x1:16,y1:8},
 {id:'hibernaculum',name:'Zimní zahrada',color:'#7f9a68',x0:7,y0:7,x1:11,y1:8},
 {id:'ala',name:'Severní křídlo',color:'#8b8577',x0:WING.x0,y0:0,x1:WING.x0+4,y1:10},
];
export function createMonasteryFloor():FloorMap {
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
 tiles[2][1].wallFacility={face:3,facility:'chest'};
 return {id:MONASTERY_FLOOR,name:'Foculus · Coquina',subtitle:'Klášter · Foculus, kuchyně, refektář, zimní zahrada a severní křídlo',era:'L. P. 1465 · Večer',isOutdoors:false,width:rows[0].length,height:rows.length,tiles,explored:tiles.map(r=>r.map(()=>true)),entryFromBelow:HOME_POS.entry,rooms:MONASTERY_ROOMS.map(r=>({...r}))};
}
export function currentMonasteryRoom(state:Pick<GameState,'floor'|'x'|'y'>):'foculus'|'coquina'|'hibernaculum'|'refectorium'|'ala'|null{
  return state.floor!==MONASTERY_FLOOR?null:state.x>=WING.x0?'ala':state.x>=REFECTORY_X-1?'refectorium':state.y>=7?'hibernaculum':state.x<6?'foculus':'coquina';
}
/** Expeditions saved with an older, smaller floor get the corridor with its troughs, the refectory and the north wing; chalk marks stay. */
export function installWinterGarden(state:Pick<GameState,'floors'|'monastery'>&Partial<Pick<GameState,'activeInscription'>>){
  const old=state.floors[MONASTERY_FLOOR],fresh=createMonasteryFloor();
  if(old.height<fresh.height||old.width<fresh.width||old.tiles[8]?.[6]?.kind!=='monastery_down'||!old.tiles[7][7].wallFacility||!old.tiles[2][1].wallFacility){
    old.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(t.chalkMark&&fresh.tiles[y]?.[x]?.kind==='floor')fresh.tiles[y][x].chalkMark=true;}));
    state.floors[MONASTERY_FLOOR]=fresh;
  }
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
}
export const JOB_DEFS:Record<LocalJobId,{label:string;duration:number;inputs:Partial<HomeStock>;output:keyof HomeStock;facility:FacilityId;needsFire?:boolean}> = {
 tea:{label:'Heřmánkový čaj',duration:43,inputs:{chamomile:1,water:1},output:'tea',facility:'tea',needsFire:true},
 coffee:{label:'Žaludovka',duration:43,inputs:{acorn:1,water:1},output:'coffee',facility:'tea',needsFire:true},
 porridge:{label:'Ovesná kaše',duration:3600,inputs:{oats:2,salt:1},output:'porridge',facility:'cookfire'},
 smoked:{label:'Maso ze soplouchu',duration:20*3600,inputs:{saltedPork:1},output:'smoked',facility:'blackKitchen'},
 cured:{label:'Uzené maso',duration:16*3600,inputs:{saltedPork:1,log:2},output:'cured',facility:'smokehouse'},
 almond:{label:'Mandlová pasta',duration:3600,inputs:{almond:3},output:'almondPaste',facility:'lordKitchen'},
};
export type HomeAction={kind:'fuel';fuel:FuelId}|{kind:'sweep'}|{kind:'window'}|{kind:'candle'}|{kind:'incense'}|{kind:'wait';seconds:60|3600}|{kind:'start';job:LocalJobId}|{kind:'collect';job:LocalJobId}|{kind:'rest'}|GardenAction;
export function canStartJob(home:MonasteryState,id:LocalJobId):boolean {
 const d=JOB_DEFS[id];return (!d.needsFire||home.fuel>0)&&!home.jobs.some(j=>j.id===id&&!j.collected)&&Object.entries(d.inputs).every(([k,n])=>home.stock[k as keyof HomeStock]>=n!);
}
