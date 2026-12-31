import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
import {HOUSE_LIGHT,houseLight,lampGain} from './houseLight';

const at=(day:number,cosy:number)=>{
 const sky=new Color(),ground=new Color(),intensity=houseLight(day,0,0,cosy,sky,ground);
 return {sky,ground,intensity};
};

test('House light: night is darker than day, yet never black',()=>{
 const night=at(0,0),day=at(1,0);
 assert.ok(night.intensity>=3&&night.intensity<day.intensity);
 assert.ok(night.sky.r>.3&&night.ground.r>.2,'the night has colour of its own');
});
test('House light: the Cella is brighter and warmer than the rest of the house',()=>{
 for(const day of [0,.5,1]){
  const house=at(day,0),cella=at(day,1);
  assert.ok(cella.intensity>house.intensity);
  assert.ok(cella.sky.r/cella.sky.b>house.sky.r/house.sky.b);
 }
 assert.ok(at(0,.5).intensity>at(0,0).intensity&&at(0,.5).intensity<at(0,1).intensity,'the threshold is gradual');
});
test('House light: lamps burn brighter in the house, windows follow the sky alone',()=>{
 assert.equal(lampGain('moon',1),1);
 assert.equal(lampGain('shrine',0),HOUSE_LIGHT.lamps);
 assert.ok(lampGain('shrine',1)>lampGain('shrine',0));
});
