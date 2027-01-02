// GOLDEN guard of the public base (docs/CELLA-FUNKCE.md): the public game as the author looks at it with the house open,
// `?edice=verejna&dum=1`. The Cella has the base only, the outdoors stays shut.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const box=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const fake:any={localStorage:box(),sessionStorage:box(),location:{search:'?edice=verejna&dum=1'}};
fake.parent=fake;(globalThis as any).window=fake;

const {ADMIN,PUBLIC_EDITION,PUBLIC_OPEN,SLOT,floorOpen,housePreview}=await import('./edition');
const {createInitialGameState,createMonasteryVisit,interactDungeon,performHomeAction}=await import('./engine');
const {CLOSED_DOOR,holdBack}=await import('./editionGate');
const {HOME_DOORS,PRECINCT}=await import('./precinctData');
const {PUBLIC_HIDDEN,axeByStove}=await import('./cellaFeatures');
const {showCella}=await import('./cellaAdmin');
const {CELLA_FLY_ID}=await import('./cellaFly');
const {CELLA_SPIDER_ID}=await import('./cellaSpider');
const {SPELL_IDS,knownSpells}=await import('./spells');
const {stoveBlocker,coldStove}=await import('./stove');
const {handbook}=await import('./handbook');
type GameState=import('./types').GameState;
type Direction=import('./types').Direction;

const cellaDoor=HOME_DOORS.find(d=>d.leave==='Vejít do cely')!;
/** Walks up to a door of the house from the side it is entered by and opens it. */
const through=(s:GameState,door:typeof HOME_DOORS[number])=>{
 const at:GameState={...s,floor:-1,x:door.inside.x,y:door.inside.y,dir:((door.enter.dir+2)%4) as Direction};
 return {at,next:interactDungeon(at).state};
};

test('the author\'s look: house open, outdoors shut, the public saved game, no admin',()=>{
 assert.equal(PUBLIC_EDITION,true);assert.equal(ADMIN,false);assert.equal(SLOT,'_verejna');
 assert.deepEqual([...PUBLIC_OPEN],['underground','house']);
 assert.ok(floorOpen(-1));for(const floor of [-2,0,7,9])assert.ok(!floorOpen(floor));
 assert.equal(housePreview('public'),false,'the real public build does not take the address');
});
test('from the cellars up the hatch to the Foculus and through the door into the Cella',()=>{
 const s=createInitialGameState(1465,true),floor=s.floors[1];
 s.y=floor.tiles.findIndex(r=>r.some(t=>t.kind==='foculus_up'));s.x=floor.tiles[s.y].findIndex(t=>t.kind==='foculus_up');
 const up=holdBack(s,interactDungeon(s).state);
 assert.equal(up.floor,-1);
 const {at,next}=through(up,cellaDoor),inside=holdBack(at,next);
 assert.deepEqual([inside.floor,inside.x,inside.y],[-1,cellaDoor.out.x,cellaDoor.out.y]);
});
test('every door of the house that leads outside stays shut and says so',()=>{
 const doors=HOME_DOORS.filter(d=>d.floor===PRECINCT);
 assert.ok(doors.length>=3);
 for(const door of doors){
  const {at,next}=through(createMonasteryVisit(1465),door);
  assert.equal(next.floor,PRECINCT,'the engine itself still knows the way: '+door.leave);
  const held=holdBack(at,next);
  assert.equal(held.floor,-1,door.leave);assert.deepEqual(held.activeInscription,CLOSED_DOOR);
 }
});
test('the Cella has the base only: no formulas found yet, no friends of them, the axe by the stove',()=>{
 const game=createMonasteryVisit(1465),s=showCella(game,PUBLIC_HIDDEN);
 for(const id of ['trips','tray','cabinet','armory','toolCabinet','bookshelf','spis','mappa','musca','aranea'] as const)
  assert.ok(PUBLIC_HIDDEN.includes(id),id);
 for(const id of ['desk','bed','washstand','chest','stove','armchair','bigTable','model','axe'] as const)assert.ok(!PUBLIC_HIDDEN.includes(id),id);
 assert.deepEqual([...knownSpells(s)],['lux','aqua','glacies']);assert.equal(knownSpells(game).length,SPELL_IDS.length);
 assert.ok(!s.enemies.some(e=>e.id===CELLA_FLY_ID||e.id===CELLA_SPIDER_ID));
 assert.ok(axeByStove(s.floors[-1]));
 let stove:GameState|null=null;
 for(let y=1;y<=5&&!stove;y++)for(let x=30;x<=34&&!stove;x++){
  const f=s.floors[-1].tiles[y][x],w=[f.wallFacility,...(f.wallFacilities??[])].find(w=>w?.facility==='stove');
  if(w)stove={...s,x,y,dir:w.face as Direction,activeInscription:{title:'stove',latin:'stove',body:'',facility:'stove'}};
 }
 assert.equal(performHomeAction(stove!,{kind:'take',item:'axe'}).bag.axe,1);
});
test('there is no way to the forest yet: the stove says so and the Journal leaves out the page about wood',()=>{
 const s=createInitialGameState(1465,true);delete s.bag.firewood;
 assert.match(stoveBlocker(s,coldStove(),'add')!,/zatím zavřená/);
 const pages=handbook().map(p=>p.id);
 assert.ok(pages.includes('cella')&&pages.includes('stove'));assert.ok(!pages.includes('wood'));
});
test('the app lays the public list over every game and offers only known formulas',()=>{
 const app=readFileSync('src/App.tsx','utf8');
 assert.match(app,/PUBLIC_EDITION\?PUBLIC_HIDDEN:/);assert.match(app,/\(ADMIN\|\|PUBLIC_EDITION\)/);
 for(const ui of ['DungeonHud','RealtimeCombatHud','CombatPanel','journal/SpellsPage'])
  assert.doesNotMatch(readFileSync('src/components/'+ui+'.tsx','utf8'),/SPELL_IDS/,ui);
});
