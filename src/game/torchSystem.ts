import {inSilvaWest,inSilvaCave} from './silvaOccidentalisData';
import {inPalus,inPalusTunnel} from './palusData';
import {nearBuiltFlame} from './caveFire';
import type {GameState} from './types';
import {bagCount,changeBag,forgetLent} from './inventory';
import {chunkOf,caveChunk,CHUNK} from './world/coords';
import {worldLayout,roomAnchor,isRoom} from './world/worldLayout';
import {tileAt} from './world/worldStore';
import {swimming} from './swim';

/** Effective light stays at zero while banked. The old 0–100 fuel field is
 * intentionally kept as the lit percentage for all combat/AI/graphics. */
export const TORCH_PROFILES={
 torch_simple:{steps:100,light:.79,range:.82,flame:.88,tint:0xffa05b,label:'Provizorní'},
 torch_resin:{steps:150,light:1,range:1,flame:1,tint:0xffbb70,label:'Smolná'},
 torch_tallow:{steps:130,light:.87,range:.91,flame:.85,tint:0xffce88,label:'Lojová'},
 torch_ember:{steps:180,light:1.04,range:1.03,flame:1.08,tint:0xffa044,label:'Strážcova'},
} as const;
export type TorchItemId=keyof typeof TORCH_PROFILES;
const PRIORITY:readonly TorchItemId[]=['torch_ember','torch_resin','torch_tallow','torch_simple'];
export const isTorch=(id:unknown):id is TorchItemId=>typeof id==='string'&&Object.hasOwn(TORCH_PROFILES,id);
export const torchKind=(s:GameState):TorchItemId=>s.torchKind??'torch_resin';
export const torchReserve=(s:GameState)=>s.torchReserve??0;
export const torchRemaining=(s:GameState)=>s.torchFuel>0?s.torchFuel:torchReserve(s);
export const torchCount=(s:GameState)=>PRIORITY.reduce((n,id)=>n+bagCount(s,id),0);
export const bestTorch=(s:GameState)=>PRIORITY.find(id=>bagCount(s,id)>0);
export const cheapestTorch=(s:GameState)=>[...PRIORITY].reverse().find(id=>bagCount(s,id)>0);
export const beltTorch=(s:GameState)=>s.quick.find(isTorch);
export const estimatedTorchSteps=(s:GameState)=>Math.max(0,Math.ceil(torchRemaining(s)*TORCH_PROFILES[torchKind(s)].steps/100-1e-8));
/** Exact percentage decrement per nominal dry step; adverse events keep their
 * explicit percentage cost. Floating error at exhaustion is collapsed to zero. */
export function burnTorch(s:GameState,steps=1){
 if(s.torchFuel<=0)return;
 const left=s.torchFuel-100*steps/TORCH_PROFILES[torchKind(s)].steps;
 s.torchFuel=left<1e-8?0:left;
}

function muralHash(x:number,y:number,salt:number){
 let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(salt,1442695041);
 n=(n^(n>>>13))>>>0;n=Math.imul(n,1274126177)>>>0;
 return ((n^(n>>>16))>>>0)/4294967296;
}
/** Real, authored ignition sources at the same tiles as rendered fixtures.
 * Standing on or directly beside the source, not a light through a wall. */
export function nearWorldFlame(s:GameState):boolean{
 if(s.floor<=0||inPalus(s)||inPalusTunnel(s)||inSilvaWest(s)||inSilvaCave(s))return false;
 if(nearBuiltFlame(s))return true;
 const around=[[0,0],[0,-1],[0,1],[-1,0],[1,0]];
 for(const [dx,dy] of around){
  const x=s.x+dx,y=s.y+dy,t=tileAt(s,s.floor,x,y);
  if(!t||t.kind==='wall'||t.kind==='fixture'||t.kind==='door_locked')continue;
  if(s.floor===3){
   if(x===6&&y===24)return true; // camp in the authored cave
   const cx=chunkOf(x),cy=chunkOf(y);
   if(s.world.generatorVersion>=2&&!caveChunk(cx,cy)){
    const layout=worldLayout(s.world.seed,cx,cy,s.world.generatorVersion);
    if(isRoom(layout)){
     const [lx,ly]=roomAnchor(layout);
     if(x===cx*CHUNK+lx&&y===cy*CHUNK+ly)return true;
    }
   }
  }else if(t.kind==='floor'){
   if(around.slice(1).some(([wx,wy],i)=>tileAt(s,s.floor,x+wx,y+wy)?.kind==='wall'&&(x+y*2+i)%4===0&&muralHash(x,y,503+i)>.22))return true;
  }
 }
 return false;
}
type Ignition='flame'|'flint'|'world'|'ember';
export function ignitionSource(s:GameState):Ignition|undefined{
 if(s.torchFuel>0)return 'flame';
 if(bagCount(s,'flint_steel')>0)return 'flint';
 if(nearWorldFlame(s))return 'world';
 if(bagCount(s,'ember_coal')>0)return 'ember';
}
/** Automatic T reinstates the existing torch before selecting a fresh one.
 * An explicit item in the bag means replace the held torch. */
export function torchBlocker(s:GameState,desired?:TorchItemId,fromBelt=false):string|null{
 if(s.mode!=='playing')return 'Teď louč nezapálíš';
 if(swimming(s))return 'Ve vodě louč nezapálíš';
 if(s.torchFuel>=95)return 'Louč ještě hoří';
 if(fromBelt&&!beltTorch(s))return 'Není na opasku';
 const saved=!desired&&torchReserve(s)>0;
 const fresh=desired??(fromBelt?beltTorch(s):bestTorch(s));
 if(!saved&&(!fresh||bagCount(s,fresh)<=0))return 'Nemáš náhradní louč';
 if(!ignitionSource(s))return 'Chybí křesadlo nebo zdroj ohně';
 return null;
}
export function canUseTacticalFire(s:GameState):boolean{
 if(s.torchFuel>=10)return true;
 if(torchReserve(s)>=10)return torchBlocker(s)===null;
 const spare=bestTorch(s);return Boolean(spare&&torchBlocker(s,spare)===null);
}
export interface IgnitionResult{kind:TorchItemId;fresh:boolean;source:Ignition}
export function kindleTorch(s:GameState,desired?:TorchItemId,fromBelt=false):IgnitionResult|null{
 if(torchBlocker(s,desired,fromBelt))return null;
 const source=ignitionSource(s)!;
 if(!desired&&torchReserve(s)>0){
  s.torchFuel=torchReserve(s);delete s.torchReserve;
  if(source==='ember')changeBag(s,'ember_coal',-1);
  return {kind:torchKind(s),fresh:false,source};
 }
 const kind=desired??(fromBelt?beltTorch(s):bestTorch(s));
 if(!kind)return null;
 changeBag(s,kind,-1);forgetLent(s,kind);
 if(source==='ember')changeBag(s,'ember_coal',-1);
 s.torchKind=kind;s.torchFuel=100;delete s.torchReserve;
 return {kind,fresh:true,source};
}
