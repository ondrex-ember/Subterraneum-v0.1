// Guard of docs/HLAVICKA.md: the numbers and words on that card. A test here may change only together
// with the card, after the author has decided the rule.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInitialGameState} from './engine';
import {installWinterGarden,MONASTERY_FLOOR} from './monasteryData';
import {HEARTH_OWN,HEARTH_SHARE,placeStatus,roomTemperature,STOVE_WARMTH} from './placeStatus';
import {PRECINCT} from './precinctData';
import {coldStove,LOG_SECONDS} from './stove';
import {buildAtmosphere,fallbackOlomoucAtmosphere,sunEverydayLabel,olomoucSun,type TitleAtmosphere} from './titleAtmosphere';

const january=new Date('2027-01-01T11:00:00Z');
const weather=(temperatureC:number,hour=12,source:TitleAtmosphere['source']='live')=>
  buildAtmosphere({presetId:'live',source,hour,weather:'snow',temperatureC});
const inHouse=(x:number,y:number)=>{
  const state=createInitialGameState();
  Object.assign(state,{floor:MONASTERY_FLOOR,x,y});
  state.monastery.stove=coldStove();
  return state;
};
const cella=()=>inHouse(31,4),foculus=()=>inHouse(3,3);

test('the Cella at five below: nothing 3, hearth 6, stove 15, both 18 degrees',()=>{
  assert.deepEqual([STOVE_WARMTH,HEARTH_SHARE,HEARTH_OWN],[12,3,15]);
  const at=(stove:boolean,hearth:boolean)=>roomTemperature('cella',-5,{stove,hearth});
  assert.deepEqual([at(false,false),at(false,true),at(true,false),at(true,true)],[3,6,15,18]);
  assert.equal(roomTemperature('foculus',-5,{stove:true,hearth:true}),18);
  assert.equal(roomTemperature('coquina',-5,{stove:false,hearth:false}),3);
  assert.equal(roomTemperature('refectorium',-5,{stove:true,hearth:true}),3);
});

test('names of the day go by the sun: dark January mornings and afternoons say so',()=>{
  const at=(hour:number)=>sunEverydayLabel(hour,olomoucSun(january,hour).elevation);
  assert.deepEqual([2,6,7.5,9,11,13,15,15.5,16.2,16.75,23].map(at),
    ['Noc','Před úsvitem','Úsvit','Ráno','Dopoledne','Poledne','Odpoledne','Podvečer','Soumrak','Večer','Noc']);
  const june=new Date('2027-06-21T11:00:00Z'),summer=(hour:number)=>sunEverydayLabel(hour,olomoucSun(june,hour).elevation);
  assert.deepEqual([4.5,6,16,19].map(summer),['Úsvit','Ráno','Odpoledne','Podvečer']);
});

test('in the Cella: time, sky, both temperatures and what the fires are doing',()=>{
  const state=cella();
  assert.deepEqual(placeStatus(state,false,weather(-2),january,'both'),
    {sky:'Poledne · Sexta · Sníh · venku −2 °C',note:'Uvnitř 8 °C'});
  state.monastery.stove={lit:true,heat:3*LOG_SECONDS,basket:0};
  assert.equal(placeStatus(state,false,weather(-2),january,'both')!.note,'Uvnitř 20 °C · kamna hoří');
  state.monastery.stove.heat=LOG_SECONDS-10;
  state.monastery.fuel=0;
  assert.equal(placeStatus(state,false,weather(-2),january,'both')!.note,'Uvnitř 17 °C · kamna dohořívají · krb vyhasl');
});

test('elsewhere in the house only a dying stove is news',()=>{
  const state=foculus();
  state.monastery.stove={lit:true,heat:3*LOG_SECONDS,basket:0};
  assert.doesNotMatch(placeStatus(state,false,weather(0),january,'both')!.note!,/kamna/);
  state.monastery.stove.heat=LOG_SECONDS-10;
  assert.match(placeStatus(state,false,weather(0),january,'both')!.note!,/kamna v Celle dohořívají/);
});

test('a guessed temperature is not told, nor the rooms worked out from it',()=>{
  const status=placeStatus(cella(),false,{...fallbackOlomoucAtmosphere(january),weatherLabel:'Mlha'},january,'everyday')!;
  assert.equal(status.sky,'Poledne · Mlha');
  assert.equal(status.note,undefined);
});

test('outdoors the temperature and the ice; under the ground nothing at all',()=>{
  const state=createInitialGameState();
  Object.assign(state,{floor:PRECINCT,frost:true});
  assert.deepEqual(placeStatus(state,true,weather(-4,9),january,'canonical'),{sky:'Tercie · Sníh · −4 °C',note:'Rybníky zamrzlé'});
  state.frost=false;
  assert.equal(placeStatus(state,true,weather(4,9),january,'canonical')!.note,undefined);
  Object.assign(state,{floor:3});
  assert.equal(placeStatus(state,false,weather(4),january,'both'),null);
});

test('a save with an evening written into the year is mended',()=>{
  const state=createInitialGameState();
  state.floors[MONASTERY_FLOOR].era='L. P. 1465 · Večer';
  installWinterGarden(state);
  assert.equal(state.floors[MONASTERY_FLOOR].era,'L. P. 1465');
});

// The rule is worth nothing if the screen does not ask for it: a later package once replaced App.tsx
// with an older one and the header disappeared with no test failing.
test('the header on screen is filled from this rule',()=>{
  const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
  assert.match(app,/=placeStatus\(game,/);
  assert.match(app,/status\?\.sky/);
  assert.match(app,/status\?\.note/);
});
