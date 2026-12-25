/** Pure version-2 topology and authored-room placement. No rendering, game state, or combat RNG. */
import {caveChunk,hash32,CHUNK} from './coords';

export type RegularLayout='dome'|'fissure'|'mine'|'labyrinth';
export type RoomLayout='camp'|'chapel'|'ossuary'|'cistern'|'forge';
export type WorldLayout=RegularLayout|RoomLayout;
export const ROOM_LAYOUTS:readonly RoomLayout[]=['camp','chapel','ossuary','cistern','forge'];
const REGULAR:readonly RegularLayout[]=['dome','fissure','mine','labyrinth'];
export const LAYOUT_NAMES:Readonly<Record<WorldLayout,string>>={
 dome:'Skalní dóm',fissure:'Pukliny',mine:'Staré štoly',labyrinth:'Krasový labyrint',
 camp:'Tábor kopáčů',chapel:'Zapomenutá kaple',ossuary:'Kostnice',cistern:'Podzemní cisterna',forge:'Opuštěná kovárna',
};
export const ROOM_NOTES:Readonly<Record<RoomLayout,{title:string;body:string}>>={
 camp:{title:'Tábor kopáčů',body:'Oheň ještě hoří. Přikrývky, nečitelná cedule a děravé vaky patřily těm, kteří tu přebývají. Žoldnéř šeptá: „Nejsme tu sami.“'},
 chapel:{title:'Zapomenutá kaple',body:'Před kamenným oltářem dohořívají svíce. Kdo je zapálil, není vidět. Na kameni zůstala slova: Ora pro nobis.'},
 ossuary:{title:'Kostnice beze jmen',body:'Ve výklencích leží staré kosti a zbytky rozbitých uren. Žoldnéř se tiše přežehná. Není tu nic, co by stálo za odnesení.'},
 cistern:{title:'Podzemní cisterna',body:'Obezděná nádrž zadržuje vodu ze skalních puklin. Kamenné žlaby a otisky dávného rumpálu mizí pod hladinou.'},
 forge:{title:'Opuštěná kovárna',body:'Na kovadlině leží prach a rez. V ohništi zůstává uhlí a ohořelé dřevo. Při průchodu se nad podlahou zvedá popel.'},
};
/** The first three routes are recognizable immediately; five authored rooms lie on
 * their extensions. Deeper, one candidate room per 4×4 block gives coherent rarity.
 */
export function worldLayout(seed:number,cx:number,cy:number):WorldLayout{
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
export const isRoom=(l:WorldLayout):l is RoomLayout=>(ROOM_LAYOUTS as readonly WorldLayout[]).includes(l);

/** Handmade floor outlines. The generator connects these to all four shared portals.
 * Endpoints, fixtures and note are inside the room; no functional furniture collision.
 * Rectangles inclusive, coordinates local to a 16×16 chunk. */
type Rect=readonly [number,number,number,number];
const ROOM_RECTS:Readonly<Record<RoomLayout,readonly Rect[]>>={
 camp:[[3,3,12,11],[2,8,5,13],[10,10,13,13]],
 chapel:[[5,2,10,13],[2,5,5,10],[10,5,13,10],[6,2,9,3]],
 ossuary:[[6,2,9,13],[2,3,6,6],[9,3,13,6],[2,9,6,12],[9,9,13,12],[5,7,10,8]],
 cistern:[[3,3,12,12],[2,6,4,9],[11,6,13,9],[6,2,9,4],[6,11,9,13]],
 forge:[[3,3,12,10],[2,4,4,8],[6,10,9,13],[10,9,13,12]],
};
export function roomMask(layout:RoomLayout):Uint8Array{
 const mask=new Uint8Array(CHUNK*CHUNK);
 for(const [x0,y0,x1,y1] of ROOM_RECTS[layout])for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)mask[y*CHUNK+x]=1;
 return mask;
}
/** Anchor has a clear central lane. Cistern's inscription is on its dry shore. */
export function roomAnchor(layout:RoomLayout):readonly [number,number]{return layout==='cistern'?[5,7]:[7,7];}
