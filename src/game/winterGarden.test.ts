import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {createMonasteryVisit,getContextualInteractLabel,interactDungeon,moveParty,performHomeAction,receiveLinkedGarden,turnParty} from './engine';
import {HERBS,HERB_IDS,HERB_YIELD,TROUGH_COUNT,TROUGH_FIRST_X,TROUGH_Y,createLinkedGarden,createWinterGarden,growSeconds,readLinkedGarden,troughStage,validWinterGarden} from './winterGarden';
import {createMonasteryFloor,currentMonasteryRoom,installWinterGarden} from './monasteryData';
import {catPlacement,reconcileFriendlyCat} from './friendlyCat';
import {loadExpeditionState,serializeExpedition,STORAGE_KEY} from './saveState';
import type {GameState} from './types';

const at=(i:number):GameState=>{const s=createMonasteryVisit();s.x=TROUGH_FIRST_X+i;s.y=TROUGH_Y;s.dir=2;return interactDungeon(reconcileFriendlyCat(s)).state;};

test('Corridor is reached on foot from the kitchen, all troughs work and it leads on to the refectory',()=>{
 let s=createMonasteryVisit();s.x=8;s.y=5;s.dir=2;
 for(let i=0;i<3;i++){const r=moveParty(s,'forward');assert.equal(r.moved,true);s=r.state;}
 assert.deepEqual([s.x,s.y],[8,TROUGH_Y]);assert.equal(currentMonasteryRoom(s),'hibernaculum');
 assert.equal(moveParty(s,'forward').moved,false);
 for(let i=0;i<TROUGH_COUNT;i++)assert.equal(at(i).activeInscription?.facility,'trough');
 s=createMonasteryVisit();s.x=11;s.y=7;s.dir=1;
 for(let i=0;i<2;i++){const r=moveParty(s,'forward');assert.equal(r.moved,true);s=r.state;}
 assert.deepEqual([s.x,s.y],[13,7]);assert.equal(currentMonasteryRoom(s),'refectorium');
});
test('Harvest, sow, water and grow one trough; nothing leaks into the bag, XP or groats',()=>{
 let s=at(0);const bag=structuredClone(s.bag),xp=s.party.player.xp,grose=s.grose;
 assert.equal(getContextualInteractLabel(s),'Heřmánek · ke sklizni');
 assert.equal(performHomeAction(s,{kind:'water'}),s);assert.equal(performHomeAction(s,{kind:'sow',herb:'mint'}),s);
 s=performHomeAction(s,{kind:'harvest'});
 assert.equal(s.monastery.garden!.herbs.chamomile,HERB_YIELD);assert.equal(s.monastery.garden!.seeds.chamomile,2);
 assert.equal(performHomeAction(s,{kind:'harvest'}),s);
 assert.equal(performHomeAction(s,{kind:'sow',herb:'fennel'}),s); // no such seed at home
 s=performHomeAction(s,{kind:'sow',herb:'mint'});assert.equal(s.monastery.garden!.seeds.mint,0);
 const waits=performHomeAction(s,{kind:'wait',seconds:3600});assert.equal(troughStage(waits.monastery.garden!.troughs[0],waits.monastery.time),'dry');
 s=performHomeAction(s,{kind:'water'});assert.equal(troughStage(s.monastery.garden!.troughs[0],s.monastery.time),'sprout');
 s=performHomeAction(s,{kind:'wait',seconds:3600});assert.equal(troughStage(s.monastery.garden!.troughs[0],s.monastery.time),'growing');
 s=performHomeAction(s,{kind:'wait',seconds:3600});assert.equal(troughStage(s.monastery.garden!.troughs[0],s.monastery.time),'ripe');
 assert.deepEqual(s.bag,bag);assert.equal(s.party.player.xp,xp);assert.equal(s.grose,grose);
 s=turnParty(s,1);assert.equal(performHomeAction(s,{kind:'harvest'}),s);
});
test('Refectory: a round through kitchen, hall and corridor; tables and pulpit stand in the way and tell about themselves',()=>{
 let s=createMonasteryVisit();const walk=(dir:0|1|2|3,steps:number)=>{for(let i=0;i<steps;i++){s={...s,dir};const r=moveParty(s,'forward');assert.equal(r.moved,true,`${s.x},${s.y} ${dir}`);s=r.state;}};
 s.x=11;s.y=3;walk(1,3);assert.deepEqual([s.x,s.y],[14,3]);walk(2,4);walk(3,3);assert.deepEqual([s.x,s.y],[11,7]);assert.equal(currentMonasteryRoom(s),'hibernaculum');
 for(const [x,y,dir,id] of [[14,2,0,'abbotTable'],[14,5,3,'refectoryTable'],[15,6,1,'refectoryTable'],[15,3,1,'pulpit']] as const){
  const t={...createMonasteryVisit(),x,y,dir} as GameState;assert.equal(moveParty(t,'forward').moved,false,id);
  const read=interactDungeon(t).state;assert.equal(read.activeInscription?.facility,id);assert.equal(performHomeAction(read,{kind:'wait',seconds:60}),read);
 }
});
test('An expedition from before the refectory gets it, keeps chalk marks and forgets the closed door',()=>{
 const s=createMonasteryVisit(),f=s.floors[-1];f.width=13;f.tiles=f.tiles.map(r=>r.slice(0,13));f.explored=f.explored.map(r=>r.slice(0,13));f.tiles[3][12]={kind:'wall'};f.tiles[7][12]={kind:'wall'};
 f.tiles[4][3].chalkMark=true;s.activeInscription={title:'Dveře do refektáře',body:'',facility:'refectoryDoor'} as never;
 installWinterGarden(s);const now=s.floors[-1];assert.equal(now.width,50);assert.equal(now.tiles[7][12].kind,'floor');assert.equal(now.tiles[4][3].chalkMark,true);assert.equal(s.activeInscription,null);
 delete now.tiles[4][3].chalkMark;assert.deepEqual(now,createMonasteryFloor());
});
test('Every herb has both drawings',()=>{
 const files=new Set(readdirSync(new URL('../assets/subterraneum/monastery/garden/',import.meta.url)));
 for(const id of HERB_IDS)for(const stage of ['growing','ripe'])assert.ok(files.has(id+'-'+stage+'.png'),id+'-'+stage);
 assert.ok(files.has('sprout.png'));assert.ok(HERB_IDS.every(id=>growSeconds(id)>0&&HERBS[id].label));
});
test('An expedition saved before the Winter Garden gets the corridor and keeps everything else',()=>{
 const store=new Map<string,string>(),g=globalThis as unknown as {window?:unknown},had=g.window;
 g.window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v),removeItem:(k:string)=>void store.delete(k)}};
 try{
  const s=createMonasteryVisit();s.monastery.time=5000;s.monastery.stock.ash=7;
  const old=JSON.parse(serializeExpedition(s));delete old.monastery.garden;
  const m=old.floors['-1'];m.height=8;m.tiles=m.tiles.slice(0,8);m.explored=m.explored.slice(0,8);
  for(const row of [6,7])m.tiles[row]=m.tiles[row].map((t:{kind:string})=>t.kind==='monastery_down'?t:{kind:'wall'});
  store.set(STORAGE_KEY,JSON.stringify(old));
  const loaded=loadExpeditionState()!;assert.ok(loaded);
  assert.deepEqual(loaded.floors[-1],createMonasteryFloor());assert.ok(validWinterGarden(loaded.monastery.garden));
  assert.equal(troughStage(loaded.monastery.garden!.troughs[0],loaded.monastery.time),'ripe');
  assert.equal(loaded.monastery.stock.ash,7);assert.deepEqual(loaded.party,s.party);assert.deepEqual([loaded.x,loaded.y],[s.x,s.y]);
  loaded.monastery.garden!.herbs.sage=4;const again=structuredClone(loaded);installWinterGarden(again);assert.deepEqual(again,loaded);
  store.set(STORAGE_KEY,serializeExpedition(loaded));assert.equal(loadExpeditionState()!.monastery.garden!.herbs.sage,4);
  const broken=JSON.parse(serializeExpedition(loaded));broken.monastery.garden.troughs[0].herb='tomato';
  store.set(STORAGE_KEY,JSON.stringify(broken));assert.equal(loadExpeditionState(),null);
 }finally{if(had===undefined)delete g.window;else g.window=had;}
 assert.ok(validWinterGarden(createWinterGarden()));
});
test('Felis takes the window sill, not the inside of a trough',()=>{
 const s=at(2),c=s.friendlyCat!;assert.deepEqual([c.x,c.y],[s.x,s.y]);
 const p=catPlacement(s,c);assert.ok(p.lift!>.9);assert.deepEqual([Math.floor(p.x),Math.floor(p.y)],[c.x,c.y]);
 assert.equal(catPlacement({...s,dir:0},c).lift,undefined);
});
test('One bandage per expedition from a harvested herb and a rag',()=>{
 let s=createMonasteryVisit();s.x=7;s.y=7;s.dir=3;s=interactDungeon(s).state;assert.equal(s.activeInscription?.facility,'herbShelf');
 const had=s.bag.bandage??0;assert.equal(performHomeAction(s,{kind:'prepare',from:'yarrow'}),s); // nothing harvested yet
 s.monastery.garden!.herbs.yarrow=2;
 assert.equal(performHomeAction(s,{kind:'prepare',from:'mast_universalni'}),s);
 s=performHomeAction(s,{kind:'prepare',from:'yarrow'});
 assert.equal(s.bag.bandage,had+1);assert.equal(s.monastery.garden!.herbs.yarrow,1);assert.equal(s.monastery.garden!.prep!.rags,1);
 assert.equal(performHomeAction(s,{kind:'prepare',from:'yarrow'}),s);
});
test('Troughs of Scriptorium are only shown here; what it sends is checked and the bandage comes once',()=>{
 const now=Math.floor(Date.now()/1000),sent={built:true,troughs:[{herb:'sage',since:now-500,grow:400},{herb:'mint',since:null,grow:100},{herb:'yarrow',since:now-10,grow:1000},{herb:'__proto__',since:1},'x'],seeds:{mint:3,tomato:9,sage:-1},prep:{done:false,rags:4,from:{plantain:2,gold:5}}};
 const g=readLinkedGarden(sent)!;assert.ok(validWinterGarden(g));
 assert.deepEqual(g.troughs.map(t=>troughStage(t,now)),['ripe','dry','sprout','empty','empty']);
 assert.deepEqual(g.seeds,{mint:3});assert.deepEqual(g.prep,{done:false,rags:4,from:{plantain:2}});
 for(const bad of [null,5,{},{troughs:'no'}])assert.equal(readLinkedGarden(bad),null);
 let s=at(0);s.monastery.garden=createLinkedGarden();
 assert.equal(performHomeAction(s,{kind:'harvest'}),s);
 s=receiveLinkedGarden(s,g);assert.equal(getContextualInteractLabel(s),'Šalvěj · ke sklizni');
 assert.equal(performHomeAction(s,{kind:'harvest'}),s);assert.equal(receiveLinkedGarden(s,structuredClone(g)),s);
 const had=s.bag.bandage??0,done={...g,prep:{...g.prep!,done:true}};
 s=receiveLinkedGarden(s,done,'Obvaz je připravený.');assert.equal(s.bag.bandage,had+1);
 s=receiveLinkedGarden(s,done,'Podruhé ne.');assert.equal(s.bag.bandage,had+1);
 assert.equal((JSON.parse(serializeExpedition(s)) as GameState).monastery.garden!.linked,true);
});
