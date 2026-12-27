import test from 'node:test';
import assert from 'node:assert/strict';
import staticFloorsData from '../maps/static-floors.json';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,moveParty} from './engine';
import {installCatWays} from './dungeonData';
import {BOND_MAX,joinCat,LORE,SCROLL_IDS,witnessCat,type CatLevel} from './catBond';
import {callCat} from './homeKeep';
import {endCatPower} from './catPowers';
import {catCanPass,catCanStep,catTouches,holeWords,scoutRings,threadHole} from './catWays';
import {buildFloorFromBlueprint,serializeFloorToBlueprint,validateStaticFloor,type StaticFloorsPack} from './mapBlueprints';
import {brushTile,CAT_HOLE,sameAsBrush} from '../editor/palette';
import type {GameState} from './types';

const at=(floor:1|2,x:number,y:number,dir:0|1|2|3=0,level:CatLevel=5):GameState=>{
 const s=createInitialGameState(1465,true);Object.assign(s,{floor,x,y,dir,steps:1,enemies:[]});
 joinCat(s,{bond:BOND_MAX,level,scrolls:[...SCROLL_IDS],lore:[],name:'Felis',coat:'black',mood:'mystic'});callCat(s);return s;
};
const reach=(s:GameState,x:number,y:number)=>scoutRings(s,s.x,s.y,40).flat().some(t=>t.x===x&&t.y===y);

test('Cat ways: a hole leads straight through and only her; people meet a wall and are told so',()=>{
 const s=at(1,2,7,2);
 assert.ok(catCanPass(s,2,8)&&reach(s,2,10));
 assert.ok(!catCanStep(s,3,8,2,8),'not from the side, where the ladder stands');
 assert.ok(!moveParty(s,'forward').moved);assert.equal(getContextualInteractLabel(s),'Nahlédnout do díry u podlahy');
 assert.match(interactDungeon(s).state.logs[0].text,/Převtělení \[9\]/);
 assert.match(holeWords(at(1,2,7,2,3)),/Ještě ne/);
 const dead=at(1,2,7,2);dead.floors[1].tiles[9][2]={kind:'wall'};assert.ok(!catCanPass(dead,2,8),'without the other end it is no way');
});
test('Cat ways: she is drawn into the middle of a hole and cannot stray inside',()=>{
 const s=at(1,2,7,2),pose={x:2.2,y:7.7,yaw:Math.PI/2};
 for(let i=0;i<30;i++)threadHole(s,pose,1,.03);assert.ok(Math.abs(pose.x-2.5)<1e-6);
 const aside={x:2.2,y:7.7,yaw:0};threadHole(s,aside,1,.03);assert.equal(aside.x,2.2,'who walks along the wall is left alone');
 const inside={x:2.6,y:8.4,yaw:1};for(let i=0;i<30;i++)threadHole(s,inside,0,.03);assert.ok(Math.abs(inside.x-2.5)<1e-6);
});
test('Cat ways: the barred grate has no lock; her lever frees it for good',()=>{
 const s=at(1,9,5,1);s.bag.cellar_key=1;s.bag.lockpick=5;
 const tried=interactDungeon(s,'force');assert.equal(tried.sound,'fail');assert.equal(tried.state.floors[1].tiles[5][10].kind,'door_locked');assert.equal(tried.state.bag.lockpick,5);
 assert.ok(reach(s,12,5),'between the bars she walks');
 const {state,did}=catTouches(s,12,5);assert.equal(did,'lever');
 const gate=state.floors[1].tiles[5][10];assert.equal(gate.kind,'door_open');assert.ok(!gate.barred);
 assert.ok(moveParty(state,'forward').moved);assert.equal(catTouches(state,12,5).did,null,'once');
});
test('Cat ways: a find goes into her pocket, into the bag when it is full, or waits',()=>{
 const s=at(2,1,5,2),coins=s.grose,got=catTouches(s,2,7);
 assert.equal(got.did,'thing');assert.equal(got.state.catBond!.pocket.lockpick,2);assert.equal(got.state.grose,coins+12);assert.equal(catTouches(got.state,2,7).did,null);
 const full=at(2,1,5,2,1);full.catBond!.level=1;full.catBond!.pocket={bandage:50};const picks=full.bag.lockpick??0;
 const bag=catTouches(full,2,7);assert.equal(bag.state.bag.lockpick,picks+2);
});
test('Cat ways: the strokes low on the wall are read once and count as something new',()=>{
 const s=at(1,2,7,2),read=catTouches(s,2,10);assert.equal(read.did,'note');
 assert.equal(LORE[read.state.activeInscription!.title].id,'tally');
 const told=witnessCat(read.state,s);assert.ok(told.catBond!.lore.includes('tally')&&told.catBond!.trip.lore);
});
test('Cat ways: the scout tells what lies where only she can go',()=>{
 const text=endCatPower(at(2,1,5,2,4),'scout').logs[0].text;assert.match(text,/Tam, kam nemůžeš, našla: paklíč, groše/);
 assert.match(endCatPower(at(1,2,7,2,4),'scout').logs[0].text,/páku|čárky/);
});
test('Cat ways: an older save gets them, a rebuilt floor does not',()=>{
 const s=at(1,2,7,2);s.seed=77;s.floors[2]=createInitialGameState(77,true).floors[2];const f=s.floors[1],rock=(id:1|2,list:[number,number][])=>{for(const [x,y] of list)s.floors[id].tiles[y][x]={kind:'wall'};};
 rock(1,[[2,8],[2,9],[2,10],[10,5],[11,5],[11,6],[12,5]]);rock(2,[[1,6],[1,7],[2,7]]);
 f.width=12;f.tiles=f.tiles.map(r=>r.slice(0,12));f.explored=f.explored.map(r=>r.slice(0,12));
 f.tiles[7][3].chalkMark=true;f.tiles[7][4]={kind:'secret_open'};
 const own=structuredClone(s);own.floors[1].tiles[6][6]={kind:'floor'};own.floors[2].tiles[6][6]={kind:'floor'};
 assert.ok(installCatWays(s));assert.ok(reach(s,2,10)&&reach(s,12,5));assert.ok(s.floors[1].tiles[7][3].chalkMark);assert.ok(s.floors[2].tiles[6][1].catHole);
 assert.equal(installCatWays(s),false);
 installCatWays(own);assert.ok(!own.floors[1].tiles[8][2].catHole);
});
test('Editor: holes, bars and levers survive a round trip and mistakes are named',()=>{
 const pack=structuredClone(staticFloorsData) as unknown as StaticFloorsPack,bp=pack.floors.find(f=>f.id===1)!;
 const issues=(b:typeof bp)=>validateStaticFloor(b,pack.enemies,pack.containers,pack.floors,[]).issues.map(i=>i.message).join('\n');
 assert.equal(issues(bp),'');
 const floor=buildFloorFromBlueprint(bp),again=buildFloorFromBlueprint(serializeFloorToBlueprint(floor,bp.wallKind));
 assert.ok(again.tiles[8][2].catHole&&again.tiles[5][10].barred);assert.equal(again.tiles[5][12].catLever,'10,5');
 floor.tiles[0][5]=brushTile(CAT_HOLE.brush);floor.tiles[5][12]={kind:'floor',catLever:'1,1'};
 const said=issues(serializeFloorToBlueprint(floor,bp.wallKind));assert.match(said,/nikam nevede/);assert.match(said,/závora tam není/);assert.match(said,/nemá páku/);
 assert.ok(!sameAsBrush({kind:'wall'},CAT_HOLE.brush)&&!sameAsBrush({kind:'wall',catHole:true},'wall'));
});
