import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CaveCreatureModel,type CaveModelArt} from './caveCreatureModel';

const tex=(w:number,h:number)=>{const a=new Uint8Array(w*h*4);for(let i=0;i<a.length;i+=4){a[i]=80+i%65;a[i+1]=68;a[i+2]=56;a[i+3]=255;}return new THREE.DataTexture(a,w,h);};
const SIZE:Partial<Record<CaveModelArt,[number,number]>>={giant_rat:[132,98],cave_dog:[138,116],giant_toad:[140,96]};
const make=(art:CaveModelArt)=>{const m=new CaveCreatureModel(art,tex(...SIZE[art]!),art),group=new THREE.Group();group.add(m.root);return {m,group};};
const idle={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
/** One displayed frame, as the renderer does it. */
const frame=(m:CaveCreatureModel,group:THREE.Group,t:number,x:number,z:number,yaw:number,extra:Partial<Parameters<CaveCreatureModel['pose']>[0]>={},realtime=true)=>{
 const ground=m.advance(t,x,z,yaw,true,realtime);group.position.set(ground.x,0,ground.z);m.pose({...idle,time:t,ground,...extra});group.updateMatrixWorld(true);return ground;
};
const paw=(m:CaveCreatureModel,i:number)=>m.root.getObjectByName('grounded foot '+i)!.getWorldPosition(new THREE.Vector3());

test('running rat and dog keep every standing paw exactly where they put it',()=>{
 for(const [art,speed] of [['giant_rat',4.3],['cave_dog',4.6],['cave_dog',1.2]] as const){
  const {m,group}=make(art);frame(m,group,0,0,0,0);
  let held=0,stepped=0,contacts=0,before=[0,1,2,3].map(i=>paw(m,i)),lifted=[false,false,false,false];
  for(let f=1;f<=180;f++){
   const g=frame(m,group,f/60,0,f/60*speed,0);
   for(let i=0;i<4;i++){
    const now=paw(m,i),up=g.feet![i].lift>.001;
    if(!up&&!lifted[i]){assert.ok(Math.hypot(now.x-before[i].x,now.z-before[i].z)<1e-6,art+' paw '+i+' slid');held++;}
    if(up)stepped++;
    // Legs never stretch far behind the body.
    assert.ok(Math.abs(now.z-g.z)<1,art+' paw left behind '+(now.z-g.z));
    before[i]=now;lifted[i]=up;
   }
   contacts+=m.locomotion.drainContacts().length;
  }
  assert.ok(held>100&&stepped>100&&contacts>=3,[art,held,stepped,contacts].join(' '));
  // Coming to rest, all four paws are down and level.
  let g=frame(m,group,3.02,0,3*speed,0);for(let f=1;f<=90;f++)g=frame(m,group,3.02+f/60,0,3*speed,0);
  assert.equal(g.motion,'idle');assert.ok(g.feet!.every(p=>p.lift<.001));m.dispose();
 }
});

test('the toad stays put while it crouches, leaps off the floor and lands where the game has it',()=>{
 const {m,group}=make('giant_toad');frame(m,group,0,0,0,0);
 let top=0,still=0,landed=0,last=new THREE.Vector3();
 for(let f=1;f<=150;f++){
  const g=frame(m,group,f/60,0,f/60*3.1,0);const here=m.root.getWorldPosition(new THREE.Vector3());
  if(g.hop!.u===0&&here.z-last.z<1e-6)still++;
  top=Math.max(top,here.y);last=here;landed+=m.locomotion.drainContacts().length;
  assert.ok(f/60*3.1-g.z<.45,'the visible toad lags too far');
 }
 assert.ok(top>.2&&still>10&&landed>=5,[top,still,landed].join(' '));
 let g=frame(m,group,2.52,0,2.5*3.1,0);for(let f=1;f<=90;f++)g=frame(m,group,2.52+f/60,0,2.5*3.1,0);
 assert.equal(g.motion,'idle');assert.ok(Math.abs(g.z-2.5*3.1)<.03&&m.root.position.y<1e-6);m.dispose();
});

test('quick and heavy blows look different: a bite stays low, a heavy attack leaves the floor',()=>{
 for(const art of ['giant_rat','cave_dog','giant_toad'] as const){
  const {m,group}=make(art);
  const run=(attackKind:'quick'|'heavy',room?:number)=>{let high=0,far=0,mouth=0;
   for(let f=0;f<50;f++){m.pose({...idle,time:1,attackElapsed:f/60,attackKind,room});high=Math.max(high,m.root.position.y);far=Math.max(far,m.root.position.z);mouth=Math.max(mouth,m.root.getObjectByName('hinged jaw')!.rotation.x);}
   return {high,far,mouth};};
  const quick=run('quick'),heavy=run('heavy'),crowded=run('heavy',1.2);
  assert.ok(quick.high<.01&&quick.far<.01&&heavy.high>.2&&heavy.far>.6,art);
  assert.ok(quick.mouth>.6&&heavy.mouth>.6,art);
  assert.ok(crowded.far<.01,art+' leapt into the party');
  // The wind-up already tells the two apart.
  m.pose({...idle,windup:1,nextKind:'quick'});group.updateMatrixWorld(true);const a=m.root.getObjectByName('body / centre of mass')!.position.y;
  m.pose({...idle,windup:1,nextKind:'heavy'});assert.ok(m.root.getObjectByName('body / centre of mass')!.position.y<a-.05,art);
  m.pose(idle);assert.ok(m.root.position.length()<1e-9);m.dispose();
 }
});

/** A minimal rigged file: bones where the built rat has its joints, one skinned triangle. */
function ratFile(leaveOut?:string){
 const scene=new THREE.Group(),bones:THREE.Bone[]=[];
 const bone=(name:string,parent:THREE.Object3D,x:number,y:number,z:number)=>{const b=new THREE.Bone();b.name=name===leaveOut?'other':name;parent.add(b);parent.updateWorldMatrix(true,false);b.position.copy(parent.worldToLocal(new THREE.Vector3(x,y,z)));b.updateWorldMatrix(true,false);bones.push(b);return b;};
 const root=bone('root',scene,0,0,0),body=bone('body',root,0,.4,0),head=bone('head',body,0,.5,.31);bone('jaw',head,0,.40,.36);
 bone('tail1',body,0,.5,-.43);
 for(const [name,x,z] of [['FL',1,1],['FR',-1,1],['BL',-1,-1],['BR',1,-1]] as const){
  // The hind names are deliberately crossed: legs are matched by where the feet stand.
  const hz=z>0?.24:-.28,up=bone('upper_'+name,body,x*.25,.36,hz),low=bone('lower_'+name,up,x*.30,.20,hz+(z>0?-.09:.15));bone('foot_'+name,low,x*.30,.055,hz+(z>0?.14:-.04));
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,.4,0,.1,.4,0,0,.5,0],3));
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));
 const skin=new THREE.SkinnedMesh(g,new THREE.MeshStandardMaterial({color:0x886644}));skin.name='sculpt';scene.add(skin);scene.updateMatrixWorld(true);skin.bind(new THREE.Skeleton(bones));
 return scene;
}

test('a rigged model file follows the game joints; an unusable one is refused',()=>{
 const {m,group}=make('giant_rat');
 const painted=()=>{let n=0;m.root.traverse(o=>{if((o as THREE.Mesh).isMesh&&o.visible&&o.name!=='sculpt')n++;});return n;};
 const before=painted();
 const warn=console.warn;console.warn=()=>{};
 assert.equal(m.adoptSkin(ratFile('foot_FL')),false);assert.equal(m.adoptSkin(new THREE.Group()),false);
 console.warn=warn;assert.equal(painted(),before);
 assert.equal(m.adoptSkin(ratFile()),true);assert.equal(painted(),0);
 const skin=m.root.getObjectByName('model from file')!,bone=(n:string)=>skin.getObjectByName(n)!;
 const at=(o:THREE.Object3D)=>o.getWorldPosition(new THREE.Vector3());
 frame(m,group,0,0,0,0);
 const rest=['FL','FR','BL','BR'].map(n=>at(bone('foot_'+n))),built=[0,1,2,3].map(i=>paw(m,i));
 const pair=built.map(p=>{let best=0;rest.forEach((r,j)=>{if(Math.hypot(r.x-p.x,r.z-p.z)<Math.hypot(rest[best].x-p.x,rest[best].z-p.z))best=j;});return best;});
 assert.equal(new Set(pair).size,4);
 let worst=0,leaping=0,turned=0;
 for(let f=1;f<=120;f++){
  frame(m,group,f/60,f/300,f/30,Math.min(.8,f/100),{attackElapsed:(f-60)/60,attackKind:'heavy'});
  const names=['FL','FR','BL','BR'];
  for(let i=0;i<4;i++){
   // On the floor the feet move in the file exactly as far as in the game figure.
   // In a leap the file's paws come along with the body, so its skin does not stretch.
   const own=at(bone('foot_'+names[pair[i]])).sub(paw(m,i));const start=rest[pair[i]].clone().sub(built[i]).applyAxisAngle(new THREE.Vector3(0,1,0),m.root.rotation.y);
   const off=own.distanceTo(start);if(m.root.position.y<.005)worst=Math.max(worst,off);else leaping=Math.max(leaping,off);
  }
  turned=Math.max(turned,bone('head').quaternion.angleTo(new THREE.Quaternion()));
  skin.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
 }
 assert.ok(worst<.08,'feet differ by '+worst.toFixed(3));assert.ok(leaping<.2,'feet in a leap differ by '+leaping.toFixed(3));assert.ok(turned>.1);
 m.appearance(new THREE.Color(1,.5,.5),new THREE.Color(1,1,1),.2,.4);m.fall(1);m.dispose();m.dispose();
});
