import test from 'node:test';
import assert from 'node:assert/strict';
import {BODY_HEIGHT,COYOTE_SEC,JUMP_APEX,STEP_UP,jumpBody,settle,standing,stops,type Body} from './body';
import {airTime,stepLeap,takeOff,type Leap} from './leap';
import {penetration,type Solid} from './ground';
import {CRACKS,JUMP_REACH,crackDepth,intoCrack,jumpLength} from './cracks';
import {TILE_METERS as S} from './world/coords';

const free=()=>false;
/** A run along +x from the start given in metres, at `fps` pictures a second. */
function leapFrom(x:number,z:number,solids:readonly Solid[],fps:number,len=JUMP_REACH,body:Body=standing()){
  const pos={x:x/S,y:z/S},leap=takeOff(body,pos.x,pos.y,1,0,len,solids) as Leap;
  assert.ok(leap);
  let time=0,apex=0;
  for(let i=0;i<600;i++){
    const r=stepLeap(leap,body,pos,solids,1/fps,free);
    time+=1/fps;apex=Math.max(apex,body.y);
    if(r.done)return {x:pos.x*S,feet:body.y,time,apex,impact:r.impact,leap,body};
  }
  throw new Error('never landed');
}

test('a jump on open ground carries as far as before, alike at 30, 60 and 144 pictures a second',()=>{
  for(const fps of [30,60,144]){
    const r=leapFrom(3,3,[],fps);
    assert.ok(Math.abs(r.x-(3+JUMP_REACH*S))<1e-9,`${fps}: ${r.x}`);
    assert.equal(r.feet,0);
    assert.ok(Math.abs(r.apex-JUMP_APEX)<.01,`${fps}: apex ${r.apex}`);
    assert.ok(Math.abs(r.time-airTime(0))<=1/fps+1e-9,`${fps}: ${r.time}`);
  }
});

test('the length the cracks ask for is landed to the hair',()=>{
  const c=CRACKS[0],east=c.side==='E';
  const x=east?c.x+.45:c.x+.5,y=east?c.y+.5:c.y+.45,dx=east?1:0,dy=east?0:1;
  const crack=(a:number,b:number)=>crackDepth(c.floor,a,b,.27)>1e-9;
  const len=jumpLength(x,y,dx,dy,free,crack);
  for(const fps of [30,60,144]){
    const body=standing(),pos={x,y},leap=takeOff(body,x,y,dx,dy,len,[])!;
    for(let i=0;i<200&&!stepLeap(leap,body,pos,[],1/fps,free).done;i++);
    assert.ok(Math.abs(pos.x-(x+dx*len))<1e-9&&Math.abs(pos.y-(y+dy*len))<1e-9);
    assert.ok(!crack(pos.x,pos.y));
    assert.ok(!intoCrack(c.floor,x,y,pos.x,pos.y,.27));
  }
});

const box=(x0:number,x1:number,top:number,bottom?:number):Solid=>({x0,x1,z0:0,z1:6,top,bottom});

test('a low ledge is jumped onto, whether it is near or far',()=>{
  for(const face of [3.5,4,5,6,6.4])for(const fps of [30,60,144]){
    const r=leapFrom(3,3,[box(face,face+3,.5)],fps);
    assert.equal(r.feet,.5,`face ${face} at ${fps}`);
    assert.ok(r.x>face&&r.x<face+.8,`face ${face}: ${r.x}`);
    assert.ok(r.body.grounded&&r.body.onSolid);
  }
});

test('a ledge up to ninety centimetres is taken with the hands, a higher one stops one short',()=>{
  for(const top of [.73,.9])for(const face of [3.4,4,6])for(const fps of [30,60,144]){
    const r=leapFrom(3,3,[box(face,face+3,top)],fps);
    assert.ok(Math.abs(r.feet-top)<1e-9,`${top} face ${face}: ${r.feet}`);
    assert.ok(r.x>face&&r.x<face+.8,`${top} face ${face}: ${r.x}`);
  }
  for(const top of [1,1.46]){
    const r=leapFrom(3,3,[box(5,8,top)],60);
    assert.equal(r.feet,0);
    assert.ok(r.x<=5-.3,`${top}: ${r.x}`);
  }
});

test('from one ledge to the next, and down again',()=>{
  const chain=[box(4,6,.73),box(6,8,1.46),box(8,10,2.19)];
  let body=standing(),x=3.6;
  for(const top of [.73,1.46,2.19]){
    const r=leapFrom(x,3,chain,60,JUMP_REACH,body);
    assert.ok(Math.abs(r.feet-top)<1e-9,`${top}: ${r.feet} at ${r.x}`);
    body=r.body;x=r.x;
  }
  const down=leapFrom(9.5,3,chain,60,JUMP_REACH,body);
  assert.equal(down.feet,0);
  assert.ok(down.x>=9.5+JUMP_REACH*S-1e-9&&down.impact>4,`${down.x} ${down.impact}`);
});

/** A flight going up along +x from x=4. */
const flight=(rise:number,tread:number,n:number)=>Array.from({length:n},(_,i)=>box(4+i*tread,4+n*tread+1,rise*(i+1)));
/** Walk along +x in little moves, the way freeLook does, and give where one got and how high. */
function walk(x:number,to:number,solids:readonly Solid[],fps:number,speed=5.1){
  const body=standing(),dir=Math.sign(to-x),dt=1/fps;
  let most=0;
  for(let i=0;i<2000&&(to-x)*dir>0;i++){
    let left=speed*dt;
    while(left>1e-9){const s=Math.min(.24,left);left-=s;if(!stops(body,solids,x,3,x+dir*s,3))x+=dir*s;}
    const before=body.y;settle(body,solids,x,3,dt);most=Math.max(most,body.y-before);
  }
  return {x,body,most};
}

test('stairs with risers of 18, 22 and 28 cm are walked up and down without a hop',()=>{
  for(const [rise,tread] of [[.18,.36],[.22,.32],[.28,.32]])for(const fps of [20,30,60,144]){
    const stair=flight(rise,tread,6),top=rise*6,end=4+6*tread+.5;
    const up=walk(3,end,stair,fps);
    assert.ok(up.x>=end&&Math.abs(up.body.y-top)<1e-9,`up ${rise} at ${fps}: ${up.x.toFixed(2)} ${up.body.y}`);
    assert.ok(up.body.grounded);
    const body=up.body;let x=up.x;
    for(let i=0;i<400&&x>3;i++){x-=5.1/fps;settle(body,stair,x,3,1/fps);assert.ok(body.grounded,`down ${rise} at ${fps}, x ${x.toFixed(2)}`);}
    assert.equal(body.y,0);
  }
});

test('a ledge higher than a step stops a walker, and past a high edge one falls',()=>{
  const ledge=[box(4,7,.5)];
  const stopped=walk(3,6,ledge,60);
  assert.ok(stopped.x<=4-.35+1e-9&&stopped.body.y===0);
  const body=standing(.73);body.onSolid=true;
  const high=[box(4,7,.73)];
  settle(body,high,7.2,3,1/60);
  assert.ok(!body.grounded&&body.coyote>0&&body.coyote<=COYOTE_SEC);
  assert.ok(jumpBody(body),'a jump just past the edge is taken');
  const late=standing(.73);late.onSolid=true;
  for(let i=0;i<8;i++)settle(late,high,7.2,3,1/60);
  assert.ok(!jumpBody(late),'a late one is not');
});

test('a beam is walked under, and a jump beneath it is cut short',()=>{
  const beam=[box(4,4.6,1.95,1.75)];
  assert.ok(walk(3,6,beam,60).x>=6);
  const body=standing();
  assert.ok(jumpBody(body));
  let apex=0;
  for(let i=0;i<60;i++){settle(body,beam,4.3,3,1/60);apex=Math.max(apex,body.y);}
  assert.ok(Math.abs(apex-(1.75-BODY_HEIGHT))<.02,`${apex}`);
  assert.ok(body.grounded&&body.y===0);
});

test('whatever is pressed, the feet never sink into the ground or into a block',()=>{
  const scene:Solid[]=[...flight(.22,.32,6),{x0:9,x1:12,z0:1,z1:5,top:.73},{x0:12,x1:14,z0:1,z1:5,top:1.46},{x0:1,x1:2.5,z0:4,z1:8,top:.5},{x0:6,x1:6.6,z0:6,z1:9,top:1.95,bottom:1.75}];
  let seed=12345;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
  for(let run=0;run<40;run++){
    const body=standing(),pos={x:3/S,y:(1+rnd()*6)/S};
    let leap:Leap|null=null,angle=0;
    for(let i=0;i<1500;i++){
      const dt=rnd()<.02?.1:1/(30+rnd()*114);
      if(rnd()<.04)angle=rnd()*Math.PI*2;
      if(!leap&&rnd()<.03)leap=takeOff(body,pos.x,pos.y,Math.cos(angle),Math.sin(angle),JUMP_REACH,scene);
      if(leap){
        const r=stepLeap(leap,body,pos,scene,dt,(fx,fy,tx,ty)=>stops(body,scene,fx*S,fy*S,tx*S,ty*S,leap!.reach));
        if(r.done)leap=null;
      }else{
        let left=5.1*dt;
        while(left>1e-9){
          const s=Math.min(.24,left);left-=s;
          const nx=pos.x*S+Math.cos(angle)*s,nz=pos.y*S+Math.sin(angle)*s;
          if(nx>0&&nx<16&&nz>0&&nz<10&&!stops(body,scene,pos.x*S,pos.y*S,nx,nz)){pos.x=nx/S;pos.y=nz/S;}
        }
        settle(body,scene,pos.x*S,pos.y*S,dt);
      }
      assert.ok(Number.isFinite(body.y)&&body.y>=-1e-9&&body.y<3,`run ${run} step ${i}: ${body.y}`);
      if(body.grounded&&!body.mantle)for(const o of scene){
        if(o.bottom!==undefined||penetration(o,pos.x*S,pos.y*S,0)<=.02)continue;
        assert.ok(body.y>=o.top-1e-9,`run ${run} step ${i}: inside a block of ${o.top} at feet ${body.y}, ${(pos.x*S).toFixed(2)},${(pos.y*S).toFixed(2)}`);
      }
    }
  }
});

test('a jump at a flight comes down on one of its steps, and jump after jump gets to the top',()=>{
  for(const [rise,tread] of [[.18,.36],[.22,.32],[.28,.32]])for(const fps of [30,60,144]){
    // with a long landing on top, or the last jump carries clean over the flight and down behind it
    const stair=flight(rise,tread,6).map(o=>({...o,x1:14})),top=rise*6;
    let body=standing(),x=3.6,jumps=0;
    while(body.y<top-1e-9&&jumps<9){
      const before=body.y,r=leapFrom(x,3,stair,fps,JUMP_REACH,body);
      assert.ok(r.feet>before+1e-9&&r.body.grounded,`${rise} at ${fps}: ${before} → ${r.feet} at ${r.x.toFixed(2)}`);
      body=r.body;x=r.x;jumps++;
    }
    // two 28 cm steps are more than a jump reaches, so the steepest flight is taken one step at a time
    assert.ok(Math.abs(body.y-top)<1e-9&&jumps<=6,`${rise} at ${fps}: ${jumps} jumps, ${body.y}`);
  }
});
