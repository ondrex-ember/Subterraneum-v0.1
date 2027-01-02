import {isCellaFriend} from './cellaSpider';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty} from './engine';
import {installLacus} from './dungeonData';
import {deepAt,swimming} from './swim';
import {LACUS,LACUS_CRYPT,LACUS_LADDER,LACUS_OAK,LACUS_ORIGIN,LACUS_WATER_Y,isLacusMap,lacusGround,lacusTerrain,lacusSolids} from './lacusData';
import {buildLacus} from './lacusView';
import {terrainHeight} from './ground';
import {readExpedition,serializeExpedition} from './saveState';
import {isPartyTileWalkable} from './freeLook';
import {waterSource} from './water';

const fresh=()=>createInitialGameState(1465,true);
function atLake(){
 const s=fresh();s.floor=2;s.x=LACUS_CRYPT.x;s.y=LACUS_CRYPT.y;s.dir=0;s.activeEnemyId=null;
 return interactDungeon(s).state;
}
test('Lacus ladder goes both ways without touching the old sealed gate or opening a dynamic world',()=>{
 const s=fresh();s.floor=2;s.x=5;s.y=6;s.dir=0;const before=structuredClone(s.world);
 assert.match(getContextualInteractLabel(s)??'',/žebříku/);
 const n=interactDungeon(s).state;
 assert.equal(n.floor,LACUS);assert.deepEqual([n.x,n.y],[20,6]);assert.deepEqual(n.world,before);
 assert.equal(n.floors[2].tiles[7][7].kind,'sealed_deep');
 const gate=fresh();gate.floor=2;gate.x=6;gate.y=7;gate.dir=1;
 assert.match(getContextualInteractLabel(gate)??'',/zapečetěnou bránu/);
 assert.equal(n.floors[3],undefined);assert.equal(n.enemies.filter(e=>e.floor===LACUS&&!isCellaFriend(e)).length,0,'no foe by the lake, only the resident bat');
 assert.equal(n.x+LACUS_ORIGIN.dx,LACUS_CRYPT.x);assert.equal(n.y+LACUS_ORIGIN.dy,LACUS_CRYPT.y);
 const back=interactDungeon(n).state;assert.deepEqual([back.floor,back.x,back.y],[2,5,6]);
 assert.deepEqual(back.world,before);
});
test('old saves keep their marks and gain exactly one linked location; custom portals are untouched',()=>{
 const s=fresh();delete s.floors[LACUS];delete s.floors[2].tiles[6][5].portal;s.floors[2].tiles[6][5].chalkMark=true;s.floors[2].explored[6][5]=true;
 const before=structuredClone(s.floors[2]);
 assert.equal(installLacus(s),true);assert.equal(installLacus(s),false);
 const after=structuredClone(s.floors[2]);delete after.tiles[6][5].portal;assert.deepEqual(after,before);
 const imported=readExpedition(serializeExpedition(s));assert.ok(imported.floors[LACUS]);assert.ok(imported.floors[2].tiles[6][5].chalkMark);
 const old=fresh();delete old.floors[LACUS];delete old.floors[2].tiles[6][5].portal;
 assert.ok(readExpedition(serializeExpedition(old)).floors[LACUS]);
 const own=fresh();delete own.floors[LACUS];own.floors[2].tiles[6][5].portal={targetFloor:1,targetX:7,targetY:1};
 assert.equal(installLacus(own),false);assert.equal(own.floors[2].tiles[6][5].portal?.targetFloor,1);
 const custom=fresh();custom.floors[LACUS]={...custom.floors[1],id:LACUS};delete custom.floors[2].tiles[6][5].portal;
 assert.equal(isLacusMap(custom.floors[LACUS]),false);assert.equal(installLacus(custom),false);
 custom.floor=LACUS;assert.equal(deepAt(custom,3,8),false);
});
test('there is a continuous dry route to the lake; all pool cells are connected and the oak is an island',()=>{
 const s=atLake(),m=s.floors[LACUS],kind=(x:number,y:number)=>m.tiles[y]?.[x]?.kind;
 const flood=(x:number,y:number,allowed:(x:number,y:number)=>boolean)=>{
  const todo=[[x,y]],seen=new Set([x+','+y]);
  for(const [a,b] of todo)for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const u=a+dx,v=b+dy,k=u+','+v;if(!seen.has(k)&&allowed(u,v)){todo.push([u,v]);seen.add(k);}
  }
  return seen;
 };
 const dry=flood(s.x,s.y,(x,y)=>['floor','hatch_up'].includes(kind(x,y)??''));
 assert.ok(dry.has('5,14'));assert.ok(!dry.has('7,7'));
 const pool=flood(14,7,(x,y)=>kind(x,y)==='cave_pool');
 assert.ok(pool.has('17,6'));assert.ok(pool.has('3,8'));
 assert.equal(pool.size,m.tiles.flat().filter(t=>t.kind==='cave_pool').length);
 assert.ok(isPartyTileWalkable(s,14,7));assert.ok(!isPartyTileWalkable(s,14,6));
});
test('swim through the breach, emerge on the isolated island, then save and return',()=>{
 let s=atLake();s.x=19;s.y=7;s.dir=3;
 assert.equal(waterSource(s),'pool');
 for(let i=0;i<11;i++){const r=moveParty(s,'forward',()=>20);assert.equal(r.moved,true,i.toString());s=r.state;}
 assert.deepEqual([s.x,s.y],[8,7]);assert.equal(swimming(s),false);
 s=readExpedition(serializeExpedition(s));assert.equal(s.floor,LACUS);assert.equal(s.x,8);
 s.dir=1;assert.equal(deepAt(s,9,7),true);
 assert.equal(swimming(moveParty(s,'forward',()=>20).state),true);
 assert.ok(lacusSolids(s).length);
});
test('actual basin is below one flat waterline; dry bank and trunk support follow the rendered terrain',()=>{
 const s=atLake(),m=s.floors[LACUS],t=lacusTerrain(m);
 assert.equal(t.height(9*S,22),LACUS_WATER_Y); // east shore of island
 const middle=lacusGround(10.5,22.5,m);assert.ok(middle < -3);
 assert.ok(lacusGround(61.5,19.5,m)>1);
 assert.ok(t.roof(43.5,22.5)<t.roof(24,24));assert.ok(t.roof(24,24)>LACUS_OAK.height+1);
 assert.equal(terrainHeight(s,61.5,19.5),lacusGround(61.5,19.5,m));
 const root=new THREE.Group(),v=buildLacus(root,m);
 const water=root.getObjectByName('lacus water plane') as THREE.Mesh;
 assert.ok(v.tree);assert.ok(v.triangles<50000);assert.ok(water);
 const p=water.geometry.attributes.position;
 for(let i=0;i<p.count;i++)assert.equal(p.getY(i),LACUS_WATER_Y);
 assert.equal(p.count/54,m.tiles.flat().filter(t=>t.kind==='cave_pool').length);
 assert.ok(root.getObjectByName('lacus rotten oak ladder'));
 assert.ok(root.getObjectByName('Quercus glowing foliage'));
});
const S=3;
