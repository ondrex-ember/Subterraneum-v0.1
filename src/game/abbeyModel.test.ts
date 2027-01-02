// GOLDEN guard of the model of the abbey (docs/MODEL-KLASTERA.md): every place of the grounds has a shape and a name
// in it, a change in the data is a change in the miniature, it lies on the table of the Cella and only the armchair
// looks into it, and the eye over it never loses the board.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';

const box=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const local=box(),fake:any={localStorage:local,sessionStorage:box(),location:{search:''}};
fake.parent=fake;(globalThis as any).window=fake;

const {MODEL_BOARD,abbeyKey,buildAbbeyModel,modelSpot,planSpot}=await import('./abbeyModel');
const {abbeyTable,atAbbeyTable,sitsAtTable}=await import('./abbeyTable');
const {ABBEY_FOV,PITCH,clampEye,eyePosition,fitDistance,flyPerch,homeEye,labelRank,pickDistance,placeLabels,siteAt,siteOnModel,slid,standingOf,turned,unnamed,zoomed}=await import('./abbeyView');
const {PLAN,PRECINCT,PRECINCT_H,PRECINCT_W,SITES}=await import('./precinctData');
const {PONDS}=await import('./ponds');
const {seatsInReach}=await import('./seats');
const {showCella,readModelOn,writeModelOn}=await import('./cellaAdmin');
const {PUBLIC_CELLA,hiddenBy}=await import('./cellaFeatures');
const {atDesk}=await import('./admin');
const {createInitialGameState}=await import('./engine');
type GameState=import('./types').GameState;
type Direction=import('./types').Direction;

const game=():GameState=>atDesk(createInitialGameState(1465,true));
const state=(g=game())=>({map:g.floors[PRECINCT],ponds:g.ponds,snow:false});
const at=(g:GameState,x:number,y:number,dir:Direction):GameState=>({...g,floor:-1,x,y,dir,mode:'playing'});
const place=(id:string)=>SITES.find(s=>s.id===id)!;

test('every place of the grounds has a shape and its words in the model, and the whole lies on a board a metre wide',()=>{
 const m=buildAbbeyModel(state());
 assert.deepEqual(m.marks.map(q=>q.id),SITES.map(s=>s.id));
 for(const q of m.marks){
  assert.ok(q.triangles>0,q.id+' has no shape');
  assert.ok(q.name&&q.latin&&q.body,q.id+' has no words');
  assert.ok(Math.abs(q.x)<MODEL_BOARD.w/2&&Math.abs(q.z)<MODEL_BOARD.d/2,q.id+' is off the board');
 }
 const size=new THREE.Box3().setFromObject(m.group).getSize(new THREE.Vector3());
 assert.ok(size.x<=MODEL_BOARD.w+.001&&size.z<=MODEL_BOARD.d+.001&&size.x>1,`${size.x} x ${size.z}`);
 assert.ok(size.y>.05&&size.y<.25,'height '+size.y);
 m.dispose();
});

test('the miniature is built from the data: a change of a place, the gate, the snow or a pond shows in it',()=>{
 const base=state(),plain=buildAbbeyModel(base),count=(m:typeof plain,id:string)=>m.marks.find(q=>q.id===id)!.triangles;
 // a house that has been built in the data stands built in the model
 const built=buildAbbeyModel(base,{sites:SITES.map(s=>s.id==='konvrsi'?{...s,style:'built' as const}:s)});
 assert.notEqual(count(built,'konvrsi'),count(plain,'konvrsi'));
 assert.equal(built.marks.find(q=>q.id==='konvrsi')!.style,'built');
 const fresh=buildAbbeyModel(base,{sites:[...SITES,{...place('studna'),id:'novaStudna',x:0,y:18}]});
 assert.ok(count(fresh,'novaStudna')>0);
 // whatever the editor paints into the map, and the state of the world, asks for a new build
 assert.notEqual(abbeyKey(base),abbeyKey({...base,snow:true}));
 assert.notEqual(abbeyKey(base),abbeyKey({...base,map:{...base.map,revision:'edited'}}));
 assert.notEqual(abbeyKey(base),abbeyKey({...base,ponds:{level:PONDS.map(()=>0)} as unknown as typeof base.ponds}));
 for(const m of [plain,built,fresh])m.dispose();
 // and no second list of places is written beside SITES
 const code=readFileSync(new URL('./abbeyModel.ts',import.meta.url),'utf8');
 assert.match(code,/sites=options\.sites\?\?SITES/);
});

test('the model lies on the big table the editor has set in the Cella, unless it is put away or hidden',()=>{
 const g=game(),map=g.floors[-1],t=abbeyTable(map)!;
 assert.ok(t&&Math.abs(t.x-95.3)<.01&&Math.abs(t.z-13)<.01&&t.y>.7&&t.y<.9,JSON.stringify(t));
 assert.ok(MODEL_BOARD.w>1&&MODEL_BOARD.d<=t.hz*2+.05,'the board lies on the table');
 assert.equal(abbeyTable(showCella(g,['model']).floors[-1]),null);
 assert.equal(abbeyTable(showCella(g,['bigTable']).floors[-1]),null);
 // the public game as it is agreed has it
 assert.ok(abbeyTable(showCella(g,hiddenBy(PUBLIC_CELLA)).floors[-1]));
});

test('from the armchair at the table one looks into it, from the edge of the bed one only stands up',()=>{
 const g=game(),north=at(g,31,4,0),seats=seatsInReach(north,[]);
 assert.equal(seats.length,1,'the armchair');
 assert.ok(sitsAtTable(north,seats[0]));
 // the edge of the bed, and a seat that looks elsewhere, even from by the table
 const bed=seatsInReach(at(g,31,5,3),[]);
 assert.ok(bed.length&&bed.every(s=>!sitsAtTable(at(g,31,5,3),s)),'the edge of the bed does not look at the table');
 assert.ok(!sitsAtTable(north,bed[0])&&!sitsAtTable(north,{...seats[0],yaw:0})&&!sitsAtTable(north,undefined));
 assert.ok(atAbbeyTable(north)&&atAbbeyTable(at(g,32,4,3)));
 assert.equal(atAbbeyTable(at(g,34,2,3)),null);
 assert.equal(atAbbeyTable({...north,mode:'paused'}),null);
});

test('the eye keeps the whole board in the window it starts in, on a desk screen and on a phone',()=>{
 for(const aspect of [16/10,390/844,1,2.4]){
  const e=homeEye(aspect),camera=new THREE.PerspectiveCamera(ABBEY_FOV,aspect,.01,40),p=eyePosition(e);
  camera.position.set(p.x,p.y,p.z);camera.lookAt(e.x,MODEL_BOARD.ground,e.z);camera.updateMatrixWorld();
  let reach=0;
  for(const x of [-1,1])for(const z of [-1,1]){
   const v=new THREE.Vector3(x*MODEL_BOARD.w/2,MODEL_BOARD.ground,z*MODEL_BOARD.d/2).project(camera);
   assert.ok(Math.abs(v.x)<=1&&Math.abs(v.y)<=1,`corner out at ${aspect}: ${v.x} ${v.y}`);
   reach=Math.max(reach,Math.abs(v.x),Math.abs(v.y));
  }
  assert.ok(reach>.7,'the board fills the window');
  // the north is up
  const up=new THREE.Vector3(0,MODEL_BOARD.ground,-.4).project(camera),down=new THREE.Vector3(0,MODEL_BOARD.ground,.4).project(camera);
  assert.ok(up.y>down.y);
 }
 const wild=clampEye({yaw:9,pitch:-3,dist:99,x:7,z:-7},1.6);
 assert.ok(wild.pitch===PITCH.min&&wild.dist<fitDistance(1.6,PITCH.min,wild.yaw)*1.5&&Math.abs(wild.x)<.52&&Math.abs(wild.z)<.52);
 assert.ok(homeEye(.46).pitch>PITCH.home&&pickDistance(.46)>pickDistance(1.6),'an upright screen looks more from above and stands further off');
 const e=homeEye(1.6);
 assert.ok(turned(e,50,0).yaw<e.yaw&&zoomed(e,.5).dist<e.dist);
 // a drag to the right carries the ground right, a drag down carries it down
 assert.ok(slid(e,100,0,800).x<e.x&&slid(e,0,100,800).z<e.z);
});

test('a touch names the place under it, names do not cover one another and the secret one stays unnamed in public',()=>{
 for(const s of SITES){
  const hit=siteAt(s.x+.5,s.y+.5)!;
  assert.ok(hit,'nothing at '+s.id);
 }
 assert.equal(siteAt(3,25)!.id,'ambit');
 assert.equal(siteAt(-29.5,18.5)!.id,'studna');
 const spot=modelSpot(8,29);assert.equal(siteOnModel(spot.x,spot.z)!.id,'ambit');
 const back=planSpot(spot.x,spot.z);assert.ok(Math.abs(back.x-8)<1e-9&&Math.abs(back.y-29)<1e-9);
 assert.equal(siteAt(PLAN.x0,PLAN.y1),undefined);
 const fit=placeLabels([{id:'a',x:100,y:100,w:80,h:18},{id:'b',x:120,y:105,w:80,h:18},{id:'c',x:300,y:100,w:80,h:18},{id:'d',x:10,y:100,w:80,h:18}],400,300);
 assert.deepEqual([...fit],['a','c']);
 assert.deepEqual([...placeLabels([{id:'a',x:100,y:100,w:80,h:18}],400,300,[{id:'',x:90,y:110,w:100,h:40}])],[],'the buttons keep their room');
 assert.ok(labelRank('kostel')<labelRank('foculus')&&labelRank('sad')<labelRank('lis'));
 assert.ok(unnamed('athanor',false)&&!unnamed('athanor',true)&&!unnamed('kostel',false));
 const map=state().map;
 assert.equal(standingOf(place('konvrsi'),map),'Vyměřeno, zatím jen základy');
 assert.equal(standingOf(place('kostel'),map),'Stojí');
 assert.equal(standingOf(place('brana'),map),'Zavřená závorou');
 assert.equal(standingOf(place('zelna'),map),null);
});

test("the author's fly is put down over the grounds, on the wing, looking down at the chosen place",()=>{
 for(const s of SITES){
  const p=flyPerch(s.id)!;
  assert.ok(p.x>1.5&&p.z>1.5&&p.x<PRECINCT_W*3-1.5&&p.z<PRECINCT_H*3-1.5,s.id+' outside the map');
  assert.ok(p.y>=5&&p.y<62,s.id+' height '+p.y);
  assert.ok(p.pitch<0&&p.pitch>=-.9,s.id);
  // it looks towards the middle of the place
  const cz=(s.y+s.h/2-PLAN.y0)*3;
  assert.ok((cz-p.z)*Math.sin(p.yaw)>0||Math.abs(cz-p.z)<3,s.id+' looks away');
 }
 assert.equal(flyPerch('nikde'),null);
 // never from inside the church
 const church=place('kostel'),ambit=flyPerch('ambit')!;
 assert.ok(ambit.z<(church.y-PLAN.y0)*3,'the cloister is seen from the north');
});

test("the author may take the model off his own table; it stays on until he says so",()=>{
 assert.equal(readModelOn(),true);
 writeModelOn(false);assert.equal(readModelOn(),false);
 assert.ok([...local.m.keys()].some(k=>k.startsWith('subterraneum_cella_model_v1')));
 writeModelOn(true);assert.equal(readModelOn(),true);
});

test('the window of the model keeps the keys and changes nothing of the game',()=>{
 const view=readFileSync(new URL('../components/AbbeyModelView.tsx',import.meta.url),'utf8');
 assert.match(view,/addEventListener\('keydown',onKey,true\)/);
 assert.match(view,/stopImmediatePropagation\(\)/);
 assert.doesNotMatch(view,/setGame|commit\(|localStorage/);
 const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
 assert.match(app,/modalOpen=\{Boolean\([^}]*abbeyOpen/);
 assert.match(app,/useEffect\(\(\)=>\{closeAbbey\(\);\},\[game\.floor/,'the window does not outlive the room');
 assert.match(app,/sitsAtTable\(stateRef\.current,takenSeatRef\.current\?\?undefined\)\)openAbbey\(\)/);
});
