import test from 'node:test';
import assert from 'node:assert/strict';
import {cloneState,createInitialGameState,createMonasteryVisit,getContextualInteractLabel,interactDungeon,isPassable,moveParty,toggleChalkMark} from './engine';
import {buildFloorFromBlueprint,appendSilva,extendSilvaArboretum,upgradeSilvaTrails} from './mapBlueprints';
import {SILVA_ORIGINAL_ROWS,silvaAsset,validSilva} from './silvaData';
import {HOME_DOORS,NORTH_GATE,PRECINCT,PRECINCT_H,PRECINCT_W,SCRUB_GATE,SITES,createPrecinct,installPrecinct,onMap,woodland} from './precinctData';
import {loadExpeditionState,saveExpeditionState,serializeExpedition,STORAGE_KEY} from './saveState';
import type {GameState} from './types';

const storage=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const at=(x:number,y:number,dir:0|1|2|3):GameState=>({...createMonasteryVisit(),floor:PRECINCT,...onMap(x,y),dir});

test('Abbey grounds: every free square is reachable on foot and every site can be walked up to',()=>{
 const f=createPrecinct();assert.deepEqual([f.width,f.height,f.tiles.length,f.tiles[0].length],[PRECINCT_W,PRECINCT_H,PRECINCT_H,PRECINCT_W]);
 const start=onMap(3,7),seen=new Set<string>(),touched=new Set<string>(),q=[[start.x,start.y]];
 while(q.length){const [x,y]=q.pop()!,t=f.tiles[y]?.[x];if(!t||seen.has(x+','+y))continue;if(!isPassable(t)){if(t.site)touched.add(t.site);continue;}seen.add(x+','+y);q.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);}
 f.tiles.forEach((row,y)=>row.forEach((t,x)=>{if(isPassable(t))assert.ok(seen.has(x+','+y),`${x-20},${y-5} is cut off`);if(t.silva){assert.ok(validSilva(t.silva));if(t.silva.asset)assert.ok(silvaAsset(t.silva.asset),t.silva.asset);if(t.kind==='bush_wall')assert.ok(t.silva.asset);}}));
 for(const s of SITES)assert.ok(touched.has(s.id),s.id);
});
test('The plan holds: garden 6×6 under the Foculus, arboretum beside the garden, the corridor and the forest',()=>{
 const f=createPrecinct(),tile=(x:number,y:number)=>f.tiles[y+5][x+20];
 for(let y=7;y<=12;y++)for(let x=-2;x<=3;x++)assert.ok(tile(x,y).yard,`${x},${y}`);
 assert.ok([7,8,9,10,11,12].every(y=>woodland(4,y)==='arboretum'));assert.equal(tile(6,8).kind,'monastery_up');assert.equal(woodland(5,8),'arboretum');
 assert.equal(woodland(9,11),'arboretum');assert.equal(woodland(10,11),'forest');assert.ok(isPassable(tile(9,11))&&isPassable(tile(10,11)));
});
test('Doors and gates lead there and back',()=>{
 for(const [i,x,y,dir] of [[0,3,5,2],[1,7,8,3],[2,6,3,0]] as const){
  let s:GameState={...createMonasteryVisit(),x,y,dir};const d=HOME_DOORS[i];assert.equal(getContextualInteractLabel(s),d.leave);
  s=interactDungeon(s).state;assert.equal(s.floor,d.floor);
  if(d.floor===PRECINCT){const o=onMap(d.out.x,d.out.y);assert.deepEqual([s.x,s.y,s.dir],[o.x,o.y,d.out.dir]);s={...s,dir:((d.out.dir+2)%4) as 0|1|2|3};}
  assert.equal(getContextualInteractLabel(s),d.come);s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[-1,d.enter.x,d.enter.y]);
 }
 let s=at(NORTH_GATE.x,NORTH_GATE.y+1,0);s=moveParty(s,'forward').state;assert.equal(s.floor,PRECINCT);s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[0,SCRUB_GATE.x,SCRUB_GATE.y]);
 const back=interactDungeon(s).state;assert.equal(back.floor,PRECINCT);assert.equal(back.expeditionStarted,s.expeditionStarted);
});
test('A building site says what it will be and cannot be walked into',()=>{
 const s=at(0,14,2),east=at(12,18,1);assert.equal(getContextualInteractLabel(east),'Prohlédnout: Kapitulní síň');assert.equal(moveParty(east,'forward').moved,false);
 assert.equal(interactDungeon(east).state.activeInscription?.latin,'CAPITULUM');assert.ok(s);
});
test('Copies of the state share the grounds; chalk stays in its own state and in the save, which holds nothing else of them',()=>storage(m=>{
 const s=at(-1,2,2);const other=cloneState(s);assert.equal(other.floors[PRECINCT].tiles,s.floors[PRECINCT].tiles);assert.notEqual(other.floors[1].tiles,s.floors[1].tiles);
 const marked=toggleChalkMark(s),{x,y}=s;assert.equal(marked.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.notEqual(s.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.notEqual(createPrecinct().tiles[y][x].chalkMark,true);
 assert.ok(saveExpeditionState(marked));assert.ok(!m.get(STORAGE_KEY)!.includes('CAPITULUM'));
 const back=loadExpeditionState()!;assert.deepEqual([back.floor,back.x,back.y],[PRECINCT,x,y]);assert.equal(back.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.equal(back.floors[PRECINCT].tiles.length,PRECINCT_H);
}));
test('An expedition saved in the old forest wakes up in the new one; a redrawn scrub is left alone',()=>storage(m=>{
 const wooded=()=>{const f=buildFloorFromBlueprint({id:0,name:'Křoviny',subtitle:'',era:'',isOutdoors:true,wallKind:'bush_wall',rows:SILVA_ORIGINAL_ROWS,entryFromBelow:{x:4,y:6,dir:0}});appendSilva(f);upgradeSilvaTrails(f);extendSilvaArboretum(f);return f;};
 const save=(y:number,x:number,change?:(s:any)=>void)=>{const s=JSON.parse(serializeExpedition(createInitialGameState(1465,true)));delete s.precinct;s.expeditionId='stara';s.floors['0']=wooded();s.floors['0'].tiles[6][5].chalkMark=true;s.floor=0;s.x=x;s.y=y;s.enemies[0].floor=0;s.enemies[0].x=4;s.enemies[0].y=12;change?.(s);m.set(STORAGE_KEY,JSON.stringify(s));return loadExpeditionState()!;};
 for(const [y,x,wood] of [[10,5,'forest'],[18,4,'arboretum']] as const){
  const s=save(y,x);assert.equal(s.floor,PRECINCT);assert.equal(woodland(s.x-20,s.y-5),wood);assert.ok(isPassable(s.floors[PRECINCT].tiles[s.y][s.x]));
  assert.equal(s.floors[0].height,8);assert.equal(s.floors[0].tiles[6][5].chalkMark,true);assert.equal(s.floors[0].tiles[7][6].portal?.targetFloor,PRECINCT);assert.deepEqual([s.enemies[0].x,s.enemies[0].y],[4,2]);
 }
 const scrub=save(5,3);assert.deepEqual([scrub.floor,scrub.x,scrub.y],[0,3,5]);
 const own=save(5,3,s=>{s.floors['0'].tiles[12][4].kind='floor';});assert.equal(own.floors[0].height,24);assert.ok(own.floors[PRECINCT]);
 const again=structuredClone(scrub);installPrecinct(again);assert.deepEqual(again,scrub);
}));
