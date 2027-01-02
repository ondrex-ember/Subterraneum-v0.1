import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from './engine';
import {readExpedition,serializeExpedition} from './saveState';
import {adminKit,TRIAL_FOE_ID} from './adminTrial';
import {installSilva} from './silvaOccidentalis';
import {installGallery,GALLERY} from './galleryData';
import {installWingedFoes,wingedFoeHomes,wingedFoeId} from './wingedFoes';
import {dormantWinged,isWingedEnemy} from './winged';
import {foeHeight,flyFoe,FOE_FLIGHT} from './wingedFlight';
import {tileAt} from './world/worldStore';
import {atDesk} from './admin';

const wild=(s:ReturnType<typeof createInitialGameState>)=>s.enemies.filter(e=>e.id.startsWith('wild_'));

test('the giant bat waits in the galleries once they are laid out, at rest until struck',()=>{
 const s=createInitialGameState(1465,true);assert.equal(wild(s).length,0,'nothing of theirs is laid out yet');
 installGallery(s);assert.ok(installWingedFoes(s));
 const [bat]=wild(s);
 assert.equal(bat.sprite,'giant_bat');assert.equal(bat.floor,GALLERY);
 assert.ok(isWingedEnemy(bat)&&dormantWinged(bat));
 assert.equal(tileAt(s,GALLERY,bat.x,bat.y)?.kind,'floor');
});
test('the giant jackdaw comes with the forest, once, and a slain one stays slain',()=>{
 const s=createInitialGameState(1465,true);
 assert.ok(installSilva(s));installGallery(s);assert.ok(installWingedFoes(s));
 assert.equal(installWingedFoes(s),false);
 for(const f of wingedFoeHomes()){
  const e=s.enemies.find(e=>e.id===wingedFoeId(f.spell))!;
  assert.deepEqual([e.floor,e.x,e.y],[f.floor,f.x,f.y],f.where);
  assert.equal(tileAt(s,f.floor,f.x,f.y)?.kind,'floor',f.where);
  e.defeated=true;e.hp=0;
 }
 const back=readExpedition(serializeExpedition(s));
 assert.deepEqual(wild(back).map(e=>e.defeated),[true,true]);
});
test('an old game is given the giants when it is read',()=>{
 const s=createInitialGameState(1465,true);installSilva(s);installGallery(s);
 s.enemies=s.enemies.filter(e=>!e.id.startsWith('wild_'));
 assert.equal(wild(readExpedition(serializeExpedition(s))).length,2);
});
test('a scenario without the crypt\'s own inhabitants keeps to itself',()=>{
 const s=createInitialGameState(1465,true);installGallery(s);s.enemies=[];
 assert.equal(installWingedFoes(s),false);
});
test('the height of a giant tells what it is about',()=>{
 const at=(state:Parameters<typeof foeHeight>[1]['state'],windup=0,lunge=0)=>foeHeight('monedula',{state,windup,lunge,time:0,phase:0,roofed:false});
 assert.ok(at('windup',1)>at('chase'),'it climbs before it strikes');
 assert.ok(at('strike',0,1)<at('windup',1)-1,'and comes down on the one it strikes');
 assert.ok(at('staggered')<at('recover'));
 assert.ok(at('fleeing')>at('chase'));
 assert.ok(foeHeight('vespertilio',{state:'fleeing',time:0,phase:0,roofed:true})<=FOE_FLIGHT.roofed,'never into the roof');
});
test('it moves there smoothly, the nose down in a dive',()=>{
 const down=flyFoe(2.2,.8,true,1/60),up=flyFoe(.8,2.2,false,1/60);
 assert.ok(down.y<2.2&&down.y>.8&&down.pitch>0);
 assert.ok(up.y>.8&&up.pitch<0);
 assert.ok(2.2-down.y>up.y-.8,'a dive is quicker than a climb');
 assert.deepEqual(flyFoe(1,2,false,0),{y:1,pitch:-0});
});
test('the author calls a giant up beside him and sends it away again',()=>{
 const s=atDesk(createInitialGameState(1465,true));
 const r=adminKit(s,{kind:'foe',spell:'monedula'},true),foe=r.state.enemies.find(e=>e.id===TRIAL_FOE_ID)!;
 assert.ok(foe,r.note);assert.equal(foe.sprite,'giant_jackdaw');assert.equal(foe.xpReward,0);assert.ok(foe.training);
 assert.equal(tileAt(r.state,foe.floor,foe.x,foe.y)?.kind,'floor');
 const d=Math.abs(foe.x-r.state.x)+Math.abs(foe.y-r.state.y);assert.ok(d>=2&&d<=3,'a few steps off');
 const again=adminKit(r.state,{kind:'foe',spell:'vespertilio'},true).state;
 assert.deepEqual(again.enemies.filter(e=>e.id===TRIAL_FOE_ID).map(e=>e.sprite),['giant_bat']);
 assert.equal(adminKit(again,{kind:'foeAway'},true).state.enemies.some(e=>e.id===TRIAL_FOE_ID),false);
 assert.equal(adminKit(s,{kind:'foe',spell:'monedula'},false).state,s,'not for a player');
});
