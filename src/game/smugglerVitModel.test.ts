import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildVitAtlas,SmugglerVitModel,usesVitModel,type VitPose} from './smugglerVitModel';
import {vitStanding,VIT_ANKLE_HEIGHT} from './vitLocomotion';

function sample(){
  const width=336,height=390,data=new Uint8Array(width*height*4);
  for(let y=23;y<385;y++)for(let x=55;x<281;x++){
    const i=(y*width+x)*4;data.set([40+x%130,30+y%110,27+(x+y)%90,255],i);
  }
  return {width,height,data};
}
const idle:VitPose={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
test('Vít: authored pixels remain intact; opaque nearest atlas extends them into sculpted surfaces',()=>{
  const src=sample(),atlas=buildVitAtlas(src);
  const a=atlas.image.data as Uint8Array;
  const px=(x:number,y:number)=>[...a.slice(((511-y)*1024+x)*4,((511-y)*1024+x)*4+4)];
  for(const [x,y] of [[169,29],[192,66],[159,200],[148,370]]){
    assert.deepEqual(px(x,y),[...src.data.slice((y*336+x)*4,(y*336+x)*4+4)]);
  }
  assert.equal(px(0,0)[3],255);
  assert.equal(px(400,60)[3],255);
  assert.equal(atlas.magFilter,THREE.NearestFilter);
  assert.equal(atlas.minFilter,THREE.NearestFilter);
  atlas.dispose();
});

test('Vít: one specific authored actor; procedural miners and other sprites unchanged',()=>{
  assert.equal(usesVitModel('smuggler_vit','smuggler',true),true);
  assert.equal(usesVitModel('smuggler_vit','smuggler',false),false);
  assert.equal(usesVitModel('f:1,3:miner','miner',true),false);
  assert.equal(usesVitModel('wolf','wolf',true),false);
});

test('Vít: genuinely volumetric jointed geometry, tile-compatible scale and animated poses',()=>{
  const src=sample(),texture=new THREE.DataTexture(src.data,src.width,src.height);
  const model=new SmugglerVitModel(texture);
  let count=0,tris=0;
  model.root.traverse(o=>{
    const mesh=o as THREE.Mesh;
    if(!mesh.isMesh)return;
    count++;tris+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
    assert.equal(mesh.material,model.material);
    assert.ok([...mesh.geometry.attributes.position.array].every(Number.isFinite));
  });
  assert.ok(count>=12&&tris<6000);
  const b=new THREE.Box3().setFromObject(model.root),size=b.getSize(new THREE.Vector3());
  assert.ok(Math.abs(b.min.y)<.005);
  assert.ok(size.y>1.8&&size.y<1.85);
  assert.ok(size.z>.35&&size.z<.75);
  const shoulder=model.root.getObjectByName('weapon shoulder')!,hip=model.root.getObjectByName('hip 0')!;
  const weapon=model.root.getObjectByName('flail head hinge')!;
  assert.ok(shoulder&&hip&&weapon&&model.root.getObjectByName('eight interlocked iron links'));
  const position=(o:THREE.Object3D)=>o.getWorldPosition(new THREE.Vector3());
  model.pose(idle);const idleWeapon=position(weapon),rear=model.root.getObjectByName('ankle / planted boot 1')!,rearAtRest=position(rear);
  model.pose({...idle,attackElapsed:.245,attackKind:'heavy'});
  const contact=position(weapon);
  assert.ok(contact.z>idleWeapon.z+.55,JSON.stringify({idleWeapon,contact}));
  assert.ok(position(rear).distanceTo(rearAtRest)<.00001);
  const blade=model.root.getObjectByName('dagger wrist')!;
  model.pose({...idle,attackElapsed:.245,attackKind:'quick'});
  assert.equal(blade.visible,true);
  assert.ok(position(blade).z>.30);
  model.pose(idle);
  assert.equal(blade.visible,false);
  const stand=model.advance(0,0,0,0);model.pose({...idle,ground:stand});
  let lifted=0;
  for(let n=1;n<130;n++){
   const ground=model.advance(n/60,0,3,0);
   model.pose({...idle,time:n/60,ground});
   for(let i=0;i<2;i++){
    const foot=model.root.getObjectByName('ankle / planted boot '+i)!;
    const pos=position(foot);
    assert.ok(Math.abs(pos.y-(VIT_ANKLE_HEIGHT+ground.feet[i].lift))<1e-5);
    assert.ok(Math.abs(pos.x-ground.feet[i].x+ground.x)<1e-5);
    assert.ok(Math.abs(pos.z-ground.feet[i].z+ground.z)<1e-5);
    if(ground.feet[i].lift>.035)lifted++;
   }
  }
  assert.ok(lifted>20);
  model.appearance(new THREE.Color(0xffbb88),new THREE.Color(0xffffff),.135,.5);
  assert.equal(model.material.opacity,.5);
  assert.equal(model.material.depthWrite,false);
  model.appearance(new THREE.Color(0xffffff),new THREE.Color(0xffffff),.135,1);
  assert.equal(model.material.depthWrite,true);
  let disposed=0;
  for(const resource of [model.material,model.atlas])resource.addEventListener('dispose',()=>disposed++);
  model.dispose();model.dispose();
  assert.equal(disposed,2);
  texture.dispose();
});
