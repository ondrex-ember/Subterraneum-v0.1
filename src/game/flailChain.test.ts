import test from 'node:test';
import assert from 'node:assert/strict';
import {FlailChain,type V3} from './flailChain';

const chain=()=>new FlailChain(4,.034,.1,.08,.026);
const run=(c:FlailChain,seconds:number,tip:(t:number)=>V3,seen?:(t:number)=>void,grip:(t:V3)=>V3=t=>[t[0]+.5,t[1]-.25,t[2]])=>{for(let t=0;t<seconds;t+=1/60){const p=tip(t);c.step(p,grip(p),1/60);seen?.(t);}};
const side=(c:FlailChain)=>Math.hypot(c.ball[0]-c.points[0][0],c.ball[2]-c.points[0][2]);

test('Flail: at rest the ball hangs straight down on a taut chain',()=>{
 const c=chain();run(c,.6,t=>[Math.sin(t*9)*.1,1,Math.cos(t*7)*.08]);run(c,6,()=>[0,1,0]);
 assert.ok(side(c)<.01,`${side(c)}`);assert.ok(Math.abs(c.points[0][1]-c.ball[1]-c.length)<.004);
});
test('Flail: a steady walk leaves it hanging, a sudden start and stop swing it the right way',()=>{
 const c=chain();run(c,1,()=>[0,1,0]);
 let back=0;run(c,3,t=>[4*t,1,0],t=>{if(t<.3)back=Math.min(back,c.ball[0]-c.points[0][0]);});
 assert.ok(back<-.05,'it stays behind at first');
 run(c,4,t=>[12+4*t,1,0]);assert.ok(side(c)<.03,`steady walk ${side(c)}`);
 let ahead=0;run(c,.4,()=>[28,1,0],()=>{ahead=Math.max(ahead,c.ball[0]-c.points[0][0]);});assert.ok(ahead>.08,'and flies on when he stops');
});
test('Flail: the chain never stretches, not even in a full swing, and the ball keeps off the haft',()=>{
 const c=chain();run(c,.5,()=>[0,1,0]);let worst=0,near=9;
 run(c,.5,t=>[Math.cos(t*14)*.6,1+Math.sin(t*14)*.6,0],()=>{
  for(let i=1;i<c.points.length;i++){const a=c.points[i-1],b=c.points[i];worst=Math.max(worst,Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])-(i===c.points.length-1?.1:.034)));}
 });
 assert.ok(worst<1e-6,`${worst}`);
 const up=chain();run(up,3,()=>[0,1,0],()=>{near=Math.min(near,Math.hypot(up.ball[0],up.ball[2]));},t=>[t[0],t[1]-.6,t[2]]);assert.ok(near>.07,`beside an upright haft ${near}`);
});
test('Flail: a period of a pendulum of its length; a blow stops it; a jump of the party does not whip it',()=>{
 const c=chain();run(c,.5,()=>[0,1,0]);run(c,.12,t=>[t*2,1,0]);const at=c.points[0];const turns:number[]=[];let last=0;
 run(c,3,()=>[at[0],1,0],t=>{const x=c.ball[0]-at[0];if(last<0&&x>=0)turns.push(t);last=x;},t=>[t[0]+.5,t[1]+.3,t[2]]);
 const period=(turns.at(-1)!-turns[0])/(turns.length-1),ideal=2*Math.PI*Math.sqrt(c.length/9.81);assert.ok(Math.abs(period/ideal-1)<.2,`${period} vs ${ideal}`);
 c.step([50,1,50],[50.5,1.3,50],1/60);assert.ok(side(c)<.01);
 const hit=chain();run(hit,.3,t=>[t*3,1,0]);const v0=hit.ball[0];hit.strike();hit.step([.9,1,0],[1.4,.8,0],1/60);assert.ok(hit.ball[0]<=v0+.02);
});
