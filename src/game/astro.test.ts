import test from 'node:test';
import assert from 'node:assert/strict';
import {olomoucInstant,olomoucMoon,siderealTime,toHorizon} from './astro';
import {buildAtmosphere} from './titleAtmosphere';
import {computeSky} from './sky';
import {starsUp} from './skyPaint';
import {STARS} from './starCatalogue';
import {placeInWindow} from './portalViews';

const apart=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180);
const sky=(day:string,hour:number,weather:'clear'|'storm'='clear')=>
 computeSky(buildAtmosphere({presetId:'live',source:'preview',hour,weather,temperatureC:0}),new Date(day+'T11:00:00Z'));

test('the Moon stands where the astronomy library astronomy-engine puts her',()=>{
 // [moment UTC, azimuth, elevation, lit part, waxing], Olomouc, from astronomy-engine
 const known:[string,number,number,number,boolean][]=[
  ['2026-12-28T17:00:00Z',32.01,-30.46,.720,false],
  ['2026-12-28T23:00:00Z',106.59,18.14,.694,false],
  ['2027-01-15T17:00:00Z',191.80,52.81,.485,true],
  ['2027-01-22T22:00:00Z',142.28,54.41,.997,false],
  ['2027-03-10T06:00:00Z',81.82,2.84,.037,true],
 ];
 for(const [at,az,el,lit,waxing] of known){
  const m=olomoucMoon(new Date(at));
  assert.ok(apart(m.azimuth,az)<.6&&Math.abs(m.elevation-el)<.5,`${at}: ${m.azimuth.toFixed(1)}/${m.elevation.toFixed(1)}`);
  assert.ok(Math.abs(m.lit-lit)<.01,`${at}: lit ${m.lit}`);assert.equal(m.waxing,waxing,at);
 }
});

test('the lit edge of the Moon faces the sun',()=>{
 // a young moon in the evening, the sun gone down to the right of her
 const young=olomoucMoon(new Date('2027-01-11T16:30:00Z'));
 assert.ok(young.elevation>0&&young.waxing&&young.lit<.3);assert.ok(Math.sin(young.limb)>.5&&Math.cos(young.limb)<0,`limb ${young.limb}`);
 // an old moon before dawn, the sun coming up to the left of her
 const old=olomoucMoon(new Date('2027-01-04T05:30:00Z'));
 assert.ok(old.elevation>0&&!old.waxing&&old.lit<.3);assert.ok(Math.sin(old.limb)<-.5&&Math.cos(old.limb)<0,`limb ${old.limb}`);
});

test('the stars turn round the Pole Star, once in a sidereal day',()=>{
 const start=new Date('2026-12-28T18:00:00Z'),later=(h:number)=>new Date(start.getTime()+h*3600000);
 const polaris=(at:Date)=>toHorizon(37.95,89.26,siderealTime(at)),dubhe=(at:Date)=>toHorizon(165.93,61.75,siderealTime(at));
 for(let h=0;h<24;h+=3){const p=polaris(later(h));assert.ok(Math.abs(p.elevation-49.59)<.8&&apart(p.azimuth,0)<1.3,`Polaris at ${h} h`);}
 assert.ok(apart(dubhe(start).azimuth,dubhe(later(6)).azimuth)>15,'the Plough goes round');
 const again=dubhe(later(23.93447));assert.ok(Math.abs(again.elevation-dubhe(start).elevation)<.01);
 // Sirius stands due south of Olomouc at 23.7 degrees or so
 let best=0;for(let m=0;m<1440;m+=2){const s=toHorizon(101.29,-16.72,siderealTime(later(m/60)));if(apart(s.azimuth,180)<1)best=s.elevation;}
 assert.ok(Math.abs(best-23.7)<.3,String(best));
 assert.equal(STARS.length%4,0);assert.ok(STARS.length>3000);
});

test('the hour of the game is the hour on the clock in Olomouc',()=>{
 assert.equal(olomoucInstant(new Date('2027-01-15T11:00:00Z'),18).toISOString(),'2027-01-15T17:00:00.000Z');
 assert.equal(olomoucInstant(new Date('2027-07-15T11:00:00Z'),0).toISOString(),'2027-07-14T22:00:00.000Z');
});

test('the sky of the game: no moonlight before moonrise, stars only in a dark clear sky',()=>{
 const evening=sky('2026-12-28',18),night=sky('2026-12-28',24-.01);
 assert.ok(evening.moonAt.elevation<0&&evening.moon===0,'two days past full she is not up in the evening');
 assert.ok(night.moonAt.elevation>10&&night.moon>.5);
 assert.ok(evening.stars>.9&&starsUp(evening).length>300);
 assert.equal(sky('2026-12-28',12).stars,0);assert.equal(sky('2026-12-28',18,'storm').stars,0);
 assert.notEqual(sky('2026-12-28',18).key,sky('2026-12-28',18.1).key,'a few minutes on the sky is painted anew');
 assert.equal(sky('2027-07-15',12).key,sky('2027-07-15',12.02).key);
});

test('a window shows what lies in its direction',()=>{
 const south={azimuth:180,elevation:20},mid=placeInWindow(south,180,80,0)!;
 assert.ok(Math.abs(mid.u-.5)<.001&&mid.v>0&&mid.v<1);
 assert.equal(placeInWindow(south,0,80,0),null);
 assert.ok(placeInWindow({azimuth:200,elevation:20},180,80,0)!.u>.5,'west of south is to the right of a south window');
 assert.ok(placeInWindow({azimuth:180,elevation:30},180,80,0)!.v<mid.v,'higher in the sky is higher in the window');
 assert.equal(placeInWindow({azimuth:180,elevation:-3},180,80,0),null);
});
