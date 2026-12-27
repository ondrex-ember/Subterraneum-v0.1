import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SILVA_ASSETS,SILVA_GROUNDS,SILVA_ORIGINAL_ROWS,validSilva,silvaWeather,silvaSampleTile} from './silvaData';
import {appendSilva,upgradeSilvaTrails,buildFloorFromBlueprint,serializeFloorToBlueprint,validateStaticFloor,type StaticFloorsPack} from './mapBlueprints';
import {createInitialFloors} from './dungeonData';
import {createInitialGameState,isPassable,moveParty} from './engine';
import {buildSilvaLand,silvaTrailLinks} from './silvaTrails';
import {buildSilvaForest} from './silvaRenderer';
import {applySilvaBrush} from '../editor/silvaBrush';
import {footstep} from './audio/events';
import packJson from '../maps/static-floors.json';
import type {DungeonTile} from './types';
const pack=packJson as unknown as StaticFloorsPack;
const old=()=>buildFloorFromBlueprint({id:0,name:'Kraj',subtitle:'',era:'',isOutdoors:true,wallKind:'bush_wall',rows:SILVA_ORIGINAL_ROWS,entryFromBelow:{x:4,y:6,dir:0}});
test('SILVA integrates without relocating existing entrances; all new open tiles reachable',()=>{
 const f=createInitialFloors(1465)[0];
 assert.equal(f.width,9);assert.equal(f.height,16);
 assert.equal(f.tiles[4][6].kind,'monastery_up');assert.equal(f.tiles[6][4].kind,'hatch_down');
 assert.equal(f.tiles[7][6].kind,'floor');assert.deepEqual(f.entryFromBelow,{x:4,y:6,dir:0});
 const seen=new Set<string>(),q:[[number,number]]|[number,number][]=[[6,7]];
 while(q.length){const [x,y]=q.shift()!,key=x+','+y;if(seen.has(key)||!isPassable(f.tiles[y]?.[x]??null))continue;seen.add(key);for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])q.push([x+dx,y+dy]);}
 for(let y=7;y<f.height;y++)for(let x=0;x<f.width;x++)if(isPassable(f.tiles[y][x]))assert.ok(seen.has(x+','+y),'unreachable '+x+','+y);
 const result=validateStaticFloor(pack.floors[0],pack.enemies,pack.containers,pack.floors);assert.deepEqual(result.issues.filter(i=>i.severity==='error'),[]);
});
test('existing untouched maps extend once; changed maps stay unchanged',()=>{
 const f=old();f.tiles[6][4].chalkMark=true;f.explored[6][4]=true;const previous=structuredClone(f.tiles[6][4]);
 assert.equal(appendSilva(f),true);assert.equal(appendSilva(f),false);assert.deepEqual(f.tiles[6][4],previous);assert.equal(f.explored[6][4],true);assert.ok(f.explored.slice(8).every(row=>row.every(v=>!v)));
 const custom=old();custom.tiles[1][1].kind='floor';const copy=structuredClone(custom);assert.equal(appendSilva(custom),false);assert.deepEqual(custom,copy);
});
test('forest catalog has 46 valid variants; blueprint and brush preserve all settings',()=>{
 assert.equal(SILVA_ASSETS.length,46);assert.equal(new Set(SILVA_ASSETS.map(a=>a.id)).size,46);assert.equal(SILVA_GROUNDS.length,6);
 const f=createInitialFloors(1465)[0],t=f.tiles[8][6];
 const brush=applySilvaBrush(t,{type:'asset',asset:'birch_bent',blocking:true});
 assert.equal(brush.kind,'bush_wall');assert.equal(brush.silva?.asset,'birch_bent');
 f.tiles[8][6]={...brush,silva:{...brush.silva!,scale:1.35,rotation:135,seed:1234}};
 const rebuilt=buildFloorFromBlueprint(serializeFloorToBlueprint(f,'bush_wall'));assert.deepEqual(rebuilt.tiles,f.tiles);
 assert.equal(validSilva({...f.tiles[8][6].silva,scale:5}),false);
 const protectedTile:DungeonTile={kind:'hatch_down'};assert.equal(applySilvaBrush(protectedTile,{type:'asset',asset:'oak_wide',blocking:true}),protectedTile);
 assert.equal(applySilvaBrush(f.tiles[8][6],{type:'erase'}).silva?.asset,undefined);
 const painted=applySilvaBrush(t,{type:'ground',ground:'moss',density:'dense'});assert.equal(painted.kind,t.kind);assert.equal(painted.silva?.ground,'moss');
});
test('normal movement enters the forest and natural barriers use existing collision; sound responds to terrain',()=>{
 const s=createInitialGameState(1465,true);s.floor=0;s.x=6;s.y=6;s.dir=2;s.enemies=[];
 const entry=moveParty(s,'forward');assert.equal(entry.moved,true);assert.equal(entry.state.y,7);assert.equal(footstep(entry.state),'stepSoil');
 const next=moveParty(entry.state,'forward');assert.equal(next.moved,true);assert.equal(next.state.y,8);
 next.state.dir=1;assert.equal(moveParty(next.state,'forward').moved,false);
 next.state.floors[0].tiles[8][6].silva={ground:'slate',density:'clearing'};assert.equal(footstep(next.state),'stepStone');
 assert.deepEqual([0,28,56,84].map(silvaWeather),['calm','mist','rain','calm']);
});
test('every catalog asset renders finite real 3D geometry with nearest textures',()=>{
 const f=old();f.width=8;f.height=6;f.tiles=Array.from({length:6},(_,y)=>Array.from({length:8},(_,x):DungeonTile=>({kind:'bush_wall',silva:{asset:SILVA_ASSETS[(y*8+x)%SILVA_ASSETS.length].id,ground:'leaves',density:'clearing',seed:42+x+y*7}})));
 const root=new THREE.Group(),v=buildSilvaForest(root,f);assert.ok(v&&v.triangles>10000);assert.ok(root.children[0].children.length<22);
 root.traverse(o=>{if(o instanceof THREE.Mesh){const p=o.geometry.getAttribute('position');assert.ok(p.count>0);assert.ok(Array.from(p.array).every(Number.isFinite));const m=o.material as THREE.MeshStandardMaterial;if(m.map)assert.equal(m.map.magFilter,THREE.NearestFilter);o.geometry.dispose();m.dispose();}});
 assert.ok(v.cells===48);
});

test('the meandering trail is one connected network and adjacent widths meet exactly',()=>{
 const f=createInitialFloors(1465)[0],land=buildSilvaLand(f),seen=new Set<string>(),q=[[6,7]];
 while(q.length){const [x,y]=q.shift()!,key=x+','+y;if(seen.has(key)||!land.routes.has(key))continue;seen.add(key);for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])q.push([x+dx,y+dy]);}
 assert.equal(seen.size,land.routes.size);
 const south=silvaTrailLinks(f,6,7).find(l=>l.points.at(-1)?.y===8)!;
 const north=silvaTrailLinks(f,6,8).find(l=>l.points.at(-1)?.y===8)!;
 assert.deepEqual(south.points.at(-1),north.points.at(-1));
 assert.ok(land.edge(6.5,7.5)<0);
});
test('visual terrain is continuous with flat movement axes and nonzero banks',()=>{
 const f=createInitialFloors(1465)[0],land=buildSilvaLand(f);
 for(let y=7;y<f.height;y++)for(let x=0;x<f.width;x++){if(f.tiles[y][x].kind==='floor')assert.equal(land.height(x+.5,y+.5),0);}
 assert.ok(land.height(7.5,8.5)>.3);
 assert.ok(Math.abs(land.height(7.999999,8.5)-land.height(8.000001,8.5))<.001);
 assert.equal(land.height(6.5,7),0);
});
test('old Silva sample upgrades once without overwriting a custom map or explored data',()=>{
 const f=createInitialFloors(1465)[0];for(let y=7;y<f.height;y++)for(let x=0;x<f.width;x++)f.tiles[y][x].silva=silvaSampleTile(x,y,f.tiles[y][x].kind==='bush_wall',true);
 f.explored[8][6]=true;f.tiles[6][4].chalkMark=true;const original=structuredClone(f);
 assert.ok(upgradeSilvaTrails(f));assert.equal(upgradeSilvaTrails(f),false);assert.equal(f.explored[8][6],true);assert.equal(f.tiles[6][4].chalkMark,true);
 original.tiles[7][6].silva!.rotation=40;const before=structuredClone(original);assert.equal(upgradeSilvaTrails(original),false);assert.deepEqual(original,before);
});
test('trail and bank brush preserve collision and validate JSON parameters',()=>{
 const t:DungeonTile={kind:'floor'};
 const a=applySilvaBrush(t,{type:'ground',ground:'path',density:'clearing',pathWidth:2.5,pathCurve:-.5});
 const b=applySilvaBrush(a,{type:'bank',bank:1.55});
 assert.equal(b.kind,'floor');assert.equal(b.silva?.pathWidth,2.5);assert.equal(b.silva?.pathCurve,-.5);assert.equal(b.silva?.bank,1.55);
 assert.ok(validSilva(b.silva));assert.equal(validSilva({...b.silva,pathCurve:1}),false);assert.equal(validSilva({...b.silva,bank:-1}),false);
});
