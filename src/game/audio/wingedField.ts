import type {BatAudioSource} from './VespertilioAudio';
import type {MonedulaAudioSource} from './MonedulaAudio';
import type {FlyEar,FlyActor} from './flyField';
import {wingedSpell,isWingedFriend,dormantWinged} from '../winged';
import {TILE_METERS} from '../world/coords';
import {acousticObstruction,occlusionProfile} from './acoustics';
import type {WingedPet} from '../wingedPet';
import type {GameState} from '../types';
export type WingedField={bats:BatAudioSource[];birds:MonedulaAudioSource[];provoked:Set<string>;striking:Set<string>};
export function wingedField(s:GameState,ear:FlyEar,actors:ReadonlyMap<string,FlyActor>,possessed?:string,pets?:ReadonlyMap<string,WingedPet>):WingedField{
 const result:WingedField={bats:[],birds:[],provoked:new Set(),striking:new Set()};if(s.mode!=='playing')return result;
 for(const e of s.enemies){
  const spell=wingedSpell(e.sprite);if(!spell||e.id===possessed||e.floor!==s.floor||e.defeated||e.hp<=0)continue;
  const a=actors.get(e.id),dx=(a?.wx??e.x+.5)*TILE_METERS-ear.x,dz=(a?.wz??e.y+.5)*TILE_METERS-ear.z,d=Math.hypot(dx,dz);
  if(d>=11)continue;
  const obstruction=occlusionProfile(acousticObstruction({...s,x:Math.floor(ear.x/TILE_METERS),y:Math.floor(ear.z/TILE_METERS)},{x:Math.floor(a?.wx??e.x+.5),y:Math.floor(a?.wz??e.y+.5)}));
  const spatial={id:e.id,gain:Math.max(0,1-d/11)/(1+(d/2.6)**1.5)*obstruction.gain,pan:Math.max(-1,Math.min(1,(-dx*Math.sin(ear.yaw)+dz*Math.cos(ear.yaw))/Math.max(.5,d))),occlusion:1-obstruction.gain,large:!isWingedFriend(e)};
  const flying=pets?.get(e.id)?.airborne??!dormantWinged(e);
  if(e.roam?.wingedProvoked)result.provoked.add(e.id);
  if(a?.aiState==='strike')result.striking.add(e.id);
  if(spell==='vespertilio')result.bats.push({...spatial,flying,calling:flying});
  else result.birds.push({...spatial,flight:flying?'flapping':'perched',speed01:.4,calling:true});
 }
 return result;
}
