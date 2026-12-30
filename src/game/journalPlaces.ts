/** Places the Journal can describe. Cellars, abbey rooms and caves are read from what has been
 * explored; the sites of the precinct, which is open to the eye, only once the party has stood there. */
import {currentMonasteryRoom} from './monasteryData';
import {PRECINCT,PLAN,SITES,type Site} from './precinctData';
import {chunkOf} from './world/coords';
import {LAYOUT_NAMES,ROOM_NOTES,isRoom,worldLayout,type WorldLayout} from './world/worldLayout';
import type {GameState} from './types';

export interface KnownPlace{id:string;group:'Klášter'|'Pod zemí'|'Jeskyně';name:string;latin?:string;body:string;}

const HOME=['foculus','cella','hibernaculum','refectorium'];
/** The rooms of the warm floor under their names on the plan. */
const ROOM_SITES:Record<string,string>={cella:'cella',foculus:'foculus',coquina:'foculus',hibernaculum:'hibernaculum',refectorium:'refectorium',ala:'kridlo'};

const rects=(s:Site)=>[[s.x,s.y,s.w,s.h] as const,...(s.more??[])];

/** Where the party stands: the ids to remember. */
export function placesHere(state:GameState):string[]{
  if(state.floor===PRECINCT){
    const x=state.x+PLAN.x0,y=state.y+PLAN.y0;
    return SITES.filter(s=>rects(s).some(([sx,sy,w,h])=>x>=sx-1&&x<=sx+w&&y>=sy-1&&y<=sy+h)).map(s=>s.id);
  }
  const room=currentMonasteryRoom(state);
  return room?[ROOM_SITES[room]]:[];
}

const CAVE_NOTES:Record<'dome'|'fissure'|'mine'|'labyrinth',string>={
  dome:'Široká klenutá prostora. Hlas se v ní vrací se zpožděním a není poznat, odkud.',
  fissure:'Úzké praskliny ve skále, místy sotva na ramena. Kdo tudy jde, jde po jednom.',
  mine:'Chodby, které tu někdo tesal a zase opustil. Výdřeva drží jen místy.',
  labyrinth:'Vápenec vymletý vodou do slepých kapes a smyček. Bez křídy se tu chodí v kruhu.',
};
const REFUGE_NOTE='Vchod do jeskyní hned za průlomem. Tady se berou a odevzdávají zakázky.';
const FLOORS=[0,1,2,4,5];
/** A chunk counts as seen once a fair piece of it was lit, not a square or two at its edge. */
const SEEN_SQUARES=12;

const ones=(hex:string)=>[...hex].reduce((n,c)=>{for(let v=parseInt(c,16)||0;v;v&=v-1)n++;return n;},0);

export function exploredFloor(state:GameState,id:number):boolean{
  return !!state.floors[id]?.explored.some(row=>row.some(Boolean));
}

function caveLayouts(state:GameState):WorldLayout[]{
  const found=new Set<WorldLayout>();
  for(const [key,bits] of Object.entries(state.world.explored)){
    const [cx,cy]=key.split(',').map(Number);
    if(Number.isFinite(cx)&&Number.isFinite(cy)&&ones(bits)>=SEEN_SQUARES)found.add(worldLayout(state.world.seed,cx,cy,state.world.generatorVersion));
  }
  // The room the party stands in counts at once.
  if(state.floor===3)found.add(worldLayout(state.world.seed,chunkOf(state.x),chunkOf(state.y),state.world.generatorVersion));
  return [...found];
}

export function knownPlaces(state:GameState,visited:readonly string[]):KnownPlace[]{
  const sites=new Set([...HOME,...visited,...placesHere(state)]);
  const abbey:KnownPlace[]=SITES.filter(s=>sites.has(s.id)).map(s=>({id:s.id,group:'Klášter',name:s.name,latin:s.latin,body:s.body}));
  const below:KnownPlace[]=FLOORS.filter(id=>state.floor===id||exploredFloor(state,id)).map(id=>{
    const floor=state.floors[id];
    return {id:'floor:'+id,group:'Pod zemí',name:floor.name,body:[floor.subtitle,floor.era].filter(Boolean).join(' · ')};
  });
  const caves:KnownPlace[]=state.world.breached?[
    {id:'refuge',group:'Jeskyně',name:'Útočiště',body:REFUGE_NOTE},
    ...caveLayouts(state).map((layout):KnownPlace=>({id:'cave:'+layout,group:'Jeskyně',name:LAYOUT_NAMES[layout],
      body:isRoom(layout)?ROOM_NOTES[layout].body:CAVE_NOTES[layout]})),
  ]:[];
  return [...abbey,...below,...caves];
}
