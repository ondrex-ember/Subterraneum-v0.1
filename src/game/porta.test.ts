import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SCRUB,onMap} from './precinctData';
import * as THREE from 'three';
import {createInitialGameState,interactDungeon,moveParty,getFrontCoords,isPassable,arrivalDirection} from './engine';
import {BREACH,CAVE_ENTRY,SANCTUM} from './world/caveData';
import {getTile} from './world/worldStore';
import {HOME_POS} from './monasteryData';
import {createBreachVisual,breachBlocks,fracturePose,BREACH_COLLAPSE_SECONDS} from './breachVisual';
import {createMonasteryExterior,exteriorRoofMaterial,monasteryFootprint,MONASTERY_EXTERIOR} from './monasteryExterior';
import {deriveAudioCues} from './audio/events';
import type {GameState,Direction,LocationId} from './types';
function fresh(floor:LocationId,x:number,y:number,dir:Direction){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=floor;s.x=x;s.y=y;s.dir=dir;s.enemies=[];return s;
}
function forwardWalkable(s:GameState){
 const p=getFrontCoords(s),t=getTile(s,p.x,p.y);
 assert.ok(isPassable(t??null),JSON.stringify({floor:s.floor,p,t,dir:s.dir}));
 assert.ok(!['breach','breach_return','stairs_up','stairs_down','hatch_up','hatch_down','monastery_up','monastery_down','foculus_up'].includes(t!.kind));
}
test('Porta: the split wall falls to the pickaxe only; the way back comes out in the chamber, facing into it',()=>{
 let s=fresh(2,BREACH.fromX,BREACH.fromY,BREACH.approachDir),a=interactDungeon(s,'default',()=>20);
 assert.equal(a.state.world.breached,false);assert.equal(a.sound,'fail');
 s.bag.worn_iron_pickaxe=1;const open=interactDungeon(s);assert.equal(open.state.world.breached,true);
 const cues=deriveAudioCues(s,open.state,{kind:'interact',result:open.sound});assert.ok(cues.filter(c=>c.id==='bump').length>=2);
 s=open.state;s.x=SANCTUM.portal.x;s.y=SANCTUM.portal.y-1;s.dir=2;
 s=moveParty(interactDungeon(s).state,'forward').state;assert.deepEqual([s.floor,s.x,s.y,s.dir],[3,CAVE_ENTRY.x,CAVE_ENTRY.y,CAVE_ENTRY.dir]);forwardWalkable(s);
 s=moveParty(s,'backward').state;assert.deepEqual([s.floor,s.x,s.y,s.dir],[2,BREACH.returnX,BREACH.returnY,BREACH.returnDir]);forwardWalkable(s);
 assert.equal(moveParty(s,'forward').moved,true);
});
test('Porta: all authored portals face playable interior, including a serialized old cellar stair direction',()=>{
 const portalCases:[LocationId,number,number,Direction,LocationId][]=[
  [-1,HOME_POS.entry.x,HOME_POS.entry.y,2,-2],[-1,6,3,0,-1],[-1,48,9,2,-1],[-1,46,5,3,-2],[-2,51,14,1,-1],[-1,7,8,3,-2],[-2,52,27,0,-1],[-2,54,28,1,-1],
  [-1,HOME_POS.hatch.x,HOME_POS.hatch.y,3,1],
  [1,HOME_POS.cellar.x,HOME_POS.cellar.y,2,-1],
  [-2,48,16,2,1],[1,1,1,3,-2],[1,7,1,1,2],[2,1,1,3,1],
 ];
 for(const [floor,x,y,dir,dest] of portalCases){
  const s=fresh(floor,x,y,dir);s.floors[1].entryFromBelow!.dir=2; // real legacy save
  const a=interactDungeon(s).state;assert.equal(a.floor,dest);forwardWalkable(a);
  assert.equal(arrivalDirection(a,a.dir),a.dir);
 }
});
test('Porta: breach same bricks evolve from intact wall to settled debris and preserve the opening',()=>{
 const blocks=breachBlocks(),loose=blocks.filter(b=>b.loose);assert.equal(blocks.length,24);assert.equal(loose.length,10);
 for(const b of loose){const a=fracturePose(b,0),z=fracturePose(b,1);assert.equal(a.x,b.x);assert.equal(a.y,b.y);assert.ok(z.y<.3&&z.z<1&&z.z>b.z);}
 const m=new THREE.MeshStandardMaterial(),closed=createBreachVisual(false,m,null),open=createBreachVisual(true,m,null);
 assert.equal(closed.root.position.x,BREACH.x*3);assert.equal(closed.root.rotation.y,-Math.PI/2);
 assert.ok(closed.root.children.some(v=>v.name==='Padající a usazené kameny'));
 const movable=open.root.getObjectByName('Padající a usazené kameny') as THREE.InstancedMesh;
 const before=new THREE.Matrix4(),after=new THREE.Matrix4(),restored=new THREE.Matrix4();
 open.update({kind:'collapse',life:BREACH_COLLAPSE_SECONDS});movable.getMatrixAt(0,before);
 open.update({kind:'collapse',life:.45});movable.getMatrixAt(0,after);
 assert.notDeepEqual(before.elements,after.elements);open.update();movable.getMatrixAt(0,restored);
 const reload=createBreachVisual(true,m,null),done=new THREE.Matrix4();(reload.root.getObjectByName(movable.name) as THREE.InstancedMesh).getMatrixAt(0,done);
 assert.deepEqual(restored.elements,done.elements);
});
test('Porta: exterior door on actual east monastery portal; footprint excludes the playable garden square',()=>{
 const m=new THREE.MeshStandardMaterial(),roof=exteriorRoofMaterial();
 const g=createMonasteryExterior({wall:m,trim:m,base:m,iron:m,wood:m,roof});
 assert.equal(g.position.z,(HOME_POS.garden.y+.5)*3);assert.equal(g.rotation.y,-Math.PI/2);
 assert.ok(g.position.x>(HOME_POS.garden.x+1)*3);
 assert.ok(!monasteryFootprint((HOME_POS.garden.x+.5)*3,(HOME_POS.garden.y+.5)*3));
 assert.ok(monasteryFootprint(MONASTERY_EXTERIOR.x+1,MONASTERY_EXTERIOR.z));
 g.updateMatrixWorld(true);
 const door=g.getObjectByName('Dubové dveře')!;const pos=new THREE.Vector3();door.getWorldPosition(pos);
 assert.equal(Math.round(pos.z*10)/10,MONASTERY_EXTERIOR.z);assert.ok(pos.x>21);
 assert.ok(g.getObjectByName('Klášterní věž'));assert.ok(g.getObjectByName('Střecha — západní sklon'));
 // On the big map the same front stands over the door of the north wing
 const at=onMap(SCRUB.x+HOME_POS.garden.x,SCRUB.y+HOME_POS.garden.y),s=fresh(-2,at.x,at.y,1),approach=moveParty(s,'forward');assert.equal(approach.moved,true);
 assert.equal(getTile(s,at.x+2,at.y)?.kind,'monastery_up');assert.equal(interactDungeon(approach.state).state.floor,-1);
 roof.map?.dispose();roof.dispose();m.dispose();
});
