// GOLDEN guard of the list of the Cella (docs/CELLA-FUNKCE.md): nothing of the room is left out of the list, the public list
// is the file in the code, hiding takes everything of a thing away and gives it back, and no save keeps it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const box=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const local=box(),fake:any={localStorage:local,sessionStorage:box(),location:{search:''}};
fake.parent=fake;(globalThis as any).window=fake;

const {CELLA_ALWAYS,CELLA_FEATURES,CELLA_FEATURE_IDS,PUBLIC_CELLA,axeByStove,bookShown,cellaHas,cellaListText,hiddenBy,readCellaList}=await import('./cellaFeatures');
const {CELLA_FREE,CELLA_PROP,CELLA_WALL,CELLA_WALL_IDS}=await import('./cellaLayout');
const {atDoor,readCellaPick,resetCellaProgress,showCella,writeCellaPick}=await import('./cellaAdmin');
const {atDesk,inAdminRoom,recopyPocket}=await import('./admin');
const {createInitialGameState,performHomeAction}=await import('./engine');
const {CELLA_FLY_ID}=await import('./cellaFly');
const {CELLA_SPIDER_ID}=await import('./cellaSpider');
const {CABINET_STOCK}=await import('./cabinets');
const {CONTAINERS}=await import('./library');
const {enterHost,muscaTarget}=await import('./musca');
const {flightFree}=await import('./adminFlight');
const {monasterySolids}=await import('./monasterySolids');
const {seatsOn}=await import('./seats');
const {emptyQuests}=await import('./quests/questProgress');
const {readExpedition,saveExpeditionState,serializeExpedition,loadExpeditionState,STORAGE_KEY}=await import('./saveState');
const {HOME_KEY}=await import('./homeKeep');
const {NOTES_KEY}=await import('./notes');
type GameState=import('./types').GameState;
type Direction=import('./types').Direction;
type FacilityId=import('./monasteryData').FacilityId;

const cella=():GameState=>atDesk(createInitialGameState(1465,true));
const bound=(s:GameState)=>{
 const out=new Set<string>();
 for(let y=1;y<=5;y++)for(let x=30;x<=34;x++){
  const t=s.floors[-1].tiles[y][x];
  for(const f of [t.wallFacility,...(t.wallFacilities??[])])if(f)out.add(f.facility);
  if(t.facility)out.add(t.facility);
 }
 return [...out].sort();
};
const has=(s:GameState,id:string)=>s.enemies.some(e=>e.id===id);
/** The party stands where a station of the Cella is used, with its panel open. */
function openAt(state:GameState,facility:FacilityId):GameState{
 for(let y=1;y<=5;y++)for(let x=30;x<=34;x++){
  const t=state.floors[-1].tiles[y][x];
  for(const f of [t.wallFacility,...(t.wallFacilities??[])])if(f?.facility===facility)
   return {...structuredClone(state),floor:-1,x,y,dir:f.face as Direction,activeInscription:{title:facility,latin:facility,body:'',facility}};
 }
 throw new Error('No '+facility+' in the Cella');
}
const seats=(s:GameState)=>{let n=0;for(let y=1;y<=5;y++)for(let x=30;x<=34;x++)n+=seatsOn(s,x,y).length;return n;};

test('every thing the Cella can have is in the list: stations, free pieces, editor pieces and books',()=>{
 const specs=CELLA_FEATURE_IDS.map(id=>CELLA_FEATURES[id]),walls=specs.flatMap(s=>s.wall??[]);
 for(const id of CELLA_WALL_IDS)assert.ok(walls.includes(id)||(CELLA_ALWAYS as readonly string[]).includes(id),id);
 for(const id of Object.keys(CELLA_FREE))assert.ok(specs.some(s=>s.free===id),id);
 for(const id of Object.keys(CELLA_PROP))assert.ok(specs.some(s=>s.props?.includes(id as keyof typeof CELLA_PROP)),id);
 for(const id of CONTAINERS.cella)assert.ok(specs.some(s=>s.book===id),id);
 for(const s of specs)if(s.needs)assert.ok(s.needs in CELLA_FEATURES,s.needs);
 for(const id of walls)assert.ok(id in CELLA_WALL,id);
});
test('with everything hidden only the windows are left to use: nothing bound in the room is outside the list',()=>{
 const s=cella();
 assert.ok(bound(s).length>8);
 assert.deepEqual(bound(showCella(s,CELLA_FEATURE_IDS)),[...CELLA_ALWAYS].sort());
});
test('the public list is the file in the code, written as the panel writes it, and it is the agreed base',()=>{
 const file=readFileSync('src/maps/cella-public.json','utf8');
 assert.equal(file,cellaListText(PUBLIC_CELLA));
 assert.deepEqual(readCellaList(JSON.parse(file)),[...PUBLIC_CELLA]);
 assert.deepEqual([...PUBLIC_CELLA],['desk','bed','washstand','chest','stove','armchair','bigTable','model','axe']);
 assert.equal(readCellaList({schemaVersion:1,shown:['desk','throne']}),null);
 assert.equal(readCellaList({schemaVersion:2,shown:[]}),null);
 assert.equal(readCellaList(null),null);
});
test('the base can keep the stove burning: flint and steel in the bag from the start, the axe by the stove',()=>{
 assert.equal(createInitialGameState(1465,true).bag.flint_steel,1);
 assert.ok(CABINET_STOCK.armory.includes('axe'));
 const map=showCella(cella(),hiddenBy(PUBLIC_CELLA)).floors[-1];
 assert.ok(axeByStove(map));
 assert.ok(!axeByStove(cella().floors[-1]),'with the cabinet there the axe hangs in it');
 assert.ok(!axeByStove({cellaHidden:hiddenBy(['desk','stove'])}));
});
test('what has lost its place goes with the thing it needs',()=>{
 const without=hiddenBy(CELLA_FEATURE_IDS.filter(id=>id!=='bookshelf'&&id!=='desk'&&id!=='stove'));
 assert.deepEqual(without,['desk','trips','stove','axe','bookshelf','spis','mappa']);
});
test('the axe by the stove is taken and returned like from the cabinet, and only when it stands there',()=>{
 const there=openAt(showCella(cella(),hiddenBy(PUBLIC_CELLA)),'stove'),took=performHomeAction(there,{kind:'take',item:'axe'});
 assert.equal(took.bag.axe,1);assert.equal(took.borrowed?.axe,1);
 const back=performHomeAction(took,{kind:'giveBack',item:'axe'});
 assert.equal(back.bag.axe??0,0);assert.equal(back.borrowed?.axe??0,0);
 const whole=openAt(cella(),'stove');
 assert.equal(performHomeAction(whole,{kind:'take',item:'axe'}),whole);
 assert.equal(performHomeAction(there,{kind:'take',item:'worn_iron_pickaxe'}),there);
});
test('hidden is not usable: the ways out of the desk, the treatise, the seats and the furniture in the way',()=>{
 const s=cella(),desk=openAt(s,'desk'),noTrips=openAt(showCella(s,['trips']),'desk');
 assert.notEqual(performHomeAction(desk,{kind:'setOut'}),desk);
 assert.equal(performHomeAction(noTrips,{kind:'setOut'}),noTrips);
 assert.equal(performHomeAction(noTrips,{kind:'toYard'}),noTrips);
 const shelf=openAt(showCella(s,['spis']),'bookshelf');
 assert.equal(performHomeAction(shelf,{kind:'study',item:'tractatus_araneis'}),shelf);
 assert.ok(!bookShown(shelf.floors[-1],'tractatus_araneis'));assert.ok(bookShown(shelf.floors[-1],'mappa_monasterii'));
 const bare=showCella(s,CELLA_FEATURE_IDS);
 assert.ok(monasterySolids(bare).length<monasterySolids(s).length);
 assert.ok(seats(s)>0);assert.equal(seats(bare),0);
});
test('a hidden formula is not known, its friend is gone, and both come back',()=>{
 const s=cella(),bare=showCella(s,['musca','aranea']);
 assert.ok(has(s,CELLA_FLY_ID)&&has(s,CELLA_SPIDER_ID));
 assert.ok(!has(bare,CELLA_FLY_ID)&&!has(bare,CELLA_SPIDER_ID));
 assert.ok(!cellaHas(bare.floors[-1],'musca'));
 assert.equal(flightFree(s,true),true);assert.equal(flightFree(bare,true),false);
 const offer=muscaTarget(bare,{enemies:new Map()} as any,{x:32,y:2,yaw:0},()=>true);
 assert.deepEqual(offer,{why:'Tuhle formuli ještě neznáš.'});
 assert.equal(enterHost(bare,CELLA_FLY_ID,'musca'),bare);
 const again=showCella(bare,[]);
 assert.ok(has(again,CELLA_FLY_ID)&&has(again,CELLA_SPIDER_ID));
});
test('hiding and showing again gives the same room, and the game given is not changed',()=>{
 const s=cella(),before=JSON.stringify(s),bare=showCella(s,CELLA_FEATURE_IDS),again=showCella(bare,[]);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(again.floors[-1],s.floors[-1]);
 assert.equal(showCella(s,[]),s);assert.equal(showCella(bare,[...CELLA_FEATURE_IDS]),bare);
 assert.deepEqual({party:bare.party,bag:bare.bag,monastery:bare.monastery},{party:s.party,bag:s.bag,monastery:s.monastery});
});
test('an open panel of a thing that goes is shut',()=>{
 const desk=openAt(cella(),'desk');
 assert.equal(showCella(desk,['desk']).activeInscription,null);
 assert.equal(showCella(desk,['bed']).activeInscription?.facility,'desk');
});
test('a save never keeps things out of sight: the app writes everything back, and a file that did not is mended',()=>{
 local.m.clear();
 const bare=showCella(cella(),CELLA_FEATURE_IDS);
 // as the app saves (App.tsx): nothing of the preview is written
 assert.ok(saveExpeditionState(showCella(bare,[])));
 assert.ok(!local.getItem(STORAGE_KEY)!.includes('cellaHidden'));
 const loaded=loadExpeditionState()!;
 assert.deepEqual(bound(loaded),bound(cella()));
 assert.ok(has(loaded,CELLA_FLY_ID)&&has(loaded,CELLA_SPIDER_ID));
 assert.match(readFileSync('src/App.tsx','utf8'),/saveExpeditionState\(showCella\(game,\[\]\)\)/);
 const raw=serializeExpedition(bare);
 local.setItem(STORAGE_KEY,raw);
 assert.equal(loadExpeditionState()!.floors[-1].cellaHidden,undefined);
 assert.ok(has(readExpedition(raw),CELLA_SPIDER_ID),'a file that is brought in gets the friends back');
});
test('the view from the door and the reset are the author\'s; the reset takes the treatise and the quests, not the things',()=>{
 const s=cella();
 assert.equal(atDoor(s),s,'outside the pocket the gate is shut');
 const door=atDoor(s,true);
 assert.ok(inAdminRoom(door));
 const t=door.floors[-1].tiles[door.y][door.x];
 assert.equal(t.kind,'floor');assert.equal(t.facility,undefined);
 const full={...s,aranea:2 as const,quests:{...emptyQuests(),modeEnabled:true,nextSerial:9,rewarded:3,facts:[{key:'x'} as any]}};
 assert.equal(resetCellaProgress(full),full);
 const reset=resetCellaProgress(full,true);
 assert.equal(reset.aranea,undefined);
 assert.deepEqual(reset.quests,{...emptyQuests(),modeEnabled:true});
 assert.deepEqual({party:reset.party,bag:reset.bag},{party:s.party,bag:s.bag});
 assert.equal(full.aranea,2);
});
test('the choice being tried is kept until the committed list changes under it',()=>{
 local.m.clear();
 assert.deepEqual(readCellaPick(),[...PUBLIC_CELLA]);
 writeCellaPick(['desk','bed']);
 assert.deepEqual(readCellaPick(),['desk','bed']);
 const [key]=[...local.m.keys()];
 local.setItem(key,JSON.stringify({...JSON.parse(local.getItem(key)!),base:'older'}));
 assert.deepEqual(readCellaPick(),[...PUBLIC_CELLA]);
 writeCellaPick([...PUBLIC_CELLA]);
 assert.equal(local.m.size,0);
});
test('a new copy takes the own game, cat, chest and notes, and writes nothing of the own game',()=>{
 local.m.clear();
 assert.ok(recopyPocket().why,'not from the own game');
 assert.ok(recopyPocket(true).why,'nothing saved yet');
 const own={...createInitialGameState(1465,true),expeditionId:'own-2',steps:77};
 assert.ok(saveExpeditionState(own));
 local.setItem(HOME_KEY,'{"home":2}');local.setItem(NOTES_KEY,'[]');local.setItem(HOME_KEY+'_admin','{"home":1}');
 const kept=new Map([STORAGE_KEY,HOME_KEY,NOTES_KEY].map(k=>[k,local.getItem(k)]));
 const taken=recopyPocket(true);
 assert.ok(taken.state&&inAdminRoom(taken.state));assert.equal(taken.state!.steps,77);
 assert.equal(local.getItem(HOME_KEY+'_admin'),'{"home":2}');assert.equal(local.getItem(NOTES_KEY+'_admin'),'[]');
 for(const [key,value] of kept)assert.equal(local.getItem(key),value,key);
 local.removeItem(NOTES_KEY);
 assert.ok(recopyPocket(true).state);assert.equal(local.getItem(NOTES_KEY+'_admin'),null,'notes the own game has not are gone from the pocket too');
 local.setItem(STORAGE_KEY,'{broken');
 assert.ok(recopyPocket(true).why);
});
test('a game taken up with "Continue" gets the friendly spider it was saved without',()=>{
 local.m.clear();
 const s=cella();s.enemies=s.enemies.filter(e=>e.id!==CELLA_SPIDER_ID);
 assert.ok(saveExpeditionState(s));
 assert.ok(has(loadExpeditionState()!,CELLA_SPIDER_ID));
});
