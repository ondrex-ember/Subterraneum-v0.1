import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createInitialGameState} from './engine';
import {FRIEND_IDS,isCellaFriend} from './cellaSpider';
import {installCellaWinged,WINGED_HOMES} from './cellaWinged';
import {WINGED_ROUTES} from './wingedRoutes';
import {createWingedPet,stepPatrol,stopPoint,PATROL} from './wingedPet';
import {muscaTarget} from './musca';
import {isFreeTileWalkable} from './freeLook';
import type {RealtimeCombatRuntime} from './realtimeCombat';
import {wallBetween} from './undercroft';
import {PRECINCT} from './precinctData';
import {WINGED,WINGED_SPELLS} from './winged';
import {TILE_METERS} from './world/coords';
import type {FlyWorld} from './muscaMotion';

const SHUT=new Set(['wall','cave_rock','bush_wall','sealed_deep','secret_wall','breachable_wall']);
const s=createInitialGameState(1465,true);
const kind=(floor:number,x:number,y:number)=>s.floors[floor]?.tiles[y]?.[x]?.kind;
const air=(floor:number,x:number,y:number)=>{const k=kind(floor,x,y);return !!k&&!SHUT.has(k)&&!k.startsWith('door');};
/** From one square into the next without a wall on the line between; a corner is rounded either way. */
const open=(floor:number,ax:number,ay:number,bx:number,by:number):boolean=>ax===bx&&ay===by?true:
 ax===bx||ay===by?!wallBetween(floor,ax,ay,bx,by):
 air(floor,bx,ay)&&!wallBetween(floor,ax,ay,bx,ay)&&!wallBetween(floor,bx,ay,bx,by)||air(floor,ax,by)&&!wallBetween(floor,ax,ay,ax,by)&&!wallBetween(floor,ax,by,bx,by);

test('each flyer has three homes, one of them in the Cella',()=>{
 for(const spell of WINGED_SPELLS){
  const mine=WINGED_ROUTES.filter(r=>r.spell===spell);
  assert.equal(mine.length,3,spell);
  assert.deepEqual(mine.filter(r=>r.cella).map(r=>[r.id,r.x,r.y]),[[WINGED_HOMES[spell].id,WINGED_HOMES[spell].x,WINGED_HOMES[spell].y]]);
 }
 assert.equal(new Set(WINGED_ROUTES.map(r=>r.id)).size,WINGED_ROUTES.length);
});

test('a new game has every resident in its place, and none of them is a foe',()=>{
 for(const r of WINGED_ROUTES){
  assert.ok(FRIEND_IDS.has(r.id));
  const e=s.enemies.find(v=>v.id===r.id);
  assert.ok(e,r.id);
  assert.deepEqual([e.floor,e.x,e.y,e.sprite],[r.floor,r.x,r.y,WINGED[r.spell].friend]);
  assert.ok(isCellaFriend(e));assert.equal(e.xpReward,0);assert.deepEqual(e.loot,[]);
  assert.equal(s.enemies.filter(v=>v.floor===r.floor&&v.x===r.x&&v.y===r.y&&!v.defeated).length,1,r.id+' shares its square');
 }
 const again=structuredClone(s);
 assert.equal(installCellaWinged(again),false);
 const ids=new Set(WINGED_ROUTES.map(r=>r.id));
 again.enemies=again.enemies.filter(e=>!ids.has(e.id));
 assert.equal(installCellaWinged(again),true,'an older save gets them');
 assert.equal(again.enemies.filter(e=>ids.has(e.id)).length,ids.size);
});

test('the rounds stay in open air: no wall and no door on any leg',()=>{
 for(const r of WINGED_ROUTES){
  assert.equal(Math.floor(r.stops[0].x),r.x,r.id);assert.equal(Math.floor(r.stops[0].y),r.y,r.id);
  assert.ok(r.stops[0].perch,r.id+' starts sitting');
  r.stops.forEach((from,i)=>{
   const to=r.stops[(i+1)%r.stops.length];
   if(from.perch)assert.ok(['floor','fixture','cave_pool'].includes(kind(r.floor,Math.floor(from.x),Math.floor(from.y))!),r.id+' '+i);
   let x=Math.floor(from.x),y=Math.floor(from.y);
   for(let k=0;k<=200;k++){
    const nx=Math.floor(from.x+(to.x-from.x)*k/200),ny=Math.floor(from.y+(to.y-from.y)*k/200);
    assert.ok(air(r.floor,nx,ny),`${r.id} leg ${i}: ${nx},${ny} is ${kind(r.floor,nx,ny)}`);
    assert.ok(open(r.floor,x,y,nx,ny),`${r.id} leg ${i}: wall between ${x},${y} and ${nx},${ny}`);
    x=nx;y=ny;
   }
  });
  // there is no roof to hang from under the open sky
  if(r.floor===PRECINCT)assert.equal(r.spell,'monedula');
 }
});

/** A bare room: ground at 0, a roof at 3.4 m. */
const room=(geometry=true):FlyWorld=>({geometry,valid:()=>true,ground:()=>0,probe:(o,d,l)=>{
 const hit=(at:number,ny:number)=>{const t=(at-o.y)/d.y;return t>=0&&t<=l?{distance:t,point:o.clone().addScaledVector(d,t),normal:new Vector3(0,ny,0)}:undefined;};
 return d.y>.001?hit(3.4,-1):d.y<-.001?hit(0,1):undefined;
}});

test('a patrol goes all round: the bat hangs under the roof, the jackdaw stands on the floor',()=>{
 for(const r of WINGED_ROUTES)for(const geometry of [true,false]){
  const world=room(geometry),bat=r.spell==='vespertilio';
  const pet=createWingedPet(r.spell,true,new Vector3((r.x+.5)*TILE_METERS,1.2,(r.y+.5)*TILE_METERS));
  const sat=new Set<number>();
  for(let t=0;t<240;t+=.05){
   stepPatrol(pet,r.spell,r,world,.05);
   const p=pet.motion.position,q=pet.patrol!;
   assert.ok([p.x,p.y,p.z].every(Number.isFinite));
   if(geometry)assert.ok(p.y>0&&p.y<3.4,r.id+' left the room: '+p.y);
   if(q.sitting){sat.add(q.next);assert.equal(pet.airborne,false);
    assert.equal(Math.sign(pet.motion.normal!.y),bat?-1:1);
   }
  }
  assert.deepEqual([...sat].sort((a,b)=>a-b),r.stops.flatMap((v,i)=>v.perch?[i]:[]),r.id+' missed a perch');
 }
});

test('fire near a hanging bat sends it off, a jackdaw does not mind',()=>{
 for(const spell of WINGED_SPELLS){
  const r=WINGED_ROUTES.find(v=>v.spell===spell)!,world=room();
  const pet=createWingedPet(spell,true,stopPoint(r.stops[0],spell,world));
  for(let t=0;t<5&&!pet.patrol?.sitting;t+=.05)stepPatrol(pet,spell,r,world,.05);
  assert.ok(pet.patrol?.sitting);
  const fire=pet.motion.position.clone().add(new Vector3(0,-PATROL.fire/2,0));
  stepPatrol(pet,spell,r,world,.05,fire);
  assert.equal(pet.patrol!.sitting,spell==='monedula');
 }
});

test('something in the way of a leg does not trap it',()=>{
 const r=WINGED_ROUTES.find(v=>v.id==='cella_friendly_jackdaw')!,base=room();
 const world:FlyWorld={...base,probe:(o,d,l)=>Math.abs(d.y)<.6?{distance:l/2,point:o.clone().addScaledVector(d,l/2),normal:d.clone().negate()}:base.probe(o,d,l)};
 const pet=createWingedPet('monedula',true,new Vector3((r.x+.5)*TILE_METERS,1.2,(r.y+.5)*TILE_METERS));
 let moved=0;const last=pet.motion.position.clone();
 for(let t=0;t<60;t+=.05){stepPatrol(pet,'monedula',r,world,.05);moved+=pet.motion.position.distanceTo(last);last.copy(pet.motion.position);}
 assert.ok(moved>20,'it only got '+moved);
});

test('with no roof to hold by, the bat does not hang in the air',()=>{
 const r=WINGED_ROUTES.find(v=>v.id==='lacus_friendly_bat')!;
 const world:FlyWorld={geometry:true,valid:()=>true,ground:()=>0,probe:()=>undefined};
 const pet=createWingedPet('vespertilio',true,new Vector3((r.x+.5)*TILE_METERS,1.2,(r.y+.5)*TILE_METERS));
 for(let t=0;t<120;t+=.05){stepPatrol(pet,'vespertilio',r,world,.05);assert.notEqual(pet.patrol!.sitting,true);}
});

test('the garden jackdaw is seen across a herb bed; the fly rule stays as it was',()=>{
 const g=structuredClone(s);g.floor=PRECINCT;g.x=85;g.y=35;g.calm=100;
 assert.equal(g.floors[PRECINCT].tiles[34][85].kind,'fixture');
 const walk=(x:number,y:number)=>isFreeTileWalkable(g,x,y);
 const rt={combatActive:false,possessedEnemyId:null,enemies:new Map([['garden_friendly_jackdaw',{wx:85.5,wz:33.5,aiState:'idle'}]])} as unknown as RealtimeCombatRuntime;
 const offer=muscaTarget(g,rt,{x:85.5,y:35.5,yaw:-Math.PI/2,pitch:-.2},walk,'monedula');
 assert.deepEqual('why' in offer?offer.why:offer.id,'garden_friendly_jackdaw');
});
