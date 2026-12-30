import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,interactDungeon,isPassable,moveParty,performHomeAction,returnToDesk,canReturnToDesk,revealAround} from './engine';
import {CELLA,CELLA_DESK,CELLA_WINDOW,CELLA_BOOKSHELVES,DESK_OUT,MONASTERY_FLOOR,inCella,facilityNote,installWinterGarden,wallFacilityFacing,type FacilityId} from './monasteryData';
import {HOME_DOORS,PRECINCT,homeDoor,onMap} from './precinctData';
import {readExpedition,serializeExpedition,loadExpeditionState,STORAGE_KEY,getSaveIssue} from './saveState';
import {BREACH,SANCTUM} from './world/caveData';
import {atRefuge,refreshOffers,setQuestMode} from './quests/questProgress';
import {deskWordFits} from './deskWord';
import type {Direction} from './types';

function home(x:number,y:number,dir:Direction){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=MONASTERY_FLOOR;s.x=x;s.y=y;s.dir=dir;revealAround(s,MONASTERY_FLOOR,x,y);return s;
}
/** Stands where a fixture can be used and opens its plaque, as a press of the use key does. */
function at(facility:FacilityId,base=home(0,0,0)){
 const f=base.floors[MONASTERY_FLOOR];
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
  const w=f.tiles[y][x].wallFacility;
  if(w?.facility!==facility)continue;
  const s=interactDungeon({...base,floor:MONASTERY_FLOOR,x,y,dir:w.face}).state;
  assert.equal(s.activeInscription?.facility,facility,facility);
  return s;
 }
 assert.fail('no '+facility);
}

test('Cella: the door in the Foculus’ west wall leads in and out',()=>{
 const door=HOME_DOORS[HOME_DOORS.length-1];
 let s=home(door.enter.x+1,door.enter.y,3);
 s=moveParty(s,'forward').state;
 s=interactDungeon(s).state;
 assert.ok(inCella(s.x),`still at ${s.x},${s.y}`);
 // one arrives facing into the room; turned about, the same door leads back
 s.dir=(s.dir+2)%4 as Direction;
 assert.equal(homeDoor(s)?.door,door);
 s=interactDungeon(s).state;
 assert.ok(!inCella(s.x)&&s.x<6,`back at ${s.x},${s.y}`);
});

test('Cella: everything that stands there can be looked at',()=>{
 for(const id of ['desk','bookshelf','cabinet','armory','toolCabinet','bed','washstand','tray','chest','cellaWindow','roundWindow'] as FacilityId[]){
  const s=at(id);assert.ok(s.x>CELLA.x0&&s.x<CELLA.x1&&s.y>CELLA.y0&&s.y<CELLA.y1,`${id} at ${s.x},${s.y}`);
 }
 assert.deepEqual([at('desk').x,at('desk').y,at('desk').dir],[CELLA_DESK.x,CELLA_DESK.y,CELLA_DESK.dir]);
 assert.equal(at('cellaWindow').x,CELLA_WINDOW.x);
});

test('Cella: the relocated desk and all three bookcases face their own walls',()=>{
 const state=home(CELLA_DESK.x,CELLA_DESK.y,CELLA_DESK.dir);
 assert.deepEqual(CELLA_DESK,{x:30,y:1,dir:3});
 const floor=state.floors[MONASTERY_FLOOR],corner=floor.tiles[1][30];
 assert.ok(isPassable(corner));
 assert.equal(wallFacilityFacing(corner,3),'desk');
 assert.equal(wallFacilityFacing(corner,0),'bookshelf');
 assert.equal(wallFacilityFacing(corner,1),undefined);
 assert.equal(wallFacilityFacing(corner,2),undefined);
 assert.equal(interactDungeon(state).state.activeInscription?.facility,'desk');
 for(const shelf of CELLA_BOOKSHELVES){
  const s=interactDungeon(home(shelf.x,shelf.y,shelf.dir)).state;
  assert.equal(s.activeInscription?.facility,'bookshelf');
  assert.equal(performHomeAction(s,{kind:'setOut'}),s,'no desk action at a bookcase');
 }
});

test('Cella: a pre-relocation saved floor updates only the old desk/bookcase stations',()=>{
 const state=home(32,1,0),floor=state.floors[MONASTERY_FLOOR];
 floor.tiles[1][30].wallFacility={face:0,facility:'bookshelf'};
 delete floor.tiles[1][30].wallFacilities;
 delete floor.tiles[1][31].wallFacility;
 floor.tiles[1][32].wallFacility={face:0,facility:'desk'};
 floor.tiles[1][32].chalkMark=true;
 floor.tiles[1][31].chalkMark=true;
 state.activeInscription=facilityNote('desk');
 const elsewhere=structuredClone(floor.tiles[3][30]);
 const oldSave=serializeExpedition(state);
 installWinterGarden(state);
 assert.deepEqual([state.x,state.y,state.dir],[32,1,0],'do not move a saved party');
 assert.equal(state.activeInscription,null,'a stale desk plaque cannot remain open');
 assert.equal(floor.tiles[1][32].chalkMark,true);
 assert.equal(floor.tiles[1][31].chalkMark,true);
 assert.deepEqual(floor.tiles[3][30],elsewhere);
 // Actual browser load performs the project's normal post-read migrations.
 const g=globalThis as any,previous=g.window,storage=new Map([[STORAGE_KEY,oldSave]]);
 let loaded:ReturnType<typeof loadExpeditionState>=null;
 g.window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 try{loaded=loadExpeditionState();}finally{if(previous===undefined)delete g.window;else g.window=previous;}
 assert.ok(loaded,getSaveIssue()??'legacy save must open');
 for(const migrated of [state,loaded]){
  const f=migrated.floors[MONASTERY_FLOOR];
  assert.equal(wallFacilityFacing(f.tiles[1][30],3),'desk');
  for(const shelf of CELLA_BOOKSHELVES)assert.equal(wallFacilityFacing(f.tiles[shelf.y][shelf.x],shelf.dir),'bookshelf');
  assert.equal(f.tiles[1][32].chalkMark,true);
 }
});

test('Cella: the shutters close and open, the bed rests',()=>{
 let s=performHomeAction(at('cellaWindow'),{kind:'window'});
 assert.equal(s.monastery.cellaWindowOpen,false);
 assert.equal(performHomeAction(s,{kind:'window'}).monastery.cellaWindowOpen,true);
 const tired=at('bed');tired.party.player.hp=1;
 s=performHomeAction(tired,{kind:'rest'});
 assert.equal(s.party.player.hp,s.party.player.maxHp);
 assert.match(s.logs.slice(0,3).map(l=>l.text).join(' '),/lůžku/);
});

test('Cella: the desk sends the party to the cave and takes it back',()=>{
 const desk=at('desk'),out=performHomeAction(desk,{kind:'setOut'});
 assert.deepEqual([out.floor,out.x,out.y],[DESK_OUT.floor,DESK_OUT.x,DESK_OUT.y]);
 assert.equal(out.world.breached,true);
 assert.equal(out.floors[SANCTUM.floor].tiles[BREACH.y][BREACH.x].kind,'floor');
 const quests=refreshOffers(setQuestMode(out,true));
 assert.ok(atRefuge(quests),'stands at the Refuge');assert.ok(quests.quests!.offers.length,'quests are offered there');
 const kept=readExpedition(serializeExpedition(quests));
 assert.ok(canReturnToDesk(kept),'the way back survives a save');
 const back=returnToDesk(kept);
 assert.deepEqual([back.floor,back.x,back.y,back.dir],[MONASTERY_FLOOR,CELLA_DESK.x,CELLA_DESK.y,CELLA_DESK.dir]);
 assert.ok(!canReturnToDesk(back)&&!back.fromDesk);
 assert.ok(readExpedition(serializeExpedition(back)));
});

test('Cella: nothing but the desk sends anyone anywhere, and only a set-out party has the way back',()=>{
 for(const id of ['bed','chest','bookshelf'] as FacilityId[]){const s=at(id);assert.equal(performHomeAction(s,{kind:'setOut'}),s,id);}
 const s=home(2,2,0);s.floor=1;
 assert.equal(canReturnToDesk(s),false);assert.equal(returnToDesk(s),s);
});

test('Cella: for now the way back is open from anywhere on the surface, and from nowhere else',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=PRECINCT;Object.assign(s,onMap(0,10));
 assert.equal(s.fromDesk,undefined);assert.ok(canReturnToDesk(s));
 const back=returnToDesk(s);
 assert.deepEqual([back.floor,back.x,back.y],[MONASTERY_FLOOR,CELLA_DESK.x,CELLA_DESK.y]);
 assert.ok(!canReturnToDesk(back));
 s.floor=2;assert.equal(canReturnToDesk(s),false);
});

test('the desk’s word: anything else is refused',async()=>{
 for(const word of ['','open','heslo','subterra'])assert.equal(await deskWordFits(word),false,word);
});

test('grounds saved before they grew westward land on the same places',()=>{
 const s=createInitialGameState(1465,true);s.mode='playing';
 // a beast set down on an open square of the part which moved
 const grounds=s.floors[PRECINCT],o=onMap(0,0),square={x:0,y:0};
 for(let py=4;py<20&&!square.x;py++)for(let px=-30;px<-18;px++)if(isPassable(grounds.tiles[py+o.y]?.[px+o.x])){square.x=px+o.x;square.y=py+o.y;break;}
 assert.ok(square.x,'an open square in the western grounds');
 const beast=s.enemies.find(e=>e.floor===PRECINCT)!;
 Object.assign(beast,square);delete beast.roam;
 const saved=JSON.parse(serializeExpedition(s));
 assert.equal(saved.precinct.v,3);
 // version 2 counted from 41, 20 off the plan's origin, and everything west stood 8 squares further east
 const old=structuredClone(saved);old.precinct.v=2;
 const was=old.enemies.find((e:{id:string})=>e.id===beast.id);
 was.x=square.x-o.x+8+41;was.y=square.y-o.y+20;
 const now=readExpedition(JSON.stringify(old)).enemies.find(e=>e.id===beast.id)!;
 assert.deepEqual([now.x,now.y],[square.x,square.y]);
});
