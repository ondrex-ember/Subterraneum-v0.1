/** Authorable objects of the Cella. Coordinates are in metres on the existing floor -1;
 * the editor shows room-local metres (90,3 is its north-west corner).
 * Unchanged instances retain the exact original transforms and behaviour. */
import rawLayout from '../maps/monastery-interiors.json';
import {GOTHIC_FURNITURE,GOTHIC_SCALE,gothicHalf,isGothicFurniture,type GothicFurnitureId} from './gothicFurnitureData';
import type {Direction, FloorMap, DungeonTile} from './types';
import type {FacilityId} from './monasteryData';
import {wallShown} from './cellaFeatures';

export const CELLA_ORIGIN={x:90,z:3} as const;
export const CELLA_DIM=15;
export type WallSlot={x:number;y:number;face:Direction};
export type CellaPose={x:number;y:number;z:number;yaw:number;scale:number};
type WallSpec={label:string;category:string;slot:WallSlot;at:[number,number,number];width:number;depth:number;facility?:FacilityId;description:string};
const w=(x:number,y:number,face:Direction):WallSlot=>({x,y,face});
export const CELLA_WALL={
 desk:{label:'Psací stůl',category:'Nábytek',slot:w(30,1,3),at:[90.04,0,4.75],width:1.75,depth:1.45,facility:'desk',description:'Deska, deník, zakázky, kalamář, brky, svíce, stolička a její místo k sezení.'},
 bookshelf0:{label:'Knihovna I',category:'Nábytek',slot:w(30,1,0),at:[91.5,0,3.04],width:2.4,depth:.9,facility:'bookshelf',description:'Dubové police, knihy, konvice, byliny.'},
 bookshelf1:{label:'Knihovna II',category:'Nábytek',slot:w(31,1,0),at:[94.5,0,3.04],width:2.4,depth:.9,facility:'bookshelf',description:'Kodexy, svitky a pergamen.'},
 bookshelf2:{label:'Knihovna III',category:'Nábytek',slot:w(32,1,0),at:[97.5,0,3.04],width:2.4,depth:.9,facility:'bookshelf',description:'Další varianta knihovny.'},
 cabinet:{label:'Skříňka',category:'Nábytek',slot:w(34,1,0),at:[103.5,0,3.04],width:1.4,depth:.75,facility:'cabinet',description:'Kované dveře, džbán, látka a krabička.'},
 washstand:{label:'Umyvadlo',category:'Nábytek',slot:w(30,3,3),at:[90.04,0,10.5],width:1.2,depth:.95,facility:'washstand',description:'Stolek, cínová mísa, voda, džbán a ručník.'},
 stove:{label:'Kachlová kamna',category:'Oheň',slot:w(30,4,3),at:[90.04,0,13.10],width:1.4,depth:1.15,facility:'stove',description:'Kachle, železná dvířka, oheň, světlo a proutěný koš na polena – pohybují se společně.'},
 bed:{label:'Lůžko',category:'Nábytek',slot:w(30,5,3),at:[90.04,0,15.55],width:3.3,depth:1.5,facility:'bed',description:'Dřevěný rám, pelest, slamník, přikrývka a polštář včetně sezení.'},
 tray:{label:'Stůl s jídlem',category:'Nábytek',slot:w(34,5,2),at:[103.5,0,17.96],width:1.4,depth:1,facility:'tray',description:'Tác, chléb, sýr, cibule, džbán, drobky a místa přistání mouchy.'},
 armory:{label:'Zbrojnice',category:'Nábytek',slot:w(34,3,1),at:[104.98,0,10.5],width:2.6,depth:1.05,facility:'armory',description:'Otevřená dubová skříň, skutečné modely zbraní.'},
 toolCabinet:{label:'Skříň na nářadí',category:'Nábytek',slot:w(34,4,1),at:[104.98,0,13.5],width:2.6,depth:1.05,facility:'toolCabinet',description:'Krumpáče, louče, pracovní náčiní.'},
 clothes:{label:'Věšák s oděvy',category:'Dekorace',slot:w(33,5,2),at:[100.5,0,17.96],width:1.4,depth:.5,description:'Dřevěná lišta a háčky, vlněné, lněné a kožené oděvy.'},
 chest:{label:'Truhla',category:'Nábytek',slot:w(31,5,2),at:[94.5,0,18.02],width:1.8,depth:1.1,facility:'chest',description:'Truhla i stopa na dlažbě; herní stav skladu je zachován.'},
} satisfies Record<string,WallSpec>;
export type CellaWallId=keyof typeof CELLA_WALL;
export const CELLA_WALL_IDS=Object.keys(CELLA_WALL) as CellaWallId[];
export const CELLA_FREE={
 rug:{label:'Tkaný běhoun',category:'Dekorace',pose:{x:2.35,y:0,z:12.3,yaw:0,scale:1},width:1.15,depth:2.9,description:'Koberec vedle postele; lze posunout, otočit a zvětšit.'},
 chandelier:{label:'Závěsný svícen',category:'Světla',pose:{x:7.5,y:3.55,z:7.5,yaw:0,scale:1},width:1.5,depth:1.5,description:'Kovaný kruh se čtyřmi svícemi a světlem. Zavěšení zůstává ve výšce.'},
} as const;
export type CellaFreeId=keyof typeof CELLA_FREE;
export const CELLA_PROP={
 armchair:GOTHIC_FURNITURE.armchair,
 bigTable:GOTHIC_FURNITURE.bigTable,
 jug:{label:'Džbán',description:'Původní malovaný sprite.',height:.50},
 pitcher:{label:'Konvice',description:'Původní malovaný sprite.',height:.46},
 herbs:{label:'Byliny',description:'Původní malovaný sprite.',height:.55},
 bread:{label:'Koš s chlebem',description:'Skutečná 3D geometrie z tácu.',height:.28},
 cheese:{label:'Sýr',description:'Skutečná 3D geometrie z tácu.',height:.22},
 crumbs:{label:'Drobky',description:'Skutečná 3D geometrie z tácu.',height:.03},
} as const;
export type CellaPropId=keyof typeof CELLA_PROP;
export interface CellaPropInstance {id:string;asset:CellaPropId;pose:CellaPose}
export interface CellaLayout {schemaVersion:1;room:'cella';wall:Partial<Record<CellaWallId,WallSlot>>;free:Partial<Record<CellaFreeId,CellaPose>>;props:CellaPropInstance[]}
export const emptyCellaLayout=():CellaLayout=>({schemaVersion:1,room:'cella',wall:{},free:{},props:[]});
const FACED=[0,-Math.PI/2,Math.PI,Math.PI/2];
const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export const sameSlot=(a:WallSlot,b:WallSlot)=>a.x===b.x&&a.y===b.y&&a.face===b.face;
export function isCellaWallSlot(s:unknown):s is WallSlot {
 if(!isObj(s)||!finite(s.x,30,34)||!finite(s.y,1,5)||!finite(s.face,0,3)||![s.x,s.y,s.face].every(Number.isInteger))return false;
 return (s.face===0&&s.y===1)||(s.face===2&&s.y===5)||(s.face===3&&s.x===30)||(s.face===1&&s.x===34&&s.y!==2);
}
export const CELLA_RESERVED:readonly WallSlot[]=[w(30,2,3),w(32,5,2)];
export const CELLA_SLOTS:WallSlot[]=Array.from({length:5},(_,i)=>[w(30+i,1,0),w(34,1+i,1),w(30+i,5,2),w(30,1+i,3)]).flat().filter(isCellaWallSlot);
export function cellaSlot(layout:CellaLayout|undefined,id:CellaWallId):WallSlot {return layout?.wall[id]??CELLA_WALL[id].slot;}
export function cellaSlotCentre(s:WallSlot):[number,number] {return [(s.x+.5)*3,(s.y+.5)*3];}
const rot=(x:number,z:number,a:number):[number,number]=>[Math.cos(a)*x+Math.sin(a)*z,-Math.sin(a)*x+Math.cos(a)*z];
/** World-space transform of any point tied to an original wall asset. */
export function cellaPoint(layout:CellaLayout|undefined,id:CellaWallId,p:readonly [number,number,number]):[number,number,number] {
 const orig=CELLA_WALL[id].slot,next=cellaSlot(layout,id);
 if(sameSlot(orig,next))return [p[0],p[1],p[2]];
 const [ox,oz]=cellaSlotCentre(orig),[nx,nz]=cellaSlotCentre(next);
 const [x,z]=rot(p[0]-ox,p[2]-oz,FACED[next.face]-FACED[orig.face]);return [nx+x,p[1],nz+z];
}
export const cellaWallYaw=(layout:CellaLayout|undefined,id:CellaWallId)=>FACED[cellaSlot(layout,id).face];
export const cellaDeltaYaw=(layout:CellaLayout|undefined,id:CellaWallId)=>cellaWallYaw(layout,id)-FACED[CELLA_WALL[id].slot.face];
export function cellaNormal(layout:CellaLayout|undefined,id:CellaWallId,n:readonly [number,number,number]):[number,number,number]{
 const [x,z]=rot(n[0],n[2],cellaDeltaYaw(layout,id));return [x,n[1],z];
}
export function cellaAnchor(layout:CellaLayout|undefined,id:CellaWallId):[number,number,number] {return cellaPoint(layout,id,CELLA_WALL[id].at);}
export const cellaFreePose=(l:CellaLayout|undefined,id:CellaFreeId):CellaPose=>l?.free[id]??{...CELLA_FREE[id].pose};
export const hasCellaEdits=(l:CellaLayout|undefined)=>!!l&&(Object.keys(l.wall).length>0||Object.keys(l.free).length>0||l.props.length>0);
export function cellaPoseValid(p:unknown,id?:CellaFreeId):p is CellaPose{
 if(!isObj(p)||!finite(p.x,.20,14.8)||!finite(p.z,.20,14.8)||!finite(p.y,0,3.6)||!finite(p.yaw,-Math.PI*2,Math.PI*2)||!finite(p.scale,.35,1.8))return false;
 if(id==='rug'){
  const halfX=(Math.abs(Math.cos(p.yaw))*1.15+Math.abs(Math.sin(p.yaw))*2.9)*p.scale/2;
  const halfZ=(Math.abs(Math.sin(p.yaw))*1.15+Math.abs(Math.cos(p.yaw))*2.9)*p.scale/2;
  return p.y===0&&p.x-halfX>=.08&&p.z-halfZ>=.08&&p.x+halfX<=14.92&&p.z+halfZ<=14.92;
 }
 if(id==='chandelier')return p.y===3.55&&p.scale===1&&p.x>=2&&p.x<=13&&p.z>=2&&p.z<=13;
 return true;
}
type Box={x0:number;x1:number;z0:number;z1:number};
/** Furniture keeps this far from the walls, metres. */
const EDGE=.05;
/** Moves a piece of furniture the shortest way that keeps it standing on the floor inside the room. */
export function fitCellaProp(asset:CellaPropId,p:CellaPose):CellaPose{
 if(!isGothicFurniture(asset))return p;
 const scale=Math.max(GOTHIC_SCALE.min,Math.min(GOTHIC_SCALE.max,p.scale)),half=gothicHalf(asset,{yaw:p.yaw,scale});
 const into=(v:number,h:number)=>Math.max(EDGE+h,Math.min(CELLA_DIM-EDGE-h,v));
 return {...p,y:0,scale,x:into(p.x,half.x),z:into(p.z,half.z)};
}
const furnitureStands=(id:GothicFurnitureId,p:CellaPose)=>{
 const h=gothicHalf(id,p),slack=1e-6;
 return p.y===0&&p.scale>=GOTHIC_SCALE.min&&p.scale<=GOTHIC_SCALE.max&&p.x-h.x>=EDGE-slack&&p.z-h.z>=EDGE-slack&&p.x+h.x<=CELLA_DIM-EDGE+slack&&p.z+h.z<=CELLA_DIM-EDGE+slack;
};
function bounds(l:CellaLayout,id:CellaWallId):Box{
 const [x,,z]=cellaAnchor(l,id),a=cellaWallYaw(l,id),{width,depth}=CELLA_WALL[id];
 const pts=[[-width/2,0],[width/2,0],[-width/2,depth],[width/2,depth]].map(([u,v])=>rot(u,v,a));
 const b={x0:x+Math.min(...pts.map(p=>p[0])),x1:x+Math.max(...pts.map(p=>p[0])),z0:z+Math.min(...pts.map(p=>p[1])),z1:z+Math.max(...pts.map(p=>p[1]))};
 if(id==='stove'){
  const [bx,,bz]=cellaPoint(l,'stove',[90.10,0,11.77]);
  const basket=[[-.50,0],[.50,0],[-.50,.92],[.50,.92]].map(([u,v])=>rot(u,v,a));
  b.x0=Math.min(b.x0,bx+Math.min(...basket.map(p=>p[0])));b.x1=Math.max(b.x1,bx+Math.max(...basket.map(p=>p[0])));
  b.z0=Math.min(b.z0,bz+Math.min(...basket.map(p=>p[1])));b.z1=Math.max(b.z1,bz+Math.max(...basket.map(p=>p[1])));
 }
 return b;
}
const overlaps=(a:Box,b:Box)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>.16&&Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)>.16;
export function cellaLayoutError(l:CellaLayout):string|null {
 const used:WallSlot[]=[...CELLA_RESERVED];
 for(const id of CELLA_WALL_IDS){
  const s=cellaSlot(l,id);
  if(!isCellaWallSlot(s)||used.some(o=>sameSlot(o,s)))return 'Obsazená nebo nepřístupná stěna: '+CELLA_WALL[id].label;
  used.push(s);
 }
 // Stove has a second interaction point one step into the room. Keep that point unobstructed.
 const stove=cellaSlot(l,'stove'),dx=[0,-1,0,1][stove.face],dy=[1,0,-1,0][stove.face];
 const extra=w(stove.x+dx,stove.y+dy,stove.face);
 if(used.some(s=>sameSlot(s,extra)))return 'Před kamny musí zůstat volný interakční bod.';
 for(const id of CELLA_WALL_IDS){
  if(!l.wall[id]||sameSlot(l.wall[id]!,CELLA_WALL[id].slot))continue;
  const a=bounds(l,id);
  if(a.x0<89.8||a.x1>105.2||a.z0<2.8||a.z1>18.2)return 'Objekt přesahuje stěnu: '+CELLA_WALL[id].label;
  if(overlaps(a,{x0:103.5,x1:105.5,z0:6,z1:9}))return 'Vchod do Celly musí zůstat volný.';
  for(const other of CELLA_WALL_IDS)if(other!==id&&overlaps(a,bounds(l,other)))return CELLA_WALL[id].label+' – kolize s '+CELLA_WALL[other].label;
 }
 // furniture is solid to the free view: it must not stand in the doorway
 for(const p of l.props){
  if(!isGothicFurniture(p.asset))continue;
  const h=gothicHalf(p.asset,p.pose),x=CELLA_ORIGIN.x+p.pose.x,z=CELLA_ORIGIN.z+p.pose.z;
  if(overlaps({x0:x-h.x,x1:x+h.x,z0:z-h.z,z1:z+h.z},{x0:103.5,x1:105.5,z0:6,z1:9}))return 'Vchod do Celly musí zůstat volný.';
 }
 return null;
}
export function readCellaLayout(value:unknown):CellaLayout|null{
 if(!isObj(value)||value.schemaVersion!==1||value.room!=='cella'||!isObj(value.wall)||!isObj(value.free)||!Array.isArray(value.props)||value.props.length>60)return null;
 const l=emptyCellaLayout();
 for(const [id,s] of Object.entries(value.wall)){
  if(!Object.hasOwn(CELLA_WALL,id)||!isCellaWallSlot(s))return null;
  const key=id as CellaWallId;if(!sameSlot(CELLA_WALL[key].slot,s))l.wall[key]={x:s.x,y:s.y,face:s.face};
 }
 for(const [id,p] of Object.entries(value.free)){
  if(!Object.hasOwn(CELLA_FREE,id)||!cellaPoseValid(p,id as CellaFreeId))return null;
  const key=id as CellaFreeId;l.free[key]={x:p.x,y:p.y,z:p.z,yaw:p.yaw,scale:p.scale};
 }
 const ids=new Set<string>();
 for(const p of value.props){
  if(!isObj(p)||typeof p.id!=='string'||!/^prop-[a-zA-Z0-9_-]{1,48}$/.test(p.id)||ids.has(p.id)||typeof p.asset!=='string'||!Object.hasOwn(CELLA_PROP,p.asset)||!cellaPoseValid(p.pose)||(isGothicFurniture(p.asset)&&!furnitureStands(p.asset,p.pose)))return null;
  ids.add(p.id);const {x,y,z,yaw,scale}=p.pose;l.props.push({id:p.id,asset:p.asset as CellaPropId,pose:{x,y,z,yaw,scale}});
 }
 return cellaLayoutError(l)?null:l;
}
export const SHIPPED_CELLA_LAYOUT=readCellaLayout(rawLayout)??emptyCellaLayout();
export const cellaLayoutKey=(l:CellaLayout)=>JSON.stringify({wall:Object.fromEntries(CELLA_WALL_IDS.filter(id=>l.wall[id]).map(id=>[id,l.wall[id]])),free:Object.fromEntries(['rug','chandelier'].filter(id=>l.free[id as CellaFreeId]).map(id=>[id,l.free[id as CellaFreeId]])),props:l.props});
/** Which station stands on which wall of the Cella, as the layout places them and without those hidden (cellaFeatures.ts). */
function bindStations(map:FloorMap,layout:CellaLayout):void{
 for(let y=1;y<=5;y++)for(let x=30;x<=34;x++){
  const t=map.tiles[y]?.[x];if(t){delete t.wallFacility;delete t.wallFacilities;}
 }
 const bind=(s:WallSlot,facility:FacilityId)=>{
  const t:DungeonTile|undefined=map.tiles[s.y]?.[s.x];if(!t||t.kind==='wall')return;
  const item={face:s.face,facility};if(t.wallFacility)(t.wallFacilities??=[]).push(item);else t.wallFacility=item;
 };
 // Order matters for the original desk/bookshelf corner: desk takes priority.
 for(const id of CELLA_WALL_IDS){const spec:WallSpec=CELLA_WALL[id];if(spec.facility&&wallShown(map.cellaHidden,id))bind(cellaSlot(layout,id),spec.facility);}
 bind(CELLA_RESERVED[0],'roundWindow');bind(CELLA_RESERVED[1],'cellaWindow');
 const s=cellaSlot(layout,'stove');if(wallShown(map.cellaHidden,'stove'))bind(w(s.x+[0,-1,0,1][s.face],s.y+[1,0,-1,0][s.face],s.face),'stove');
}
/** Preserve tiles, notes and marks. Only Cella's station bindings change, and only for an authored layout. */
export function applyCellaLayout(map:FloorMap,layout:CellaLayout):void{
 if(map.id!==-1||!map.tiles[5]?.[34])return;
 if(!hasCellaEdits(layout)&&!map.cellaLayout)return;
 const valid=readCellaLayout(layout);if(!valid)return;
 bindStations(map,valid);
 if(hasCellaEdits(valid))map.cellaLayout=valid;else delete map.cellaLayout;
}
/** Hides these things of the Cella and brings back all the others ([] = everything is there). */
export function showCellaMap(map:FloorMap,hidden:readonly string[]):void{
 if(map.id!==-1||!map.tiles[5]?.[34])return;
 if(hidden.length)map.cellaHidden=[...hidden];else delete map.cellaHidden;
 bindStations(map,map.cellaLayout??SHIPPED_CELLA_LAYOUT);
}
const DRAFT='subterraneum_editor_draft_cella_v1';
export function readCellaDraft(base: CellaLayout=SHIPPED_CELLA_LAYOUT):CellaLayout|null{
 try{const x=JSON.parse(window.localStorage.getItem(DRAFT)??'null');return x?.base===cellaLayoutKey(base)?readCellaLayout(x.layout):null;}catch{return null;}
}
export function writeCellaDraft(layout:CellaLayout,base:CellaLayout=SHIPPED_CELLA_LAYOUT):boolean{
 try{window.localStorage.setItem(DRAFT,JSON.stringify({base:cellaLayoutKey(base),layout}));return true;}catch{return false;}
}
const TEST='subterraneum_editor_cella_playtest_v1';
export function writeCellaPlaytest(l:CellaLayout):boolean{
 try{window.sessionStorage.setItem(TEST,JSON.stringify(l));return true;}catch{return false;}
}
export function readCellaPlaytest():CellaLayout|null{
 try{return readCellaLayout(JSON.parse(window.sessionStorage.getItem(TEST)??'null'));}catch{return null;}
}
