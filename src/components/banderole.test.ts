import test from 'node:test';
import assert from 'node:assert/strict';
import {banderoleShape,FLOURISH,HALF} from './banderoleShape';

test('a scroll holds its words, stays inside its drawing and has its low end by the speaker',()=>{
 for(const width of [60,110,215,300])for(const mirrored of [false,true]){
  const s=banderoleShape(width,mirrored),all=[...s.top,...s.bottom,...[...s.behind,...s.before].flatMap(q=>[q.a0,q.b0,q.a1,q.b1])];
  for(const p of all)assert.ok(p.x>=0&&p.x<=s.width&&p.y>=0&&p.y<=s.height,`${width}: ${p.x},${p.y} outside ${s.width}×${s.height}`);
  const arc=s.spine.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-s.spine[i-1].x,p.y-s.spine[i-1].y):0,0);
  assert.ok(s.start>0&&s.start+width+FLOURISH<arc,'the words and the flourish fit on the strip');
  assert.ok(mirrored?s.tail.x>s.width*.75:s.tail.x<s.width*.25,'the tail is at the speaker\'s end');
  assert.ok(s.tail.y>s.height-HALF,'and it is the lowest point');
  assert.ok(s.width<width+100,'the rolls do not take the picture over');
 }
});
