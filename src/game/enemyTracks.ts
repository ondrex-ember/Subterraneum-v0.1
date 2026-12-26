import type {GameState,DungeonEnemy} from './types';
import type {DungeonSprite} from './dungeonSprites';
import {tileAt,generatedEnemyOrigin} from './world/worldStore';
import {hash32,VECTORS} from './world/coords';
import {gridDistance} from './enemyRoaming';
export type EnemyTrack={enemyId:string;x:number;y:number;ox:number;oz:number;kind:DungeonSprite;size:number;yaw:number};
/** Clues belong to real territories. No random false hints, no new collision,
 * no tile modification, no map reveal. At most one discreet card per actor. */
export function enemyTracks(state:GameState):EnemyTrack[]{
 if(state.floor<=0)return [];
 const tracks:EnemyTrack[]=[],used=new Set<string>();
 const candidates=state.enemies.filter(e=>e.floor===state.floor&&!e.defeated&&e.hp>0&&gridDistance(e,state)<=11)
  .sort((a,b)=>gridDistance(a,state)-gridDistance(b,state)||a.id.localeCompare(b.id));
 for(const e of candidates){
  const home=generatedEnemyOrigin(e.id)??{x:e.roam?.homeX??e.x,y:e.roam?.homeY??e.y};
  const kind=trackKind(e);if(!kind)continue;
  const h=hash32(state.seed,home.x,home.y,0x7432);
  const points=[...VECTORS.map(([dx,dy])=>({x:home.x+dx,y:home.y+dy,ox:-dx*.82,oz:-dy*.82})),{...home,ox:.72,oz:-.78}];
  // Toad slime at the shore when there is one, otherwise on its actual habitat.
  const sorted=points.map((p,i)=>({p,i,wet:VECTORS.some(([dx,dy])=>tileAt(state,state.floor,p.x+dx,p.y+dy)?.kind==='water')}))
    .sort((a,b)=>(kind==='slime_trace'?Number(b.wet)-Number(a.wet):0)||((a.i+h)%5)-((b.i+h)%5));
  const p=sorted.map(v=>v.p).find(p=>{
   const t=tileAt(state,state.floor,p.x,p.y);
   return t?.kind==='floor'&&!t.note&&!t.loot&&!t.facility&&!t.wallFacility&&!state.containers.some(c=>c.floor===state.floor&&c.x===p.x&&c.y===p.y)&&!used.has(p.x+','+p.y);
  });
  if(!p)continue;
  used.add(p.x+','+p.y);tracks.push({enemyId:e.id,...p,kind,size:kind==='bone'?.66:kind==='slime_trace'?.80:.55,yaw:(h%1000)/1000*Math.PI*2});
  if(tracks.length>=28)break;
 }
 return tracks;
}
function trackKind(e:DungeonEnemy):DungeonSprite|undefined{
 return e.sprite==='wolf'||e.sprite==='giant_rat'?'bone':e.sprite==='giant_toad'?'slime_trace':e.sprite==='giant_snake'?'stone_dust':e.dnd.archetype==='humanoid'?'spent_torch':undefined;
}
