import test from 'node:test';
import assert from 'node:assert/strict';
import {createMonasteryVisit,getContextualInteractLabel,interactDungeon,isPassable,moveParty,tickPonds,toggleChalkMark} from './engine';
import {PLAN,PRECINCT,SITES,applyPonds,createPrecinct,onMap} from './precinctData';
import {PONDS,RIVER_LEVEL,SLUICES,WADE,basinOf,depthAt,flowing,fullPonds,groundAt,readPonds,stepPonds,wadeable,type PondState} from './ponds';
import {STORAGE_KEY,loadExpeditionState,saveExpeditionState} from './saveState';
import {castSpell,isIced,spellBlocker,LUX_STEPS} from './spells';
import {footstep} from './audio/events';
import type {GameState} from './types';

const storage=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const at=(x:number,y:number,dir:0|1|2|3):GameState=>({...createMonasteryVisit(),floor:PRECINCT,...onMap(x,y),dir});
const run=(s:PondState,seconds:number)=>{for(let i=0;i<seconds*4;i++)s=stepPonds(s,.25);return s;};
const opened=(s:PondState,...gates:number[]):PondState=>({level:s.level,open:s.open.map((o,i)=>gates.includes(i)||o)});
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.02,a+' is not '+b);
const tile=(s:GameState,x:number,y:number)=>{const p=onMap(x,y);return s.floors[PRECINCT].tiles[p.y][p.x];};
/** The middle of the carp pond. */
const DEEP={x:-28,y:-8};

test('Ponds lie where the core map has them, and the water can only run downhill to the river',()=>{
 for(const p of PONDS){const s=SITES.find(s=>s.id===p.site)!;assert.deepEqual([p.x,p.y,p.w,p.h],[s.x,s.y,s.w,s.h],p.site);assert.ok(p.bed<p.full-WADE,p.site+' is too shallow to bar the way');}
 assert.ok(PONDS[0].full>PONDS[1].full&&PONDS[1].full>PONDS[2].full);
 assert.ok(RIVER_LEVEL<PONDS[2].bed,'the last pond can be emptied only if the river lies below its bottom');
 assert.equal(SLUICES.at(-1)!.to,null);
 for(const p of PONDS){const b=basinOf(p);assert.equal(groundAt(b.cx,b.cy),p.bed);assert.equal(groundAt(p.x,p.y),0);}
});

test('Sluices: the ponds are emptied from the bottom one, a full pond below holds the water back',()=>{
 const full=fullPonds();assert.equal(stepPonds(full,1),full,'shut and full, nothing moves');
 assert.deepEqual(flowing(full),[false,false,false,false]);
 // Only the upper gates: every pond keeps at least the level of the one below it
 let s=run(opened(full,1),60);near(s.level[0],PONDS[1].full);near(s.level[2],PONDS[2].full);assert.equal(flowing(s)[1],false);
 s=run(opened(full,2),60);near(s.level[1],PONDS[2].full);
 // Out into the river first, then the others run dry one after another
 s=run(opened(full,3),60);near(s.level[2],PONDS[2].bed);near(s.level[1],PONDS[1].full);
 s=run(opened(s,2),60);near(s.level[1],PONDS[1].bed);
 s=run(opened(s,1),60);near(s.level[0],PONDS[0].bed);
 // And they fill again from the race, the upper ones running over into the lower
 s=run({level:s.level,open:[true,false,false,false]},200);s.level.forEach((l,i)=>near(l,PONDS[i].full));
});

test('Sluices: a full pond bars the middle and lets one wade round its edge, a drained one is open ground',()=>{
 const f=createPrecinct(),b=basinOf(PONDS[2]),deep=onMap(DEEP.x,DEEP.y);
 assert.equal(isPassable(f.tiles[deep.y][deep.x]),false);assert.equal(f.tiles[deep.y][deep.x].site,'piscinaIII');
 const rim=onMap(PONDS[2].x,PONDS[2].y);assert.equal(f.tiles[rim.y][rim.x].yard,'pond');assert.equal(isPassable(f.tiles[rim.y][rim.x]),true);
 assert.ok(depthAt(undefined,b.cx,b.cy)>WADE);assert.equal(wadeable(undefined,DEEP.x,DEEP.y),false);
 assert.equal(wadeable({open:[false,false,false,false],level:[PONDS[0].full,PONDS[1].full,PONDS[2].bed]},DEEP.x,DEEP.y),true);
});

test('Sluices in the game: worked by hand, the carp pond empties, the save keeps it and what was chalked on its bed',()=>storage(m=>{
 let s=at(-29,-13,2);s.expeditionId='x';
 assert.equal(getContextualInteractLabel(s),'Vytáhnout stavidlo');
 s=interactDungeon(s).state;assert.equal(s.ponds!.open[3],true);assert.equal(getContextualInteractLabel(s),'Spustit stavidlo');
 for(let i=0;i<80;i++)s=tickPonds(s,.5);
 near(s.ponds!.level[2],PONDS[2].bed);assert.ok(s.logs.some(l=>l.text.startsWith('Kaprový rybník je vypuštěný')));
 assert.equal(tile(s,DEEP.x,DEEP.y).kind,'floor');assert.equal(createPrecinct().tiles[onMap(DEEP.x,DEEP.y).y][onMap(DEEP.x,DEEP.y).x].kind,'fixture','the shared map stays full');
 s={...s,...onMap(DEEP.x,DEEP.y)};s=toggleChalkMark(s);assert.equal(tile(s,DEEP.x,DEEP.y).chalkMark,true);
 assert.ok(saveExpeditionState(s));
 const back=loadExpeditionState()!;assert.deepEqual([back.x,back.y],[s.x,s.y]);assert.deepEqual(back.ponds,s.ponds);
 assert.equal(tile(back,DEEP.x,DEEP.y).kind,'floor');assert.equal(tile(back,DEEP.x,DEEP.y).chalkMark,true);
 // Nonsense in the save: the ponds are full again and the party is not left in deep water
 const raw=JSON.parse(m.get(STORAGE_KEY)!);assert.ok(raw.ponds);raw.ponds={open:'yes',level:[null]};m.set(STORAGE_KEY,JSON.stringify(raw));
 const mended=loadExpeditionState()!;assert.equal(mended.ponds,undefined);assert.equal(isPassable(mended.floors[PRECINCT].tiles[mended.y][mended.x]),true);
}));

test('Sluices in the game: whoever stands on the bed when the water comes back gets to the bank',()=>{
 const b=basinOf(PONDS[2]);
 let s:GameState={...at(Math.floor(b.cx),Math.floor(b.cy),0),ponds:{open:[true,true,true,false],level:PONDS.map(p=>p.bed)}};
 const before={x:s.x,y:s.y};
 for(let i=0;i<400;i++)s=tickPonds(s,.5);
 near(s.ponds!.level[2],PONDS[2].full);assert.notDeepEqual({x:s.x,y:s.y},before);
 assert.equal(isPassable(s.floors[PRECINCT].tiles[s.y][s.x]),true);assert.ok(wadeable(s.ponds,s.x+PLAN.x0,s.y+PLAN.y0));
});

test('Sluices in the game: deep water stops the step, the shallows splash',()=>{
 const f=createPrecinct(),row=Math.floor(basinOf(PONDS[2]).cy),p=PONDS[2];
 let x=p.x-1;const s0=at(x,row,1);let s=s0,steps=0;
 while(steps<p.w){const next=moveParty(s,'forward').state;if(next.x===s.x)break;s=next;steps++;}
 assert.ok(steps>0&&steps<p.w/2,'stops before the middle');assert.equal(isPassable(f.tiles[s.y][s.x+1]),false);
 assert.ok(s.logs.some(l=>l.text.startsWith('Brodíš se rybníkem'))||moveParty(s,'forward').state.logs.some(l=>l.text.includes('moc hluboká')));
});

test('Sluices: what a save says about the water is checked',()=>{
 assert.equal(readPonds(undefined),undefined);assert.equal(readPonds({open:[true],level:[0]}),undefined);
 assert.equal(readPonds({open:[1,0,0,0],level:[0,0,0]}),undefined);
 assert.deepEqual(readPonds({open:[true,false,false,false],level:[5,-9,-1]}),{open:[true,false,false,false],level:[PONDS[0].full,PONDS[1].bed,-1]});
});

test('Formulas work under the open sky: a light by the pond at night, and ice on its water to stand on',()=>{
 const b=basinOf(PONDS[2]),y=Math.floor(b.cy);
 // on the west rim of the full carp pond, looking east into the deep
 let s:GameState={...at(PONDS[2].x,y,1),calm:100,torchFuel:100};
 assert.equal(spellBlocker(s,'lux'),null,'a burning torch is no reason to refuse it outdoors');
 const lit=castSpell(s,'lux');assert.equal(lit.lux,LUX_STEPS);assert.ok(lit.calm<s.calm);
 assert.equal(spellBlocker(s,'glacies'),null,'pond water is water');
 s=castSpell(s,'glacies');
 assert.equal(s.ice!.floor,PRECINCT);assert.ok(s.ice!.cells.length>1);assert.ok(isIced(s,PRECINCT,s.x+1,s.y));
 // half drained, one wades; over ice the same step is dry
 let w:GameState={...at(DEEP.x,DEEP.y,1),calm:100,ponds:{open:[false,false,false,false],level:[PONDS[0].full,PONDS[1].full,PONDS[2].bed+.5]}};
 applyPonds(w.floors[PRECINCT],w.ponds!);
 const wet=moveParty({...w,logs:[]},'forward').state;
 assert.equal(wet.x,w.x+1);
 w=castSpell(w,'glacies');assert.ok(isIced(w,PRECINCT,w.x+1,w.y));
 const dry=moveParty({...w,logs:[]},'forward').state;
 assert.equal(dry.x,w.x+1);assert.ok(!dry.logs.some(l=>l.text.startsWith('Brodíš')));
 assert.equal(footstep(dry),'stepSoil');
});
