import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAugustin,stepAugustin,augustinFloor,WAY,LECTERN,SEAT,FACE_HALL,READ_MIN,READ_MAX,SIT_MIN,SIT_MAX,readAfter,sitAfter,type AugustinState,type AugustinPhase} from './augustinRound';
import {PULPIT,monasterySolids} from './monasterySolids';

const HALL_EYE={x:43.5,z:19.5},DT=.05;
/** Runs him until `until`; fails if it takes more than `limit` seconds. Returns the seconds taken. */
function run(a:AugustinState,until:(a:AugustinState)=>boolean,eye:{x:number;z:number}|null=HALL_EYE,limit=600,each?:(a:AugustinState)=>void):number{
 let t=0;
 while(!until(a)){assert.ok(t<limit,'stuck in '+a.phase+' at '+a.x.toFixed(2)+', '+a.z.toFixed(2));stepAugustin(a,DT,eye);each?.(a);t+=DT;}
 return t;
}
const is=(p:AugustinPhase)=>(a:AugustinState)=>a.phase===p;

test('He reads until somebody has been in the hall for two minutes',()=>{
 const a=createAugustin();
 for(let i=0;i<READ_MAX*2/DT;i++)stepAugustin(a,DT,null);
 assert.equal(a.phase,'reading');
 const t=run(a,is('going'));
 assert.ok(Math.abs(t-READ_MIN)<1,String(t));
});

test('He comes down the stairs, sits at the table and goes back to the book',()=>{
 const a=createAugustin(),order:AugustinPhase[]=[];
 const note=(s:AugustinState)=>{
  if(order[order.length-1]!==s.phase)order.push(s.phase);
  assert.ok(s.x>49.9&&s.x<50.7&&s.z>10&&s.z<16.7,'on his way: '+s.x+', '+s.z);
 };
 run(a,is('sitting'),HALL_EYE,600,note);
 assert.deepEqual([a.x,a.z,a.up,a.yaw],[SEAT.x,SEAT.z,0,FACE_HALL]);
 run(a,is('reading'),HALL_EYE,600,note);
 assert.deepEqual(order,['reading','going','settling','sitting','rising','returning','reading']);
 assert.ok(Math.hypot(a.x-LECTERN.x,a.z-LECTERN.z)<.01);
 assert.equal(a.sits,1);
});

test('The times keep within what was agreed',()=>{
 for(let n=0;n<50;n++){
  assert.ok(readAfter(n)>=READ_MIN&&readAfter(n)<=READ_MAX);
  assert.ok(sitAfter(n)>=SIT_MIN&&sitAfter(n)<=SIT_MAX);
 }
});

test('He is on the floor of the pulpit, on every tread and on the floor of the hall',()=>{
 assert.equal(augustinFloor(LECTERN.z),PULPIT.top);
 for(const s of PULPIT.stairs)assert.ok(Math.abs(augustinFloor(PULPIT.z+(s.x0+s.x1)/2)-s.top)<1e-9);
 assert.equal(augustinFloor(WAY[2].z),0);
 for(let z=10;z<13;z+=.01)assert.ok(augustinFloor(z)-augustinFloor(z+.01)<.02,'no jump at '+z);
});

test('His way goes through nothing but the pulpit he stands on',()=>{
 const solids=monasterySolids({floor:-1});
 for(let i=1;i<WAY.length;i++)for(let k=0;k<=20;k++){
  const x=WAY[i-1].x+(WAY[i].x-WAY[i-1].x)*k/20,z=WAY[i-1].z+(WAY[i].z-WAY[i-1].z)*k/20,feet=augustinFloor(z);
  // A stair's height above his feet is a step he takes; anything higher would be walked through
  assert.ok(!solids.some(s=>x>s.x0&&x<s.x1&&z>s.z0&&z<s.z1&&s.top>feet+.3),'at '+x.toFixed(2)+', '+z.toFixed(2));
 }
});

test('He waits for whoever stands in his way',()=>{
 const a=createAugustin();
 run(a,is('going'));
 const eye={x:50.1,z:13.6};
 for(let i=0;i<60/DT;i++)stepAugustin(a,DT,eye);
 assert.equal(a.phase,'going');
 assert.ok(a.z<eye.z-.5,'he stops short of the player: '+a.z);
 run(a,is('sitting'));
});

test('He does not leave the desk or sit down while his place is taken',()=>{
 const a=createAugustin();
 for(let i=0;i<READ_MAX*2/DT;i++)stepAugustin(a,DT,{x:SEAT.x,z:SEAT.z});
 assert.equal(a.phase,'reading');
 run(a,is('settling'));
 for(let i=0;i<30/DT;i++)stepAugustin(a,DT,{x:SEAT.x-.3,z:SEAT.z});
 assert.deepEqual([a.phase,a.up],['settling',1]);
 run(a,is('sitting'));
});
