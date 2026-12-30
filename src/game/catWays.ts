import {wallBetween} from './undercroft';
import {bondedCat} from './catBond';
import {appendLog,cloneState,isPassable} from './engine';
import {changeBag,fitsInBag} from './inventory';
import {itemName,type ItemId} from './itemCatalog';
import {placesUsed,storeRefuses,storeSize} from './stores';
import {patchTile,revealAt,tileAt} from './world/worldStore';
import type {DungeonTile,GameState} from './types';

/** Ways for the cat alone. People see a hole by the floor and grates nobody can unlock; she walks through, and what she
 * finds behind waits for her: a small thing, a lever, a word written low on a wall. Pure rules, no rendering. */
type Get=(x:number,y:number)=>DungeonTile|null|undefined;
const dry=(t:DungeonTile|null|undefined)=>!!t&&(t.kind==='door_locked'||t.kind!=='water'&&t.kind!=='gas'&&isPassable(t));
const hole=(t:DungeonTile|null|undefined)=>!!t?.catHole&&t.kind==='wall';
/** A hole leads straight through the wall, from one open square to the opposite one; without both ends it leads nowhere. */
export function holeAxis(get:Get,x:number,y:number):'x'|'y'|null{
 if(!hole(get(x,y)))return null;
 const open=(t:DungeonTile|null|undefined)=>dry(t)||hole(t);
 return open(get(x-1,y))&&open(get(x+1,y))?'x':open(get(x,y-1))&&open(get(x,y+1))?'y':null;
}
const here=(s:GameState):Get=>(x,y)=>tileAt(s,s.floor,x,y);
/** Where a cat gets and people do not: through grates and holes. Water is out of the question. */
export function catCanPass(s:GameState,x:number,y:number):boolean{
 return dry(tileAt(s,s.floor,x,y))||holeAxis(here(s),x,y)!==null;
}
/** The same for a step from where she stands: a hole is entered and left only along its own direction. */
export function catCanStep(s:GameState,fx:number,fy:number,x:number,y:number):boolean{
 if(fx===x&&fy===y)return true;
 if(!catCanPass(s,x,y)||wallBetween(s.floor,fx,fy,x,y))return false;
 const along=(a:'x'|'y'|null)=>a===null||(a==='x'?fy===y:fx===x);
 return along(holeAxis(here(s),x,y))&&along(holeAxis(here(s),fx,fy));
}
/** How far clear of the man she may take over, in squares (1.5 m, else 0.9 m): looking back she sees him whole and
 * not only his boots. */
export const CAT_CLEAR=[.5,.3];
/** Where she stands as he moves into her: ahead if `fits` there, else to a side or behind, and where there is no room
 * at all, where he stands. `x`, `y` and the result are in squares. */
export function catStart(x:number,y:number,yaw:number,fits:(x:number,y:number)=>boolean):[number,number]{
 for(const turn of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI])for(const far of CAT_CLEAR){
  const nx=x+Math.cos(yaw+turn)*far,ny=y+Math.sin(yaw+turn)*far;
  // the way there as well as the place: a thin wall is not to be stepped through
  if(fits((x+nx)/2,(y+ny)/2)&&fits(nx,ny))return [nx,ny];
 }
 return [x,y];
}
/** The squares she reaches, by the number of steps from the party. */
export function scoutRings(s:GameState,x:number,y:number,reach:number):{x:number;y:number}[][]{
 const seen=new Set([x+','+y]),rings=[[{x,y}]];
 while(rings.length<=reach){
  const next:{x:number;y:number}[]=[];
  for(const t of rings.at(-1)!)for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
   const nx=t.x+dx,ny=t.y+dy,k=nx+','+ny;
   if(!seen.has(k)&&catCanStep(s,t.x,t.y,nx,ny)){seen.add(k);next.push({x:nx,y:ny});}
  }
  if(!next.length)break;rings.push(next);
 }
 return rings;
}
/** Draws into the map what she has just seen. */
export function catSees(s:GameState,tiles:readonly {x:number;y:number}[]):GameState{
 if(!tiles.length)return s;
 const next=cloneState(s);for(const t of tiles)revealAt(next,next.floor,t.x,t.y,1);
 return next;
}

/** Leads her into a hole: whoever heads for it is drawn to its middle, inside it she cannot stray into the stone. */
export function threadHole(s:GameState,pose:{x:number;y:number;yaw:number},forward:number,dt:number):void{
 const x=Math.floor(pose.x),y=Math.floor(pose.y),get=here(s),pull=(k:'x'|'y',rate:number)=>{const off=Math.floor(pose[k])+.5-pose[k];pose[k]+=Math.sign(off)*Math.min(Math.abs(off),rate*dt);};
 const inside=holeAxis(get,x,y);
 if(inside){pull(inside==='x'?'y':'x',3);return;}
 if(!forward)return;
 const c=Math.cos(pose.yaw)*Math.sign(forward),n=Math.sin(pose.yaw)*Math.sign(forward),axis=Math.abs(c)>Math.abs(n)?'x':'y';
 const tx=x+(axis==='x'?Math.sign(c):0),ty=y+(axis==='y'?Math.sign(n):0);
 if(holeAxis(get,tx,ty)!==axis)return;
 const gap=Math.abs(axis==='x'?(c>0?x+1:x)-pose.x:(n>0?y+1:y)-pose.y);
 if(gap<.62)pull(axis==='x'?'y':'x',1.5);
}

export type CatTouch='lever'|'thing'|'note';
/** The scribe in her body has come to a square: she sees it, and takes, pushes or reads what waits there for her. */
export function catTouches(s:GameState,x:number,y:number):{state:GameState;did:CatTouch|null}{
 const seen=catSees(s,[{x,y}]),t=tileAt(seen,seen.floor,x,y),b=bondedCat(seen);
 if(!t||!b||t.kind!=='floor')return {state:seen,did:null};
 if(t.catLever){
  const [gx,gy]=t.catLever.split(',').map(Number),gate=tileAt(seen,seen.floor,gx,gy);
  if(gate?.kind==='door_locked'&&gate.barred){
   patchTile(seen,gx,gy,{kind:'door_open',barred:undefined,doorUnlocked:true});revealAt(seen,seen.floor,gx,gy,1);
   appendLog(seen,'loot',`${b.name} se opřela předníma tlapkama do páky. Závora spadla a mříž je volná.`);
   return {state:seen,did:'lever'};
  }
 }
 if(t.loot&&!t.loot.collected&&takeForPocket(seen,t.loot.items)){
  patchTile(seen,x,y,{loot:{...t.loot,collected:true}});
  appendLog(seen,'loot',`${b.name} to má v zubech: ${t.loot.label}. Čeká to v její kapse.`);
  return {state:seen,did:'thing'};
 }
 if(t.note&&seen.activeInscription?.title!==t.note.title){seen.activeInscription=t.note;return {state:seen,did:'note'};}
 return {state:seen,did:null};
}
/** Into her pocket, or into the bag when the pocket is full. All or nothing. Changes the given state. */
export function takeForPocket(s:GameState,items:readonly {item:ItemId|'grose';amount:number}[]):boolean{
 const things=items.filter((i):i is {item:ItemId;amount:number}=>i.item!=='grose'),after={...s.catBond!.pocket};
 for(const i of things)after[i.item]=(after[i.item]??0)+i.amount;
 const pocket=things.every(i=>!storeRefuses('pocket',i.item))&&placesUsed(after)<=storeSize(s,'pocket');
 if(!pocket&&!fitsInBag(s,things)){appendLog(s,'warning',`${s.catBond!.name} to nemá kam dát. Kapsa i batoh jsou plné.`);return false;}
 if(pocket)s.catBond!.pocket=after;else for(const i of things)changeBag(s,i.item,i.amount);
 for(const i of items)if(i.item==='grose')s.grose+=i.amount;
 return true;
}
/** What the scouting cat tells of the squares only she has walked. */
export function catFinds(s:GameState,tiles:readonly {x:number;y:number}[]):string[]{
 return tiles.flatMap(({x,y})=>{
  const t=tileAt(s,s.floor,x,y);if(t?.kind!=='floor')return [];
  const gate=t.catLever?.split(',').map(Number);
  return [...(gate&&tileAt(s,s.floor,gate[0],gate[1])?.barred?['páku']:[]),...(t.loot&&!t.loot.collected?t.loot.items.map(i=>i.item==='grose'?'groše':itemName(i.item).toLocaleLowerCase('cs')):[]),...(t.note?['čárky na zdi']:[])];
 });
}
/** What a man learns when he bends down to a hole. */
export function holeWords(s:GameState):string{
 const b=s.catBond,name=b&&!b.locked?b.name:null;
 return !name?'Díra u podlahy, hrany ohlazené od srsti. Ruka projde po loket, dál ne.'
  :b!.level<5?`Díra u podlahy, hrany ohlazené od srsti. Ruka projde po loket, dál ne. ${name} se na tebe dívá: „Ještě ne.“`
  :`Díra u podlahy, hrany ohlazené od srsti. ${name} se do ní dívá a pak na tebe. Převtělení [9] vede i tudy.`;
}
