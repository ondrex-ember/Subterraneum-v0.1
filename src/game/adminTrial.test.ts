// GOLDEN guard of the Admin Cella's trials (docs/ZKOUSENI.md): nothing tried changes nothing, a tried hour, weather
// and season reach the sky of the picture, the kit does only what it says and only for the author, and the meter
// counts what it is given.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const box=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const local=box(),fake:any={localStorage:local,sessionStorage:box(),location:{search:''}};
fake.parent=fake;(globalThis as any).window=fake;

const {NO_TRIAL,DAY_MOMENTS,SEASONS,WEATHERS,KIT_ITEMS,adminKit,momentHour,readTrial,skyTried,trialDay,trialHour,trialText,triedAtmosphere,writeTrial}=await import('./adminTrial');
const {buildAtmosphere,olomoucSolarElevation,olomoucClock}=await import('./titleAtmosphere');
const {computeSky,seasonOf,skyDay}=await import('./sky');
const {FrameMeter,METER_EVERY,meterText}=await import('./frameMeter');
const {createInitialGameState}=await import('./engine');
const {atDesk}=await import('./admin');
const {BAG_PLACES,bagCount,bagPlacesUsed}=await import('./inventory');
const {ITEM_IDS}=await import('./itemCatalog');
const {stoveLit,STOVE_LOGS}=await import('./stove');
type GameState=import('./types').GameState;
type KitAct=import('./adminTrial').KitAct;
type Trial=import('./adminTrial').Trial;

const NOW=new Date(Date.UTC(2027,0,2,13,0));
const live=buildAtmosphere({presetId:'live',source:'live',hour:14,weather:'cloudy',temperatureC:3,windKmh:11,
 solarElevation:olomoucSolarElevation(NOW,14)});
const tried=(t:Partial<Trial>)=>triedAtmosphere(live,{...NO_TRIAL,...t},NOW);

test('with nothing tried the sky is the very one outside, and the day is today',()=>{
 assert.equal(tried({}),live);
 assert.equal(tried({meter:true}),live,'the meter is not a change of the sky');
 assert.equal(skyTried(NO_TRIAL),false);
 assert.equal(trialText(NO_TRIAL),'');
 assert.equal(skyDay(live,NOW),NOW);
 assert.equal(trialDay(null,NOW),NOW);
});

test('dawn, noon, dusk and night are so by the sun in every season',()=>{
 const dawns:number[]=[];
 for(const s of SEASONS){
  const day=trialDay(s.id,NOW);
  assert.equal(seasonOf(olomoucClock(day).month),s.id);
  assert.equal(olomoucClock(day).year,olomoucClock(NOW).year);
  const h=Object.fromEntries(DAY_MOMENTS.map(m=>[m.id,momentHour(m.id,day)])) as Record<string,number>;
  dawns.push(h.dawn);
  for(const id of ['dawn','dusk']){
   const up=olomoucSolarElevation(day,h[id]);
   assert.ok(up>=3&&up<5,`${s.id} ${id} ${h[id]} sun ${up}`);
  }
  assert.ok(h.dawn<12&&h.dusk>13,`${s.id} ${h.dawn} ${h.dusk}`);
  assert.ok(olomoucSolarElevation(day,h.day)>15,s.id+' noon');
  assert.ok(olomoucSolarElevation(day,h.night)<-10,s.id+' night');
 }
 assert.ok(dawns[1]<dawns[3]-1,'a summer dawn comes well before a winter one');
});

test('a tried hour, weather and season reach the sky the picture is painted from',()=>{
 const sky=(t:Partial<Trial>)=>{const a=tried(t);return {a,sky:computeSky(a,skyDay(a,NOW))};};
 const noon=sky({time:'day'}),night=sky({time:'night'});
 assert.ok(night.sky.brightness<noon.sky.brightness/3,'night is dark');
 assert.equal(night.a.dayPhase,'night');
 assert.ok(night.a.candlesLit);
 assert.equal(night.a.temperatureC,live.temperatureC,'the hour alone keeps the measured warmth');
 for(const w of WEATHERS)assert.equal(tried({weather:w}).weather,w);
 assert.ok(sky({weather:'rain'}).sky.rain>0);
 assert.ok(sky({weather:'storm'}).a.stormIntensity>0);
 assert.ok(sky({weather:'snow'}).sky.snowfall>0);
 for(const s of SEASONS){
  const a=tried({season:s.id});
  assert.equal(seasonOf(olomoucClock(skyDay(a,NOW)).month),s.id);
  assert.equal(a.weather,live.weather,'the weather stays as outside');
  assert.equal(a.hour,live.hour,'the clock goes on');
 }
 // the leaves of the trees follow the season
 assert.ok(sky({season:'summer'}).sky.foliage.leaf>sky({season:'winter'}).sky.foliage.leaf);
 assert.ok(sky({season:'autumn'}).sky.foliage.gold>sky({season:'summer'}).sky.foliage.gold);
 // a winter freezes, snow does so even in summer, a summer is warm
 assert.ok(tried({season:'winter'}).temperatureC!<0);
 assert.ok(tried({season:'summer',weather:'snow'}).temperatureC!<0);
 assert.ok(tried({season:'winter',weather:'rain',time:'night'}).temperatureC!>0,'rain does not fall in a hard frost');
 assert.ok(tried({season:'summer',weather:'clear',time:'day'}).temperatureC!>18);
 // a moment of the day keeps its meaning when the season changes
 assert.notEqual(trialHour({...NO_TRIAL,time:'dawn',season:'summer'},NOW),trialHour({...NO_TRIAL,time:'dawn',season:'winter'},NOW));
 assert.equal(trialHour({...NO_TRIAL,time:21.25},NOW),21.25);
 assert.equal(trialText({...NO_TRIAL,time:'night',weather:'rain',season:'winter'}),'Noc · Déšť · Zima');
 assert.equal(trialText({...NO_TRIAL,time:6.5}),'6:30');
});

test('what is tried is kept in the browser, junk is not believed and nothing tried leaves no trace',()=>{
 const t:Trial={time:'dusk',weather:'fog',season:'autumn',meter:true};
 writeTrial(t);
 assert.deepEqual(readTrial(),t);
 const [key]=[...local.m.keys()];
 assert.match(key,/^subterraneum_zkouseni_v1/);
 local.setItem(key,JSON.stringify({time:31,weather:'hail',season:'monsoon',meter:'yes'}));
 assert.deepEqual(readTrial(),NO_TRIAL);
 local.setItem(key,'{{');
 assert.deepEqual(readTrial(),NO_TRIAL);
 writeTrial(NO_TRIAL);
 assert.equal(local.m.size,0);
 assert.match(readFileSync('src/game/adminTrial.ts','utf8'),/'subterraneum_zkouseni_v1'\+SLOT/);
});

const game=():GameState=>atDesk(createInitialGameState(1465,true));
const kit=(g:GameState,act:KitAct)=>adminKit(g,act,true);

test('things, Calm, health and fires are set for the author alone, and the game given is left as it was',()=>{
 const g=game(),before=JSON.stringify(g);
 assert.equal(adminKit(g,{kind:'calm',value:10},false).state,g,'not in a game that is not the admin one');
 assert.equal(kit({...g,mode:'title'},{kind:'calm',value:10}).state.calm,g.calm);
 assert.equal(KIT_ITEMS.length,ITEM_IDS.length);

 const more=kit(g,{kind:'item',item:'axe',amount:1}).state;
 assert.equal(bagCount(more,'axe'),bagCount(g,'axe')+1);
 assert.equal(bagCount(kit(more,{kind:'item',item:'axe',amount:-1}).state,'axe'),bagCount(g,'axe'));
 const none=kit(g,{kind:'item',item:'axe',amount:-1});
 assert.equal(none.state,g,'nothing to take away');
 assert.match(none.note,/není/);

 // a full bag takes no more and says so
 let full=g;
 for(const id of ITEM_IDS){const r=kit(full,{kind:'item',item:id,amount:1});full=r.state;}
 assert.equal(bagPlacesUsed(full),BAG_PLACES);
 assert.ok(ITEM_IDS.some(id=>kit(full,{kind:'item',item:id,amount:1}).note==='Batoh je plný.'));

 const armed=kit(g,{kind:'stoveKit'}).state;
 for(const id of ['axe','flint_steel','tinder','firewood'] as const)assert.ok(bagCount(armed,id)>0,id);
 assert.equal(kit(armed,{kind:'stoveKit'}).state,armed,'a second press adds nothing');
 assert.deepEqual(kit(full,{kind:'startBag'}).state.bag,createInitialGameState(g.seed,true).bag);

 assert.equal(kit(g,{kind:'calm',value:0}).state.calm,0);
 assert.equal(kit(g,{kind:'calm',value:500}).state.calm,100);
 const hurt=kit(g,{kind:'health',share:.25}).state;
 assert.ok(hurt.party.player.hp>0&&hurt.party.player.hp<hurt.party.player.maxHp/2);
 assert.equal(kit(hurt,{kind:'health',share:1}).state.party.player.hp,g.party.player.maxHp);

 const lit=kit(g,{kind:'stove',to:'lit'}).state;
 assert.ok(stoveLit(lit.monastery.stove));
 const laid=kit(g,{kind:'stove',to:'laid'}).state.monastery.stove!;
 assert.ok(!laid.lit&&laid.heat>0&&laid.basket>0&&STOVE_LOGS>0);
 const cold=kit(lit,{kind:'stove',to:'cold'}).state.monastery.stove!;
 assert.ok(!cold.lit&&cold.heat===0&&cold.basket===0);
 assert.equal(kit(g,{kind:'hearth',lit:false}).state.monastery.fuel,0);
 assert.ok(kit(g,{kind:'hearth',lit:true}).state.monastery.fuel>0);
 assert.equal(JSON.stringify(g),before);
});

test('the meter answers twice a second, forgets a pause and tells it in short lines',()=>{
 const m=new FrameMeter();
 let report=null,frames=0;
 while(!report){report=m.add(20,4);frames++;}
 assert.equal(frames,METER_EVERY/20);
 assert.deepEqual(report,{fps:50,ms:20,worst:20,draw:4});
 m.add(20,4);
 assert.equal(m.add(9000,4),null,'a page put aside is not a slow picture');
 let next=null;while(!next)next=m.add(25,5);
 assert.equal(next.worst,25);
 const text=meterText(report,{calls:812,triangles:34567,geometries:240,textures:31,width:470,height:264,software:false});
 assert.equal(text,'50 snímků/s · 20,0 ms (nejhorší 20,0 ms)\npříprava 4,0 ms · 812 kreslení · 34,6 tis. trojúh.\n470×264 · 240 tvarů · 31 textur');
});

test('only the admin game gets the trials; the title keeps the sky outside',()=>{
 const app=readFileSync('src/App.tsx','utf8');
 assert.ok(app.includes('ADMIN?triedAtmosphere(liveAtmosphere,trial):liveAtmosphere'));
 assert.ok(app.includes('ADMIN?readTrial():NO_TRIAL'));
 assert.ok(app.includes('liveAtmosphere={liveAtmosphere}'));
 assert.ok(app.includes('meterRef={ADMIN?meterRef:undefined}'));
 assert.ok(app.includes("{ADMIN&&game.mode==='playing'&&<AdminTrialTag"));
 assert.ok(app.includes("{ADMIN&&trialOpen&&game.mode==='playing'&&("));
});
