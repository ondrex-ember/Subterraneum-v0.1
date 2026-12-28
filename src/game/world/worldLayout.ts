/** Pure version-2 topology and authored-room placement. No rendering, game state, or combat RNG. */
import {caveChunk,hash32} from './coords';
import {RECIPE_VERSION,recipeOf,type Recipe} from './recipe';
import {buildCaveRoomMask,type CaveRoomBlueprint,type CaveRoomsPack} from '../mapBlueprints';
import caveRoomsData from '../../maps/cave-rooms.json';

const CAVE_ROOMS_PACK = caveRoomsData as unknown as CaveRoomsPack;
const ROOM_BY_ID = new Map<string, CaveRoomBlueprint>(CAVE_ROOMS_PACK.rooms.map((r) => [r.id, r]));

export type RegularLayout='dome'|'fissure'|'mine'|'labyrinth';
export type RoomLayout='camp'|'chapel'|'ossuary'|'cistern'|'forge';
export type WorldLayout=RegularLayout|RoomLayout;
export const ROOM_LAYOUTS:readonly RoomLayout[]=['camp','chapel','ossuary','cistern','forge'];
const REGULAR:readonly RegularLayout[]=['dome','fissure','mine','labyrinth'];
export const LAYOUT_NAMES:Readonly<Record<WorldLayout,string>>={
 dome:'Skalní dóm',fissure:'Pukliny',mine:'Staré štoly',labyrinth:'Krasový labyrint',
 camp:ROOM_BY_ID.get('camp')?.name ?? 'Tábor kopáčů',
 chapel:ROOM_BY_ID.get('chapel')?.name ?? 'Zapomenutá kaple',
 ossuary:ROOM_BY_ID.get('ossuary')?.name ?? 'Kostnice',
 cistern:ROOM_BY_ID.get('cistern')?.name ?? 'Podzemní cisterna',
 forge:ROOM_BY_ID.get('forge')?.name ?? 'Opuštěná kovárna',
};
export const ROOM_NOTES:Readonly<Record<RoomLayout,{title:string;body:string}>>={
 camp:ROOM_BY_ID.get('camp')!.note,
 chapel:ROOM_BY_ID.get('chapel')!.note,
 ossuary:ROOM_BY_ID.get('ossuary')!.note,
 cistern:ROOM_BY_ID.get('cistern')!.note,
 forge:ROOM_BY_ID.get('forge')!.note,
};
/** The first three routes are recognizable immediately; five authored rooms lie on
 * their extensions. Deeper, one candidate room per 4×4 block gives coherent rarity.
 */
export function worldLayout(seed:number,cx:number,cy:number,version=2):WorldLayout{
 if(version===RECIPE_VERSION&&!caveChunk(cx,cy))return recipeLayout(seed,cx,cy);
 if(cx===0&&cy===-1)return 'dome';
 if(cx===2&&cy===0)return 'fissure';
 if(cx===1&&cy===2)return 'mine';
 if(cx===0&&cy===-2)return 'camp';
 if(cx===1&&cy===-1)return 'chapel';
 if(cx===3&&cy===0)return 'cistern';
 if(cx===1&&cy===3)return 'forge';
 if(cx===2&&cy===2)return 'ossuary';
 const bx=Math.floor(cx/4),by=Math.floor(cy/4),h=hash32(seed,bx,by,0x726f6f6d);
 if(!caveChunk(cx,cy)&&cx===bx*4+(h&3)&&cy===by*4+((h>>>2)&3))return ROOM_LAYOUTS[(h>>>4)%ROOM_LAYOUTS.length];
 // Two adjacent chunks often share the same kind of geology, without losing individual geometry.
 return REGULAR[hash32(seed,Math.floor(cx/2),Math.floor(cy/2),0x6c61796f)%REGULAR.length];
}
/** Which kinds of ground the shape of a world is made of. */
const GROUND:Readonly<Record<Recipe['shape'],Record<RegularLayout,number>>>={
 domes:{dome:1,fissure:1,mine:1,labyrinth:1},
 tight:{dome:0,fissure:4,mine:1,labyrinth:5},
 halls:{dome:7,fissure:1,mine:0,labyrinth:2},
 rifts:{dome:1,fissure:8,mine:0,labyrinth:1},
 works:{dome:1,fissure:0,mine:8,labyrinth:1},
};
const near=(cx:number,cy:number)=>cx>=-2&&cx<=3&&cy>=-2&&cy<=3;
const nearRooms=new Map<number,ReadonlyMap<string,RoomLayout>>();
/** All five handmade rooms lie within two chunks of the halls, each world elsewhere; never right behind an exit. */
function roomsNear(seed:number):ReadonlyMap<string,RoomLayout>{
 const known=nearRooms.get(seed);if(known)return known;
 const spots:{key:string;x:number;y:number;h:number}[]=[];
 for(let y=-2;y<=3;y++)for(let x=-2;x<=3;x++)if(!caveChunk(x,y)&&!(x===0&&y===-1)&&!(x===2&&y===0)&&!(x===1&&y===2))spots.push({key:x+','+y,x,y,h:hash32(seed,x,y,0x6e656172)});
 spots.sort((a,b)=>a.h-b.h);
 const taken:typeof spots=[];
 for(const s of spots)if(taken.length<ROOM_LAYOUTS.length&&taken.every(t=>Math.abs(t.x-s.x)+Math.abs(t.y-s.y)>1))taken.push(s);
 const rooms=new Map(taken.map((s,i)=>[s.key,ROOM_LAYOUTS[i]] as const));
 if(nearRooms.size>32)nearRooms.clear();
 nearRooms.set(seed,rooms);return rooms;
}
function recipeLayout(seed:number,cx:number,cy:number):WorldLayout{
 if(near(cx,cy)){const room=roomsNear(seed).get(cx+','+cy);if(room)return room;}
 else{
  const bx=Math.floor(cx/4),by=Math.floor(cy/4),h=hash32(seed,bx,by,0x726f6f6d);
  if(cx===bx*4+(h&3)&&cy===by*4+((h>>>2)&3))return ROOM_LAYOUTS[(h>>>4)%ROOM_LAYOUTS.length];
 }
 const ground=GROUND[recipeOf(seed,RECIPE_VERSION).shape];
 let at=hash32(seed,Math.floor(cx/2),Math.floor(cy/2),0x6c61796f)%REGULAR.reduce((n,l)=>n+ground[l],0);
 for(const l of REGULAR){at-=ground[l];if(at<0)return l;}
 return 'dome';
}
export const isRoom=(l:WorldLayout):l is RoomLayout=>(ROOM_LAYOUTS as readonly WorldLayout[]).includes(l);

/** Handmade floor outlines from src/maps/cave-rooms.json. The generator connects these to all four shared portals. */
export function roomMask(layout:RoomLayout):Uint8Array{
 const room=ROOM_BY_ID.get(layout);
 if(!room)throw new Error(`Missing cave room blueprint: ${layout}`);
 return buildCaveRoomMask(room);
}
/** Anchor has a clear central lane. Cistern's inscription is on its dry shore. */
export function roomAnchor(layout:RoomLayout):readonly [number,number]{
 const room=ROOM_BY_ID.get(layout);
 return room?room.anchor:[7,7];
}

/** Optional authored nest anchor and brood size from Map Builder. */
export const roomSpiderNest=(layout:RoomLayout)=>ROOM_BY_ID.get(layout)?.spiderNest;
