import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInitialGameState,interactDungeon,performHomeAction,revealAround} from './engine';
import {CABINET_STOCK} from './cabinets';
import {buildExpeditionResult} from './expeditionResult';
import {bagCount,lentCount,ownCount} from './inventory';
import {ITEM_IDS,itemDef} from './itemCatalog';
import {MONASTERY_FLOOR,type FacilityId} from './monasteryData';
import {dropItem,equipItem,gearBlocker,unequipItem} from './partyActions';
import {getSaveIssue,loadExpeditionState,saveExpeditionState} from './saveState';
import {moveStock} from './stores';
import {WEAPON_CANVAS,weaponFromVox} from './voxFile';
import {WEAPON_MODEL_IDS} from './weaponModels';
import type {GameState} from './types';

function home(){
 const s=createInitialGameState(1465,true);s.mode='playing';s.floor=MONASTERY_FLOOR;s.x=0;s.y=0;s.dir=0;revealAround(s,MONASTERY_FLOOR,0,0);return s;
}
/** Stands before a cabinet and opens it. */
function at(facility:FacilityId,base=home()):GameState{
 const f=base.floors[MONASTERY_FLOOR];
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
  const w=f.tiles[y][x].wallFacility;
  if(w?.facility===facility)return interactDungeon({...base,floor:MONASTERY_FLOOR,x,y,dir:w.face}).state;
 }
 assert.fail('no '+facility);
}
const take=(s:GameState,item:Parameters<typeof bagCount>[1])=>performHomeAction(s,{kind:'take',item});

test('cabinets: every weapon of the game is in the armory, work things beside it',()=>{
 for(const id of ITEM_IDS)if(itemDef(id).category==='weapon')assert.ok(CABINET_STOCK.armory.includes(id),id);
 assert.ok(CABINET_STOCK.armory.includes('sling'));
 assert.ok(CABINET_STOCK.toolCabinet.includes('iron_pickaxe')&&CABINET_STOCK.toolCabinet.includes('torch_resin'));
});

test('cabinets: a piece can be taken again and again, and given back',()=>{
 const s=at('armory'),had=bagCount(s,'halberd');
 let out=take(take(s,'halberd'),'halberd');
 assert.equal(bagCount(out,'halberd'),had+2);assert.equal(lentCount(out,'halberd'),2);assert.equal(ownCount(out,'halberd'),had);
 out=performHomeAction(out,{kind:'giveBack',item:'halberd'});
 assert.equal(bagCount(out,'halberd'),had+1);assert.equal(lentCount(out,'halberd'),1);
 out=performHomeAction(out,{kind:'giveBack',item:'halberd'});
 assert.equal(out.borrowed?.halberd,undefined);
 // what was never lent cannot be hung there, and a cabinet hands out only its own
 assert.equal(performHomeAction(out,{kind:'giveBack',item:'halberd'}),out);
 assert.equal(take(out,'bread'),out);
 assert.equal(take(out,'torch_resin'),out);
 assert.ok(bagCount(take(at('toolCabinet'),'torch_resin'),'torch_resin')>0);
});

test('cabinets: what was lent does not go to Scriptorium, carried or worn',()=>{
 const gameOver=(s:GameState):GameState=>({...s,mode:'gameover',outcome:'returned',expeditionId:'e1'});
 const clean=buildExpeditionResult(gameOver(at('armory')))!;
 let s=take(take(at('armory'),'silvered_sword'),'iron_flail');
 s=equipItem(s,'havel','silvered_sword');
 assert.equal(s.party.havel.gear.weapon,'silvered_sword');
 const result=buildExpeditionResult(gameOver(s))!;
 assert.deepEqual(result.items,clean.items);
 // the party's own flail went from the hand to the bag; the lent one beside it is not counted
 assert.deepEqual(result.carried.bag,{...clean.carried.bag,iron_flail:1});
 assert.ok(!result.carried.gear.some(g=>Object.values(g).includes('silvered_sword')||Object.values(g).includes('iron_flail')));
});

test('cabinets: a lent piece cannot be stored away, and dropped it goes back',()=>{
 const s=take(at('armory'),'silvered_sword');s.monastery.chest={places:6,items:{}};
 assert.equal(moveStock(s,'chest','silvered_sword',1,'store'),s);
 const dropped=dropItem(s,'silvered_sword');
 assert.equal(bagCount(dropped,'silvered_sword'),0);assert.equal(lentCount(dropped,'silvered_sword'),0);
 assert.equal(dropped.containers.length,s.containers.length);
});

test('two hands: the halberd takes the shield off, and a shield takes the halberd down',()=>{
 let s=take(at('armory'),'halberd');
 assert.equal(s.party.havel.gear.offhand,'wooden_shield');
 const shields=bagCount(s,'wooden_shield');
 s=equipItem(s,'havel','halberd');
 assert.equal(s.party.havel.gear.weapon,'halberd');assert.equal(s.party.havel.gear.offhand,null);
 assert.equal(bagCount(s,'wooden_shield'),shields+1);
 s=equipItem(s,'havel','wooden_shield');
 assert.equal(s.party.havel.gear.weapon,null);assert.equal(s.party.havel.gear.offhand,'wooden_shield');
 assert.equal(bagCount(s,'halberd'),1);assert.equal(lentCount(s,'halberd'),1);
});

/** Saves and loads as the browser does, the repairs of older saves included. */
function reload(state:GameState):GameState{
 const m=new Map<string,string>(),g=globalThis as unknown as {window?:unknown},old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)}};
 try{
  assert.ok(saveExpeditionState(state),getSaveIssue()??'');
  const loaded=loadExpeditionState();assert.ok(loaded,getSaveIssue()??'');return loaded;
 }finally{if(old===undefined)delete g.window;else g.window=old;}
}

test('cabinets: a save keeps what was lent, and an older save gets the cabinets',()=>{
 assert.equal(reload(take(at('armory'),'axe')).borrowed?.axe,1);
 const old=home();
 for(const row of old.floors[MONASTERY_FLOOR].tiles)for(const t of row)if(t.wallFacility?.facility==='armory'||t.wallFacility?.facility==='toolCabinet')delete t.wallFacility;
 const loaded=reload(old);
 assert.equal(loaded.borrowed,undefined);
 assert.equal(at('armory',loaded).activeInscription?.facility,'armory');
 assert.equal(at('toolCabinet',loaded).activeInscription?.facility,'toolCabinet');
});

test('weapon files from the designer keep to the agreed canvas',()=>{
 assert.deepEqual(WEAPON_CANVAS.size,[65,33,200]);
 const ids=['axe','halberd'];
 assert.deepEqual([...WEAPON_MODEL_IDS].sort(),ids);
 for(const id of ids){
  const b=readFileSync(new URL('../assets/subterraneum/weapons/'+id+'.vox',import.meta.url));
  const v=weaponFromVox(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer);
  assert.ok(v.size>500&&v.size<20000,id+' '+v.size);
  // the hand holds it at the origin: the haft must be there
  assert.ok(v.has(0,0,0)||v.has(1,0,0)||v.has(-1,0,0)||v.has(0,0,1)||v.has(0,0,-1),id+' grip');
 }
});

test('a change of gear that does not fit in the bag says why and changes nothing',()=>{
 const s=home();
 s.bag={animal_fat:1,raw_meat:1,cave_bone:1,cave_stone:1,animal_hide:1,torch_resin:1,bandage:3,smoke_pellet:2,bread:3,lockpick:2,iron_flail:1,halberd:1};
 assert.equal(gearBlocker(s,'havel','weapon','halberd'),'V batohu není místo, uvolni 1');
 assert.equal(gearBlocker(s,'havel','offhand',null),'V batohu není místo, uvolni 1');
 for(const same of [equipItem(s,'havel','halberd'),unequipItem(s,'havel','offhand')]){
  assert.deepEqual(same.bag,s.bag);
  assert.deepEqual(same.party.havel.gear,s.party.havel.gear);
 }
 delete s.bag.bread;
 assert.equal(gearBlocker(s,'havel','weapon','halberd'),null);
 assert.equal(equipItem(s,'havel','halberd').party.havel.gear.weapon,'halberd');
});
