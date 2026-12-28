/** The three fish ponds under the wall and their sluices. Water runs only downhill: from the fry pond through the two
 * bigger ones into the Morava. Levels are metres under the ground around, places are squares of the plan (precinctData).
 * Plain arithmetic with no map and no drawing, so that the game, the renderer and the tests agree. */
export const POND_M=3;                       // one square of the core map in metres
export const RIVER_LEVEL=-2.35;
/** Deeper than this nobody walks. */
export const WADE=.8;
/** How fast an open sluice runs, in metres of level times squares of surface each second. */
export const FLOW=3.2;

export interface Pond {id:'I'|'II'|'III';site:string;name:string;x:number;y:number;w:number;h:number;
 /** Level of the full pond and the bottom of the basin. */
 full:number;bed:number}
/** From the highest to the lowest. The rectangles are those of the sites; a test holds them together. */
export const PONDS:readonly Pond[]=[
 {id:'I',site:'piscinaI',name:'plůdkový',x:-13,y:-9,w:4,h:4,full:-.2,bed:-1.4},
 {id:'II',site:'piscinaII',name:'násadový',x:-21,y:-10,w:7,h:5,full:-.4,bed:-1.7},
 {id:'III',site:'piscinaIII',name:'kaprový',x:-33,y:-11,w:10,h:6,full:-.6,bed:-2},
];
export interface Sluice {x:number;y:number;
 /** Ponds above and below the gate. No `from`: the race that feeds the first pond. No `to`: the river. */
 from:number|null;to:number|null}
export const SLUICES:readonly Sluice[]=[
 {x:-9,y:-7,from:null,to:0},
 {x:-14,y:-8,from:0,to:1},
 {x:-22,y:-8,from:1,to:2},
 {x:-29,y:-12,from:2,to:null},
];
export const sluiceAt=(x:number,y:number)=>SLUICES.findIndex(s=>s.x===x&&s.y===y);

export interface PondState {open:boolean[];level:number[]}
export const fullPonds=():PondState=>({open:SLUICES.map(()=>false),level:PONDS.map(p=>p.full)});
/** What a save says about the water, or nothing when it says it badly; then the ponds are full. */
export function readPonds(v:unknown):PondState|undefined{
 const s=v as Partial<PondState>|null|undefined;
 if(!s||!Array.isArray(s.open)||!Array.isArray(s.level)||s.open.length!==SLUICES.length||s.level.length!==PONDS.length)return;
 if(!s.open.every(o=>typeof o==='boolean')||!s.level.every(l=>Number.isFinite(l)))return;
 return {open:[...s.open],level:s.level.map((l,i)=>Math.min(PONDS[i].full,Math.max(PONDS[i].bed,l)))};
}

/** The basin of a pond is an oval in the middle of its rectangle; centre and half axes in squares. */
export const basinOf=(p:Pond)=>({cx:p.x+p.w/2,cy:p.y+p.h/2,rx:(p.w*POND_M/2-1.1)/POND_M,ry:(p.h*POND_M/2-1.1)/POND_M});
/** Out to here (1 = the brim) the bottom is flat; then the bank climbs. */
export const FLAT=.68;
/** Share of the full depth at the distance `r` from the middle of the basin. */
export function slope(r:number):number{if(r>=1)return 0;if(r<=FLAT)return 1;const s=(1-r)/(1-FLAT);return s*s*(3-2*s);}
export function pondAt(u:number,v:number):{index:number;r:number}|null{
 for(let index=0;index<PONDS.length;index++){const b=basinOf(PONDS[index]),r=Math.hypot((u-b.cx)/b.rx,(v-b.cy)/b.ry);if(r<1)return {index,r};}
 return null;
}
/** Height of the ground at a point of the plan: zero everywhere but in the basins. */
export function groundAt(u:number,v:number):number{const h=pondAt(u,v);return h?PONDS[h.index].bed*slope(h.r):0;}
/** How much water stands over the ground at a point. */
export function depthAt(s:PondState|undefined,u:number,v:number):number{
 const h=pondAt(u,v);if(!h)return 0;
 const p=PONDS[h.index];return Math.max(0,(s?.level[h.index]??p.full)-p.bed*slope(h.r));
}
/** Can one walk through this square? Looked at in its middle and a short step to every side of it. */
export const wadeable=(s:PondState|undefined,x:number,y:number)=>
 ([[.5,.5],[.25,.5],[.75,.5],[.5,.25],[.5,.75]] as const).every(([a,b])=>depthAt(s,x+a,y+b)<=WADE);

const AREA=PONDS.map(p=>p.w*p.h);
/** The water moves on for `dt` seconds. The same object comes back when no level has changed. */
export function stepPonds(s:PondState,dt:number):PondState{
 const level=[...s.level];
 SLUICES.forEach((gate,i)=>{
  if(!s.open[i])return;
  if(gate.from===null){level[gate.to!]+=FLOW*dt/AREA[gate.to!];return;}
  const up=gate.from,down=gate.to,sill=PONDS[up].bed;
  const head=Math.max(level[up],sill)-Math.max(down===null?RIVER_LEVEL:level[down],sill);
  if(Math.abs(head)<1e-4)return;
  // The pipe lies at the bottom of the upper pond; water from below can push back through it, the river cannot
  const src=head>0?up:down!,dst=head>0?down:up;
  let volume=Math.min(FLOW*dt,(level[src]-sill)*AREA[src]);
  if(dst!==null&&level[dst]>=sill)volume=Math.min(volume,Math.abs(head)/(1/AREA[src]+1/AREA[dst]));
  level[src]-=volume/AREA[src];if(dst!==null)level[dst]+=volume/AREA[dst];
 });
 // What rises over the brim runs on into the next pond, from the last one into the river
 PONDS.forEach((p,i)=>{if(level[i]<=p.full)return;if(i+1<PONDS.length)level[i+1]+=(level[i]-p.full)*AREA[i]/AREA[i+1];level[i]=p.full;});
 return level.some((l,i)=>Math.abs(l-s.level[i])>1e-6)?{open:s.open,level}:s;
}
/** Through which sluices water is running now. */
export function flowing(s:PondState):boolean[]{
 return SLUICES.map((gate,i)=>{
  if(!s.open[i])return false;
  if(gate.from===null)return true;
  const sill=PONDS[gate.from].bed;
  if(Math.abs(Math.max(s.level[gate.from],sill)-Math.max(gate.to===null?RIVER_LEVEL:s.level[gate.to],sill))>.005)return true;
  // even levels, yet something keeps coming from above and leaving below
  return stepPonds(s,.25)!==s&&s.level[gate.from]>sill+.005;
 });
}
