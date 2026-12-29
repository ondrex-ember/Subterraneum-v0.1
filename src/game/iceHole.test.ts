import assert from 'node:assert/strict';
import test from 'node:test';
import {createMonasteryVisit,moveParty,setFrost,tickDive,toggleDive} from './engine';
import {PLAN,PRECINCT,onMap} from './precinctData';
import {PONDS,fullPonds,pondAt} from './ponds';
import {DROWN_HURT,ICE_HOLES,barredByIce,deepAt,onIce,openHole,swimming,underIce} from './swim';
import {terrainHeight} from './ground';
import {isPartyTileWalkable} from './freeLook';
import {TILE_METERS as S} from './world/coords';
import type {GameState} from './types';

type Dir=0|1|2|3;
const winter=(px:number,py:number,dir:Dir):GameState=>
 ({...createMonasteryVisit(),floor:PRECINCT,...onMap(px,py),dir,frost:true,ponds:fullPonds(),torchFuel:60,mode:'playing'});
const hole=ICE_HOLES[1];
/** Standing on the ice just west of the carp pond's hole, facing east. */
const beside=()=>winter(hole.px-1,hole.py,1);
const says=(s:GameState,text:string)=>s.logs.some(l=>l.text.includes(text));

test('the holes are deep water in their own pond, with ice to stand on beside them',()=>{
 for(const h of ICE_HOLES){
  const p=onMap(h.px,h.py),s=winter(h.px,h.py,0);
  assert.equal(pondAt(h.px+.5,h.py+.5)?.index,h.pond);
  assert.ok(deepAt(s,p.x,p.y));assert.ok(openHole(s,p.x,p.y));assert.equal(onIce(s,p.x,p.y),false);
  assert.ok(onIce(s,p.x-1,p.y),'ice to the west');
  assert.equal(openHole({...s,frost:false},p.x,p.y),false,'no ice, no hole');
 }
});

test('who steps into the hole falls in: torch out, cold water, and he surfaces in it',()=>{
 const s=beside();assert.equal(swimming(s),false);
 const r=moveParty(s,'forward');
 assert.equal(r.moved,true);assert.equal(r.steppedWater,true);
 assert.equal(swimming(r.state),true);assert.equal(r.state.torchFuel,0);assert.equal(r.state.torchReserve,60);
 assert.equal(r.state.dive,undefined);assert.ok(says(r.state,'díry v ledu'));
 assert.ok(terrainHeight(r.state,(r.state.x+.5)*S,(r.state.y+.5)*S)<-1,'the sheet does not carry him here');
 const out=moveParty(r.state,'backward').state;
 assert.equal(swimming(out),false);assert.ok(says(out,'Vylezl jsi na led'));
});

test('under the ice one swims by diving and can come up only in the hole',()=>{
 let s=moveParty(beside(),'forward').state;
 s=toggleDive(s);assert.ok(s.dive);
 s=moveParty(s,'forward').state;
 assert.equal(s.x,onMap(hole.px+1,hole.py).x);
 assert.ok(underIce(s));assert.ok(swimming(s));
 const stuck=toggleDive(s);assert.ok(stuck.dive,'the sheet is overhead');assert.ok(says(stuck,'Nadechnout se dá jen v díře'));
 let back=moveParty(s,'backward').state;
 back=toggleDive(back);assert.equal(back.dive,undefined);assert.ok(swimming(back));
});

test('out of breath under the ice he gropes back to the hole and is hurt, never killed',()=>{
 let s=moveParty(beside(),'forward').state;
 s=moveParty(toggleDive(s),'forward').state;
 const hp=s.party.player.hp;
 for(let i=0;i<200&&s.dive;i++)s=tickDive(s,.5);
 assert.deepEqual({x:s.x,y:s.y},onMap(hole.px,hole.py));
 assert.ok(swimming(s));assert.equal(s.party.player.hp,Math.max(1,hp-DROWN_HURT));assert.ok(says(s,'doškrábal k díře'));
});

test('the frozen shallows are closed to a swimmer under the sheet, in both views',()=>{
 let s=moveParty(beside(),'forward').state;
 s=toggleDive(s);
 let edge:GameState|undefined;
 for(let i=0;i<8&&!edge;i++){
  const r=moveParty(s,'forward');
  if(!r.moved){edge=s;assert.match(r.bumpReason??'',/led a tady je mělko/);}else s=r.state;
 }
 assert.ok(edge,'he reaches the shallows');
 assert.ok(barredByIce(edge!,edge!.x+1,edge!.y));assert.equal(isPartyTileWalkable(edge!,edge!.x+1,edge!.y),false);
});

test('a frost that closes over a diver lifts him onto the ice; the weather traps nobody',()=>{
 const dived=toggleDive({...winter(hole.px+1,hole.py,0),frost:false});assert.ok(dived.dive);
 const froze=setFrost(dived,true);
 assert.equal(froze.dive,undefined);assert.equal(swimming(froze),false);
});

test('Glacies freezes the hole over',()=>{
 const s=winter(hole.px,hole.py,0),p=onMap(hole.px,hole.py);
 const covered={...s,ice:{floor:PRECINCT,cells:[p.x+','+p.y],left:30}} as GameState;
 assert.equal(openHole(covered,p.x,p.y),false);assert.equal(onIce(covered,p.x,p.y),true);
});
