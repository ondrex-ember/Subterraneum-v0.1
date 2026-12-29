import test from 'node:test';
import assert from 'node:assert/strict';
import {cloneState,createInitialGameState,createMonasteryVisit,getContextualInteractLabel,interactDungeon,isPassable,moveParty,toggleChalkMark} from './engine';
import {buildFloorFromBlueprint,appendSilva,extendSilvaArboretum,upgradeSilvaTrails} from './mapBlueprints';
import {SILVA_ORIGINAL_ROWS,silvaAsset,validSilva} from './silvaData';
import {HOME_DOORS,LADDER,MAIN_GATE,PLAN,POSTERN,PRECINCT,PRECINCT_H,PRECINCT_W,SITES,createPrecinct,enclosed,fromScrub,gateOpen,installPrecinct,onMap,siteById,woodland} from './precinctData';
import {createRealtimeCombatRuntime,stepRealtimeCombat} from './realtimeCombat';
import {getSaveIssue,loadExpeditionState,saveExpeditionState,serializeExpedition,STORAGE_KEY} from './saveState';
import type {GameState} from './types';

const storage=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const at=(x:number,y:number,dir:0|1|2|3):GameState=>({...createMonasteryVisit(),floor:PRECINCT,...onMap(x,y),dir});
const flood=(x:number,y:number,shut:(x:number,y:number)=>boolean=()=>false)=>{
 const f=createPrecinct(),s=onMap(x,y),seen=new Set<string>(),touched=new Set<string>(),q=[[s.x,s.y]];
 while(q.length){const [a,b]=q.pop()!,t=f.tiles[b]?.[a],k=(a+PLAN.x0)+','+(b+PLAN.y0);if(!t||seen.has(k)||shut(a+PLAN.x0,b+PLAN.y0))continue;if(!isPassable(t)){if(t.site)touched.add(t.site);continue;}seen.add(k);q.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);}
 return {seen,touched};
};

test('One map: from the ladder every free square can be walked to and every place walked up to',()=>{
 const f=createPrecinct();assert.deepEqual([f.width,f.height,f.tiles.length,f.tiles[0].length],[PRECINCT_W,PRECINCT_H,PRECINCT_H,PRECINCT_W]);
 const {seen,touched}=flood(LADDER.x,LADDER.y);
 f.tiles.forEach((row,j)=>row.forEach((t,i)=>{const k=(i+PLAN.x0)+','+(j+PLAN.y0);if(isPassable(t))assert.ok(seen.has(k),k+' is cut off');if(t.silva){assert.ok(validSilva(t.silva));if(t.silva.asset)assert.ok(silvaAsset(t.silva.asset),t.silva.asset);}}));
 for(const s of SITES)assert.ok(touched.has(s.id),s.id);
 // The wall is closed: with the small gate shut nobody gets from the scrub into the yards
 const outside=flood(LADDER.x,LADDER.y,(x,y)=>x===POSTERN.x&&y===POSTERN.y).seen;
 for(const k of outside){const [x,y]=k.split(',').map(Number);assert.ok(!enclosed(x,y),k);}
});
test('Doors lead there and back; the ladder comes out in the scrub and the way in leads through the small gate',()=>{
 for(const [i,x,y,dir] of [[0,3,5,2],[1,7,8,3],[2,6,3,0],[3,46,5,3]] as const){
  let s:GameState={...createMonasteryVisit(),x,y,dir};const d=HOME_DOORS[i];assert.equal(getContextualInteractLabel(s),d.leave);
  s=interactDungeon(s).state;assert.equal(s.floor,d.floor);
  const o=d.floor===PRECINCT?onMap(d.out.x,d.out.y):d.out;assert.deepEqual([s.x,s.y,s.dir],[o.x,o.y,d.out.dir]);s={...s,dir:((d.out.dir+2)%4) as 0|1|2|3};
  assert.equal(getContextualInteractLabel(s),d.come);s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[-1,d.enter.x,d.enter.y]);
 }
 let s=createInitialGameState(1465,true);s.enemies=[];s.x=1;s.y=1;s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[PRECINCT,...Object.values(onMap(LADDER.x,LADDER.y))]);
 s=interactDungeon(s).state;assert.deepEqual([s.floor,s.x,s.y],[1,1,1]);
 s=at(POSTERN.x,POSTERN.y-1,2);s=moveParty(moveParty(s,'forward').state,'forward').state;assert.deepEqual([s.floor,s.y],[PRECINCT,onMap(0,POSTERN.y+1).y]);
});
test('The wolf lives in the scrub, sees through the small gate and never comes in',()=>{
 const s=createInitialGameState(1465,true),wolf=s.enemies.find(e=>e.id==='wolf_morava')!;assert.deepEqual([wolf.floor,wolf.x,wolf.y],[PRECINCT,...Object.values(onMap(-1,-8))]);
 const gate=onMap(POSTERN.x,POSTERN.y);Object.assign(wolf,{x:gate.x,y:gate.y-1});s.floor=PRECINCT;s.x=gate.x;s.y=gate.y+1;
 const rt=createRealtimeCombatRuntime(s),free=(x:number,y:number)=>isPassable(s.floors[PRECINCT].tiles[y]?.[x]??null),none=()=>{};
 const calls=new Proxy({},{get:()=>none}) as any;
 for(let i=0;i<240;i++){stepRealtimeCombat(rt,s,gate.x+.5,gate.y+2.4,-Math.PI/2,.05,free,calls);assert.ok(rt.enemies.get('wolf_morava')!.wz<gate.y,'the wolf stands in the gate');}
});
test('The main gate: barred from outside, opened from inside, and it stays open in the save',()=>storage(()=>{
 const out=at(MAIN_GATE.x-1,29,1);assert.equal(getContextualInteractLabel(out),'Brána je zevnitř na závoru');assert.equal(gateOpen(interactDungeon(out).state.floors[PRECINCT]),false);
 let s=at(MAIN_GATE.x+1,30,3);s.expeditionId='brana';assert.equal(getContextualInteractLabel(s),'Odsunout závoru a otevřít bránu');s=interactDungeon(s).state;assert.equal(gateOpen(s.floors[PRECINCT]),true);assert.equal(gateOpen(createPrecinct()),false);
 assert.ok(saveExpeditionState(s));const back=loadExpeditionState()!;assert.equal(gateOpen(back.floors[PRECINCT]),true);
 const through=moveParty(moveParty(back,'forward').state,'forward');assert.equal(through.moved,true);
}));
test('A building site says what it will be and cannot be walked into',()=>{
 const s=at(16,27,1);assert.equal(getContextualInteractLabel(s),'Prohlédnout: Kapitulní síň');assert.equal(moveParty(s,'forward').moved,false);assert.equal(interactDungeon(s).state.activeInscription?.latin,'CAPITULUM');
});
test('Copies of the state share the grounds; the save holds only what the party has changed there',()=>storage(m=>{
 const s=at(-7,2,2);s.expeditionId='x';const other=cloneState(s);assert.equal(other.floors[PRECINCT].tiles,s.floors[PRECINCT].tiles);assert.notEqual(other.floors[1].tiles,s.floors[1].tiles);
 let marked=toggleChalkMark(s);const {x,y}=s;assert.equal(marked.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.notEqual(s.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.notEqual(createPrecinct().tiles[y][x].chalkMark,true);
 const cross=onMap(-1,-9);marked={...marked,...cross};marked=interactDungeon(marked).state;assert.equal(marked.floors[PRECINCT].tiles[cross.y][cross.x].loot?.collected,true);assert.equal(createPrecinct().tiles[cross.y][cross.x].loot?.collected,false);
 assert.ok(saveExpeditionState(marked));assert.ok(!m.get(STORAGE_KEY)!.includes('CAPITULUM'));
 const back=loadExpeditionState()!;assert.deepEqual([back.floor,back.x,back.y],[PRECINCT,cross.x,cross.y]);assert.equal(back.floors[PRECINCT].tiles[y][x].chalkMark,true);assert.equal(back.floors[PRECINCT].tiles[cross.y][cross.x].loot?.collected,true);
}));
test('Older saves: scrub, forest and arboretum were pasted in square for square, the first small grounds keep their plan',()=>storage(m=>{
 const wooded=()=>{const f=buildFloorFromBlueprint({id:0,name:'Křoviny',subtitle:'',era:'',isOutdoors:true,wallKind:'bush_wall',rows:SILVA_ORIGINAL_ROWS,entryFromBelow:{x:4,y:6,dir:0}});appendSilva(f);upgradeSilvaTrails(f);extendSilvaArboretum(f);return f;};
 const save=(change:(s:any)=>void)=>{const s=JSON.parse(serializeExpedition(createInitialGameState(1465,true)));delete s.precinct;s.expeditionId='stara';s.floors['0']=wooded();s.enemies.find((e:any)=>e.id==='wolf_morava').floor=0;Object.assign(s.enemies.find((e:any)=>e.id==='wolf_morava'),{x:4,y:12});s.floor=0;change(s);m.set(STORAGE_KEY,JSON.stringify(s));return loadExpeditionState()!;};
 for(const [x,y,wood] of [[5,10,'forest'],[4,17,'arboretum'],[2,5,null]] as const){
  const s=save(s=>{s.x=x;s.y=y;s.floors['0'].tiles[6][5].chalkMark=true;s.floors['0'].tiles[1][4].loot={id:'x',label:'x',items:[],collected:true};}),p=fromScrub(x,y);
  assert.deepEqual([s.floor,s.x,s.y],[PRECINCT,p.x,p.y]);assert.equal(woodland(s.x+PLAN.x0,s.y+PLAN.y0),wood);
  const c=fromScrub(5,6),l=fromScrub(4,1);assert.equal(s.floors[PRECINCT].tiles[c.y][c.x].chalkMark,true);assert.equal(s.floors[PRECINCT].tiles[l.y][l.x].loot?.collected,true);
  const wolf=s.enemies.find(e=>e.id==='wolf_morava')!;assert.deepEqual([wolf.floor,wolf.x,wolf.y],[PRECINCT,...Object.values(onMap(-1,-8))]);
  assert.ok(saveExpeditionState(s),getSaveIssue()??'');assert.ok(loadExpeditionState());const again=structuredClone({...s,floors:{...s.floors}});installPrecinct(again);assert.deepEqual([again.x,again.y,again.enemies],[s.x,s.y,s.enemies]);
 }
 // The first grounds were 49 × 43 squares; there the garden began at 18,12
 const s=save(s=>{s.floor=-2;s.x=20+3;s.y=5+7;s.precinct={chalk:['23,12','20,10']};delete s.floors['-2'];});
 assert.deepEqual([s.floor,s.x,s.y],[PRECINCT,...Object.values(onMap(3,7))]);const c=onMap(3,7);assert.equal(s.floors[PRECINCT].tiles[c.y][c.x].chalkMark,true);
 const inside=save(s=>{s.floor=-2;s.x=20+6;s.y=5+20;s.precinct={chalk:[]};});assert.ok(isPassable(inside.floors[PRECINCT].tiles[inside.y][inside.x]));
}));
test('Every place names itself; the pens of the farmyard lie inside its fence',()=>{
 for(const s of SITES)assert.ok(s.name&&s.latin&&s.body.length>10,s.id);
 const yard=siteById('dvur')!;for(const id of ['bovile','stabulum','asinarium','ovile','caprile','suile','gallinarium','cuniculi','columbarium','horreum']){const p=siteById(id)!;assert.ok(p.x>yard.x&&p.y>yard.y&&p.x+p.w<yard.x+yard.w&&p.y+p.h<yard.y+yard.h,id);}
});

test('The path from the scrub leads down to the trail under the ponds, for new and for saved games',()=>{
 let s=at(-4,-6,3);
 for(const dir of [3,3,2,2,3] as const){const step=moveParty({...s,dir},'forward');assert.equal(step.moved,true,step.bumpReason);s=step.state;}
 assert.deepEqual({x:s.x,y:s.y},onMap(-7,-4));
 // a save carries its own floor 0 with the thorns still whole
 const scrub=createInitialGameState(1465,true).floors[0];assert.equal(scrub.tiles[4][0].kind,'bush_wall');
 const o=onMap(-5,-6);assert.equal(createPrecinct(scrub).tiles[o.y][o.x].kind,'floor');
});
