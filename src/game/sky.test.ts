import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildAtmosphere,olomoucSun,type WeatherKind} from './titleAtmosphere';
import {computeSky,foliageOn,lightning,seasonOf,skyDate,windowFactor} from './sky';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,createMonasteryState} from './monasteryData';
import {applySkyToView,createExteriorView,createHouseViews,houseFootprint,type ExteriorViewArt} from './portalViews';
import {CELL_SIZE} from './gothicVaultGeo';

/** A day and a local hour in Olomouc. */
const sky=(day:string,hour:number,weather:WeatherKind='clear')=>
 computeSky(buildAtmosphere({presetId:'live',source:'preview',hour,weather,temperatureC:5}),new Date(day+'T11:00:00Z'));
const lum=(hex:number)=>{const c=new THREE.Color(hex);return c.r*.3+c.g*.6+c.b*.1;};

test('the sun over Olomouc rises in the east, stands in the south and sets in the west',()=>{
 const at=(hour:number)=>olomoucSun(new Date('2027-03-21T11:00:00Z'),hour);
 assert.ok(Math.abs(at(6.2).azimuth-90)<8&&at(12).elevation>35&&Math.abs(at(12).azimuth-180)<8&&Math.abs(at(18).azimuth-270)<10);
});

test('day is bright, night is dark, dawn and dusk are dim',()=>{
 const noon=sky('2027-07-15',13),night=sky('2027-07-15',0),dusk=sky('2026-12-28',16.1);
 assert.ok(noon.daylight>.99&&noon.indoor>.9);
 assert.equal(night.daylight,0);assert.equal(night.indoor,0);
 assert.ok(dusk.daylight>.05&&dusk.daylight<.45,`dusk ${dusk.daylight}`);
 // the same clock hour is day in summer and night in winter
 assert.ok(sky('2027-07-15',17).indoor>.8);assert.ok(sky('2027-01-15',17).indoor<.1);
 assert.ok(lum(night.zenith)<lum(noon.zenith)*.1);
 assert.ok(night.brightness<noon.brightness*.2,'the night is not lit artificially');
});

test('clouds take away the sun, and the moon helps only a little',()=>{
 assert.ok(sky('2027-07-15',13,'storm').indoor<sky('2027-07-15',13).indoor*.7);
 for(let d=1;d<=28;d++)assert.ok(sky(`2027-01-${String(d).padStart(2,'0')}`,0).brightness<.25);
});

test('the sun comes through the windows on its own side',()=>{
 const noon=sky('2027-07-15',13),morning=sky('2027-07-15',7),evening=sky('2027-07-15',18.5);
 assert.ok(windowFactor(noon,'S')>windowFactor(noon,'N')*1.2);
 assert.ok(windowFactor(morning,'E')>windowFactor(morning,'W')*1.2);
 assert.ok(windowFactor(evening,'W')>windowFactor(evening,'E')*1.2);
 const grey=sky('2027-07-15',13,'storm');
 assert.equal(windowFactor(grey,'S'),windowFactor(grey,'N'));
 assert.ok(windowFactor(sky('2027-07-15',0),'S')<.2);
});

test('the trees follow the year',()=>{
 assert.deepEqual(foliageOn(15),{leaf:0,fresh:0,gold:0});
 assert.equal(foliageOn(362).gold,0,'what stands green in winter is not tinted by autumn');
 assert.ok(foliageOn(105).leaf>0&&foliageOn(105).fresh>.9);
 assert.equal(foliageOn(200).leaf,1);assert.equal(foliageOn(200).fresh,0);
 assert.ok(foliageOn(285).gold>.8&&foliageOn(285).leaf===1);
 assert.ok(foliageOn(320).leaf<.35);
 assert.deepEqual([0,2,5,8,11].map(seasonOf),['winter','spring','summer','autumn','winter']);
});

test('the preview can name a day, and lightning belongs to storms only',()=>{
 const now=new Date('2026-12-28T20:00:00Z');
 assert.equal(skyDate(now,'?date=2027-07-15').toISOString(),'2027-07-15T11:00:00.000Z');
 assert.equal(skyDate(now,'?date=soon'),now);
 const times=Array.from({length:600},(_,i)=>i*.1),storm=sky('2027-07-15',13,'storm');
 assert.ok(times.some(t=>lightning(storm,t)>.5));assert.ok(times.every(t=>lightning(sky('2027-07-15',13,'rain'),t)===0));
});

test('every window of the house says which way it looks, and darkens with the night',()=>{
 const home=buildMonasteryLevel(new THREE.Group(),createMonasteryFloor(),null,()=>null),state=createMonasteryState();
 const windows=home.lights.filter(l=>l.kind==='moon');
 assert.ok(windows.length>=10&&windows.every(l=>l.facing),'a window light without facing would ignore the sky');
 const through=(day:string,hour:number)=>{
  let sum=0;
  for(const [x,y] of [[10,8],[45,5],[52,16],[93,9]]){home.update(state,0,y,x,sky(day,hour));sum+=windows.reduce((a,l)=>a+l.baseIntensity,0);}
  return sum;
 };
 const noon=through('2027-07-15',13),night=through('2027-07-15',0);
 assert.ok(noon>50);assert.ok(night<noon*.2,`${night} of ${noon}`);
 home.dispose();
});

test('every view out of the window follows the sky and the season',()=>{
 const flat=()=>new THREE.MeshStandardMaterial();
 for(const kind of ['garden','grove','court','beds','lane'] as const){
  const art:ExteriorViewArt={ground:flat(),path:flat(),stone:flat(),coping:flat(),foliage:null,sky:null,snow:false};
  const view=createExteriorView(art,kind);
  const light=()=>{let sum=0;view.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshBasicMaterial&&!o.material.transparent&&o.parent===view)sum+=lum(o.material.color.getHex());});return sum;};
  applySkyToView(view,sky('2027-07-15',13),1);const noon=light();
  applySkyToView(view,sky('2027-07-15',0),2);const night=light();
  assert.ok(noon>0&&night<noon*.3,`${kind}: ${night} of ${noon}`);
  applySkyToView(view,sky('2027-07-15',13,'rain'),3);
  assert.ok(view.getObjectByName('air')!.children.some(o=>o instanceof THREE.LineSegments),`${kind} rains`);
  applySkyToView(view,sky('2027-01-15',11,'snow'),4);
  assert.ok(view.getObjectByName('air')!.children.some(o=>o instanceof THREE.Points),`${kind} snows`);
 }
});

test('it never rains, snows or mists under the roof of the house',()=>{
 const map=createMonasteryFloor(),indoors=houseFootprint(map,CELL_SIZE),tile=new THREE.MeshStandardMaterial();
 // the rooms the author saw it rain in: the Foculus by its door, the Winter Garden and the refectory
 assert.ok(indoors(2.5*CELL_SIZE,5.5*CELL_SIZE)&&indoors(8.5*CELL_SIZE,8.5*CELL_SIZE)&&indoors(14.5*CELL_SIZE,4.5*CELL_SIZE));
 // and right behind the glass of the Winter Garden it is outdoors again
 assert.ok(!indoors(8.5*CELL_SIZE,9*CELL_SIZE+.8));
 const art:ExteriorViewArt={ground:tile,path:tile,stone:tile,coping:tile,foliage:null,sky:null,indoors};
 const views=createHouseViews(art).all,at=new THREE.Vector3();
 for(const s of [sky('2027-06-01',12,'storm'),sky('2027-01-10',12,'snow'),sky('2027-10-15',9,'fog')])for(const time of [0,3.7,11.1]){
  let drops=0;
  for(const view of views){
   applySkyToView(view,s,time);view.updateMatrixWorld(true);
   view.getObjectByName('air')!.traverse(o=>{
    const g=(o as THREE.Mesh).geometry;if(!g||!o.visible)return;
    const p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){
     at.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);drops++;
     assert.ok(!indoors(at.x,at.z),`${view.name} ${o.name||o.type} at ${at.x.toFixed(1)},${at.z.toFixed(1)}`);
    }
   });
  }
  assert.ok(drops>500,'and outside it still falls');
 }
});
