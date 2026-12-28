import type { DungeonTile } from '../types';
import { caveChunk, CHUNK, DIRS, edgeKey, edgeTile } from './coords';
/** These are authored boundary contracts. Only these three external edges are open. */
export const CAVE_EDGES:Readonly<Record<string,number>>=Object.freeze({
 'H:0,-1':8, 'V:1,0':8, 'H:1,1':8,
 'V:0,0':8, 'V:0,1':8, 'H:0,0':8, 'H:1,0':8,
});
export const CAVE_ENTRY={x:7,y:26,dir:0 as const};
export const CAVE_RETURN={x:7,y:27};
/** The split wall in the passage under the crypt, struck from the west. `return` is where the way back from Subterra
 * comes out: in the chamber, in front of the portal. */
export const BREACH={x:6,y:11,fromX:5,fromY:11,returnX:8,returnY:13,approachDir:1 as const,returnDir:0 as const};
/** The chamber behind the wall, the portal in its south wall, and the square of the split wall it replaced. */
export const SANCTUM={floor:2,room:{x0:7,y0:10,x1:9,y1:13},portal:{x:8,y:14},old:{x:6,y:8}} as const;
// An abandoned, one-time expedition tool on the fixed entrance corridor of Floor II.
export const CAVE_PICKAXE={x:3,y:1,lootId:'crypt_abandoned_pickaxe'} as const;
export const LANDMARKS=[
 {x:8,y:24,title:'Průlom · Útočiště',body:'Pevná skála se zde lomí v ručně vysekaný vstup. Značka ukazuje cestu zpět.'},
 {x:8,y:7,title:'Síň ozvěn',body:'Dva pásy skalních říms vysoko nad podlahou naznačují někdejší vyšší galerii.'},
 {x:24,y:8,title:'Jezírko',body:'Chladná voda ukrývá drobné minerální žíly. Východní tunel mizí v dálce.'},
 {x:24,y:24,title:'Opuštěné důlní dílo',body:'Pozůstatek dřevěné výztuže; na jihu pokračuje neznámé podzemí.'},
 {x:5,y:18,title:'Kaple v kameni',body:'Jednoduchý kříž ve skalním výklenku připomíná první průzkumníky.'},
] as const;
export function caveCeiling(x:number,y:number):number{
 // High vaulted hall and an elevated decorative ledge, but no second walkable floor.
 return x>=2&&x<=13&&y>=2&&y<=13?8.3:4.2;
}
export function caveTile(x:number,y:number):DungeonTile{
 const cx=Math.floor(x/CHUNK),cy=Math.floor(y/CHUNK);
 if(!caveChunk(cx,cy))throw new Error('Outside authored cave');
 const lx=x%CHUNK,ly=y%CHUNK;
 const border=lx===0||ly===0||lx===15||ly===15;
 // Four large irregular chambers and a fifth alcove, linked on exact boundary coordinates.
 let open=(!border&&(
 ((lx-7.5)/6.7)**2+((ly-7.5)/6.0)**2<1 ||
 (cx===0&&cy===1&&lx>=3&&lx<=7&&ly>=1&&ly<=6) ||
 (cx===0&&cy===1&&lx>=5&&lx<=9&&ly>=9&&ly<=13)
 ));
 for(const d of DIRS){
  const pos=CAVE_EDGES[edgeKey(cx,cy,d)];if(pos===undefined)continue;
  for(let p=pos-1;p<=pos+1;p++)for(let inset=0;inset<=4;inset++){
   const [px,py]=edgeTile(d,p,inset);if(px===lx&&py===ly)open=true;
  }
 }
 if(!open)return {kind:'wall'};
 if(x===CAVE_RETURN.x&&y===CAVE_RETURN.y)return {kind:'breach_return',note:{title:'Průlom do krypty',body:'Tudy se vrátíš do druhého patra.'}};
 const mark=LANDMARKS.find(m=>m.x===x&&m.y===y);
 if(mark)return {kind:'inscription',note:{title:mark.title,body:mark.body}};
 if(cx===1&&cy===0&&((lx-8)/4.3)**2+((ly-9)/3.2)**2<1)return {kind:'water'};
 return {kind:'floor'};
}
