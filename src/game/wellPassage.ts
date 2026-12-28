import {BREACH} from './world/caveData';
import type {Direction,DungeonTile,FloorMap,GameState} from './types';

/** The passage between the sealed room of the crypt and the Well Galleries: straight south, 22 squares, at the same
 * depth. Crypt x=5 and gallery x=17 are one plan column (the core map rule: plan = floor square + the floor's offset).
 * Both floors hold the middle of it, so the party changes floor under way and sees no difference. */
export const PASSAGE={
 crypt:{floor:2,x:5,y0:8,y1:27,width:11,height:29,before:9},
 gallery:{floor:4,x:17,y0:0,y1:13,width:23,height:24},
 /** crypt y = gallery y + shift */
 shift:16,
 /** Southwards the party is on the gallery side from this crypt square on, northwards on the crypt side from that
  * gallery square on. The two lie apart, so that turning back does not flicker between the floors. */
 toGallery:22,
 toCrypt:4,
 /** The grate stands at the gallery end; its bar is on the side towards the well (south). */
 grate:{x:17,y:12,barFrom:2 as Direction},
} as const;

type Spot={floor:number;x:number;y:number};

/** Only floors of the shipped shape carry the passage; an own map from the editor keeps to itself. */
const carries=(f:FloorMap|undefined,shape:{width:number;height:number})=>!!f&&f.width===shape.width&&f.height===shape.height;

/** Where the party belongs after a step on the passage, or null when it stays on its floor. */
export function passageCrossing(s:Spot&{floors:GameState['floors']}):Spot|null{
 const {crypt,gallery,shift}=PASSAGE;
 if(s.floor===crypt.floor&&s.x===crypt.x&&s.y>=PASSAGE.toGallery&&carries(s.floors[crypt.floor],crypt))
  return {floor:gallery.floor,x:gallery.x,y:s.y-shift};
 if(s.floor===gallery.floor&&s.x===gallery.x&&s.y<=PASSAGE.toCrypt&&carries(s.floors[crypt.floor],crypt)&&carries(s.floors[gallery.floor],gallery))
  return {floor:crypt.floor,x:gallery.x-12,y:s.y+shift};
 return null;
}

/** How far the eye has to move along when a step (dx, dy) crossed the passage; null for every other change of floor. */
export function passageShift(before:Spot,after:Spot,dx:number,dy:number):{x:number;y:number}|null{
 const {crypt,gallery,shift}=PASSAGE;
 const column=(p:Spot)=>p.floor===crypt.floor?p.x===crypt.x:p.floor===gallery.floor&&p.x===gallery.x;
 if(before.floor===after.floor||!column(before)||!column(after))return null;
 const x=after.x-(before.x+dx),y=after.y-(before.y+dy);
 return Math.abs(y)===shift?{x,y}:null;
}

/** The same square as the crypt names it, so that both floors build the passage stone for stone alike. */
export function passageTwin(floor:number,x:number,y:number):{floor:number;dx:number;dy:number}{
 const {crypt,gallery,shift}=PASSAGE;
 return floor===gallery.floor&&Math.abs(x-gallery.x)<=1&&y<=gallery.y1
  ?{floor:crypt.floor,dx:crypt.x-gallery.x,dy:shift}:{floor,dx:0,dy:0};
}

/** The cracked wall of the cave is broken from the north only; seen from the passage it is plain masonry. */
export function isBreachSide(floor:number,fromX:number,x:number,y:number):boolean{
 return floor===2&&x===BREACH.x&&y===BREACH.y&&fromX!==BREACH.x;
}

/** Digs the passage into an expedition saved before it existed. Nothing else in the save moves. Safe to run again. */
export function installPassage(s:Pick<GameState,'floors'>):void{
 const {crypt,gallery,grate}=PASSAGE;
 const c=s.floors[crypt.floor];
 if(c&&c.width===crypt.width&&c.height===crypt.before&&c.tiles[crypt.y0-1][crypt.x].kind!=='wall'&&c.tiles[crypt.y0][crypt.x].kind==='wall'){
  const tiles=Array.from({length:crypt.height},(_,y)=>c.tiles[y]?[...c.tiles[y]]:Array.from({length:c.width},():DungeonTile=>({kind:'wall'})));
  for(let y:number=crypt.y0;y<=crypt.y1;y++)tiles[y][crypt.x]={kind:'floor'};
  const explored=Array.from({length:crypt.height},(_,y)=>c.explored[y]?[...c.explored[y]]:Array<boolean>(c.width).fill(false));
  s.floors={...s.floors,[crypt.floor]:{...c,height:crypt.height,tiles,explored}};
 }
 const g=s.floors[gallery.floor];
 if(carries(g,gallery)&&g!.tiles[gallery.y1][gallery.x].kind==='wall'&&g!.tiles[gallery.y1+1][gallery.x].kind==='floor'){
  const tiles=g!.tiles.map(row=>[...row]);
  for(let y:number=gallery.y0;y<=gallery.y1;y++)tiles[y][gallery.x]={kind:'floor'};
  tiles[grate.y][grate.x]={kind:'door_locked',barred:true,barFrom:grate.barFrom};
  s.floors={...s.floors,[gallery.floor]:{...g!,tiles}};
 }
}
