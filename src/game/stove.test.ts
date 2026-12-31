// Guard of docs/TOPENI.md: the numbers on that card. A test here may change only together
// with the card, after the author has decided the rule.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,performHomeAction,revealAround} from './engine';
import {advanceMonastery,createMonasteryFloor,facilityNote,installWinterGarden,MONASTERY_FLOOR,HOME_FUEL_MAX,type FacilityId} from './monasteryData';
import {PRECINCT} from './precinctData';
import {silvaAsset} from './silvaData';
import {BASKET_LOGS,coldStove,LOG_SECONDS,logsWord,readStove,stoveBlocker,stoveLogs,STOVE_LOGS,type StoveOp} from './stove';
import {LOG_YIELD,TINDER_YIELD,WOOD_REGROWS} from './woodcutting';
import {bagCount,bagPlacesUsed} from './inventory';
import {itemDef} from './itemCatalog';
import {readExpedition,serializeExpedition} from './saveState';
import type {Direction,GameState} from './types';

/** Standing in the Cella before one of its stations, with its plaque open. */
function at(facility:FacilityId,x:number,y:number,dir:Direction,base=createInitialGameState(1465,true)):GameState{
  const s=structuredClone(base);
  Object.assign(s,{mode:'playing',floor:MONASTERY_FLOOR,x,y,dir});revealAround(s,MONASTERY_FLOOR,x,y);
  const open=interactDungeon(s).state;
  assert.equal(open.activeInscription?.facility,facility);
  return open;
}
const atStove=(base?:GameState)=>at('stove',30,4,3,base);
const atBed=(base?:GameState)=>at('bed',30,5,3,base);
const use=(s:GameState,op:StoveOp)=>performHomeAction(s,{kind:'stove',op});
const supplied=()=>{const s=createInitialGameState(1465,true);s.bag.firewood=12;s.bag.tinder=1;return s;};

/** Faces a silva tile of the given family in the forest from a free square beside it. */
function inForest(family:'log'|'fungi',base=createInitialGameState(1465,true),skip=0):GameState{
  const s=structuredClone(base),f=s.floors[PRECINCT];
  const steps:[number,number,Direction][]=[[0,1,0],[-1,0,1],[0,-1,2],[1,0,3]];
  let seen=0;
  for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
    if(silvaAsset(f.tiles[y][x].silva?.asset)?.family!==family)continue;
    const from=steps.find(([dx,dy])=>f.tiles[y+dy]?.[x+dx]?.kind==='floor');
    if(!from||seen++<skip)continue;
    Object.assign(s,{mode:'playing',floor:PRECINCT,x:x+from[0],y:y+from[1],dir:from[2],activeInscription:null});
    return s;
  }
  assert.fail('no '+family+' in the forest');
}

test('the numbers of the card',()=>{
  assert.deepEqual([LOG_SECONDS,STOVE_LOGS,BASKET_LOGS,LOG_YIELD,TINDER_YIELD,WOOD_REGROWS],[7200,12,9,6,1,200]);
  assert.equal(STOVE_LOGS*LOG_SECONDS,86400,'a full stove burns a day');
  assert.equal(HOME_FUEL_MAX,86400);
  assert.deepEqual([itemDef('firewood').stack,itemDef('tinder').stack],[4,5]);
  assert.ok(itemDef('firewood').localOnly&&itemDef('tinder').localOnly);
  assert.deepEqual([1,2,4,5,9].map(logsWord),['poleno','polena','polena','polen','polen']);
});

test('the stove stands where the second bed station was; the bed stays',()=>{
  const f=createMonasteryFloor();
  assert.equal(f.tiles[4][30].wallFacility?.facility,'stove');
  assert.equal(f.tiles[5][30].wallFacility?.facility,'bed');
});

test('the stove is tended from the square before it, where the key would otherwise only seat him',()=>{
  const f=createMonasteryFloor();
  assert.equal(f.tiles[4][31].wallFacility?.facility,'stove');
  const s=at('stove',31,4,3,supplied());
  assert.equal(stoveLogs(use(s,'fill').monastery.stove),12);
  const old=createInitialGameState(1465,true);
  Object.assign(old.floors[MONASTERY_FLOOR].tiles[4][31],{wallFacility:undefined});
  installWinterGarden(old);
  assert.equal(old.floors[MONASTERY_FLOOR].tiles[4][31].wallFacility?.facility,'stove');
});

test('basket, stove, flint and tinder: a full day of heat',()=>{
  let s=atStove(supplied());
  assert.equal(stoveBlocker(s,coldStove(),'light'),'Nejdřív nalož dřevo.');
  assert.equal(use(s,'light'),s);
  s=use(s,'store');
  assert.deepEqual([s.monastery.stove?.basket,bagCount(s,'firewood')],[9,3]);
  assert.equal(use(s,'store'),s,'the basket takes nine');
  s=use(s,'fill');
  assert.deepEqual([stoveLogs(s.monastery.stove),s.monastery.stove!.basket,bagCount(s,'firewood'),s.monastery.stove!.lit],[12,0,0,false]);
  s=use(s,'light');
  assert.deepEqual([s.monastery.stove!.lit,s.monastery.stove!.heat,bagCount(s,'tinder'),bagCount(s,'flint_steel')],[true,86400,0,1]);
  assert.equal(use(s,'light'),s);
  advanceMonastery(s.monastery,7200);
  assert.equal(stoveLogs(s.monastery.stove),11);
  advanceMonastery(s.monastery,86400);
  assert.deepEqual(s.monastery.stove,{lit:false,heat:0,basket:0});
});

test('what is missing is said, and one log can be added to a burning stove',()=>{
  const s=supplied(),stove={lit:false,heat:LOG_SECONDS,basket:0};
  delete s.bag.tinder;
  assert.match(stoveBlocker(s,stove,'light')!,/troud/);
  s.bag.tinder=1;delete s.bag.flint_steel;
  assert.match(stoveBlocker(s,stove,'light')!,/křesadlo/i);
  assert.match(stoveBlocker({bag:{}},coldStove(),'add')!,/v lese sekerou/);
  let t=use(atStove(supplied()),'add');
  assert.equal(stoveLogs(t.monastery.stove),1);
  t=use(use(t,'light'),'add');
  assert.deepEqual([stoveLogs(t.monastery.stove),bagCount(t,'firewood'),t.monastery.stove!.lit],[2,10,true]);
});

test('an unlit stove keeps its wood however long one waits',()=>{
  const s=use(atStove(supplied()),'fill');
  advanceMonastery(s.monastery,10*86400);
  assert.equal(stoveLogs(s.monastery.stove),12);
});

test('the bed in the Cella: cold +30, the rest four fifths from the stove and one fifth from the Foculus',()=>{
  const calm=(stoveOn:boolean,hearthOn:boolean,from=40)=>{
    const s=atBed();s.calm=from;s.monastery.fuel=hearthOn?7200:0;
    s.monastery.stove={lit:stoveOn,heat:stoveOn?14400:0,basket:0};
    const after=performHomeAction(s,{kind:'rest'});
    if(stoveOn)assert.equal(after.monastery.stove!.heat,14400-3600,'an hour of rest burns half a log');
    return after.calm;
  };
  assert.deepEqual([calm(false,false),calm(false,true),calm(true,false),calm(true,true)],[70,76,94,100]);
  assert.equal(calm(false,false,75),100);
});

test('the Foculus hearth rests as before, whatever the stove does',()=>{
  const s=createInitialGameState(1465,true);Object.assign(s,{mode:'playing',floor:MONASTERY_FLOOR});
  const f=s.floors[MONASTERY_FLOOR];
  const bench=f.tiles.flatMap((row,y)=>row.map((t,x)=>({t,x,y}))).find(o=>o.t.facility==='bench')!;
  const sides:[number,number,Direction][]=[[0,1,0],[-1,0,1],[0,-1,2],[1,0,3]];
  const [dx,dy,dir]=sides.find(([dx,dy])=>f.tiles[bench.y+dy]?.[bench.x+dx]?.kind==='floor')!;
  Object.assign(s,{x:bench.x+dx,y:bench.y+dy,dir,calm:40,activeInscription:facilityNote('bench')});
  s.monastery.fuel=0;s.monastery.stove={lit:true,heat:86400,basket:0};
  assert.equal(performHomeAction(s,{kind:'rest'}).calm,70);
  s.monastery.fuel=7200;s.monastery.stove=coldStove();
  assert.equal(performHomeAction(s,{kind:'rest'}).calm,100);
});

test('forest: six logs from a fallen trunk, only with an axe, again after 200 steps',()=>{
  let s=inForest('log');
  assert.match(getContextualInteractLabel(s)!,/chce sekeru/);
  let r=interactDungeon(s);
  assert.equal(bagCount(r.state,'firewood'),0);
  assert.match(r.state.logs[0].text,/skříni na zbraně/);
  s.bag.axe=1;
  assert.equal(getContextualInteractLabel(s),'Nasekat polena');
  s=interactDungeon(s).state;
  assert.equal(bagCount(s,'firewood'),LOG_YIELD);
  assert.equal(getContextualInteractLabel(s),'Rozsekaný kmen');
  assert.equal(bagCount(interactDungeon(s).state,'firewood'),LOG_YIELD);
  s.steps+=WOOD_REGROWS-1;
  assert.equal(bagCount(interactDungeon(s).state,'firewood'),LOG_YIELD);
  s.steps+=1;
  assert.equal(bagCount(interactDungeon(s).state,'firewood'),2*LOG_YIELD);
});

test('forest: two trunks give a day of heat, and the fungi one tinder',()=>{
  let s=inForest('log');s.bag.axe=1;
  s=interactDungeon(s).state;
  const second=inForest('log',s,1);
  s=interactDungeon(second).state;
  assert.equal(bagCount(s,'firewood'),STOVE_LOGS);
  s=inForest('fungi',s);
  assert.equal(getContextualInteractLabel(s),'Seškrábnout troud');
  s=interactDungeon(s).state;
  assert.equal(bagCount(s,'tinder'),TINDER_YIELD);
  assert.equal(bagCount(interactDungeon(s).state,'tinder'),TINDER_YIELD);
});

test('forest: nothing is cut when the logs do not fit in the bag',()=>{
  const s=inForest('log');
  s.bag={axe:1,bread:60};
  assert.ok(bagPlacesUsed(s)>=12);
  const r=interactDungeon(s);
  assert.equal(bagCount(r.state,'firewood'),0);
  assert.equal(r.state.woodcut,undefined);
});

test('a save keeps the stove and the cut trunks; an older one gets the stove station',()=>{
  let s=use(use(atStove(supplied()),'fill'),'light');
  s.woodcut={'-2:1,1':250};
  const back=readExpedition(serializeExpedition(s));
  assert.deepEqual(back.monastery.stove,s.monastery.stove);
  assert.deepEqual(back.woodcut,s.woodcut);
  const old=createInitialGameState(1465,true);
  old.floors[MONASTERY_FLOOR].tiles[4][30].wallFacility={face:3,facility:'bed'};
  delete old.monastery.stove;
  installWinterGarden(old);
  assert.equal(old.floors[MONASTERY_FLOOR].tiles[4][30].wallFacility?.facility,'stove');
  const loaded=readExpedition(serializeExpedition(old));
  assert.equal(loaded.monastery.stove,undefined);
  assert.equal(loaded.floors[MONASTERY_FLOOR].tiles[4][30].wallFacility?.facility,'stove');
});

test('nonsense in a saved stove is mended',()=>{
  assert.deepEqual(readStove({lit:true,heat:-5,basket:99}),{lit:false,heat:0,basket:9});
  assert.deepEqual(readStove({lit:true,heat:9e9,basket:'x'}),{lit:true,heat:86400,basket:0});
  assert.deepEqual(readStove(null),coldStove());
});
