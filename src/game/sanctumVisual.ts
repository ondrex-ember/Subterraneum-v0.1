import * as THREE from 'three';
import {CELL_SIZE,WALL_HEIGHT} from './gothicVaultGeo';
import {makeMatte} from './matteMaterial';
import {SANCTUM} from './world/caveData';

/** The portal in the chamber's south wall: a pointed stone arch and a small statue that gives off blue light.
 * Before the rite the arch is blind and the statue stands in it; after it the arch is open and the statue
 * stands on a console beside it. View only. */

const HALF=.80,SPRING=1.30,OFF=.30;
const RADIUS=HALF+OFF,APEX=SPRING+Math.sqrt(RADIUS*RADIUS-OFF*OFF);
const STATUE_LIGHT=13,ROOM_LIGHT=6.5;

/** The arch outline from the right foot over the apex to the left foot, in the wall's own plane. */
export function archOutline(half=HALF,steps=8):[number,number][]{
  const r=half+OFF,top=Math.acos(OFF/r),right:[number,number][]=[];
  for(let i=0;i<=steps;i++){const a=top*i/steps;right.push([-OFF+r*Math.cos(a),SPRING+r*Math.sin(a)]);}
  return [[half,0],...right,...right.slice(0,-1).reverse().map(([x,y]):[number,number]=>[-x,y]),[-half,0]];
}

function archPath(path:THREE.Path,points:[number,number][]):void{
  points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
  path.closePath();
}

function statue(body:THREE.Material,orb:THREE.Material):THREE.Group{
  const g=new THREE.Group();g.name='Soška';
  const add=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,rx=0,rz=0)=>{
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,0,rz);g.add(m);
  };
  add(new THREE.CylinderGeometry(.105,.12,.045,10),body,0,.022,0);
  const robe=[[0,0],[.10,0],[.088,.10],[.066,.21],[.052,.28],[.066,.33],[.03,.37],[0,.37]].map(([x,y])=>new THREE.Vector2(x,y));
  add(new THREE.LatheGeometry(robe,12),body,0,.045,0);
  add(new THREE.SphereGeometry(.043,12,9),body,0,.455,.008);
  // the hood stays open towards the front
  add(new THREE.SphereGeometry(.062,14,10,Math.PI*.80,Math.PI*1.40,0,Math.PI*.72),body,0,.465,-.004);
  for(const s of [-1,1])add(new THREE.CylinderGeometry(.015,.022,.15,7),body,s*.05,.325,.05,1.05,s*.55);
  add(new THREE.SphereGeometry(.042,14,10),orb,0,.315,.115);
  return g;
}

export function createSanctumVisual(opened:boolean,stone:THREE.Material,glowMap:THREE.Texture|null){
  const root=new THREE.Group();root.name=opened?'Portál — otevřený':'Portál — se soškou';
  root.position.set((SANCTUM.portal.x+.5)*CELL_SIZE,0,SANCTUM.portal.y*CELL_SIZE);
  root.rotation.y=Math.PI; // local +Z looks into the chamber
  const stoneMat=stone instanceof THREE.MeshStandardMaterial?makeMatte(stone.clone()):stone.clone();
  if(stoneMat instanceof THREE.MeshStandardMaterial){stoneMat.vertexColors=false;stoneMat.color.setHex(0xd9d2c6);stoneMat.normalScale.set(.23,.23);}

  // Frame: jambs and voussoirs in one instanced mesh, a shade apart from each other
  type Stone={x:number;y:number;z:number;w:number;h:number;d:number;turn:number;tone:number};
  const stones:Stone[]=[],tone=(i:number)=>.82+((i*37)%11)/55;
  for(const s of [-1,1])for(let i=0;i<4;i++)stones.push({x:s*(HALF+.11),y:(i+.5)*SPRING/4,z:.07,w:i%2?.22:.27,h:SPRING/4-.022,d:.20,turn:0,tone:tone(i*3+s+4)});
  const mid=archOutline(HALF+.11,7).slice(1,-1);
  for(let i=0;i<mid.length-1;i++){
    const [ax,ay]=mid[i],[bx,by]=mid[i+1];
    stones.push({x:(ax+bx)/2,y:(ay+by)/2,z:.07,w:Math.hypot(bx-ax,by-ay)-.012,h:.22,d:.20,turn:Math.atan2(by-ay,bx-ax),tone:tone(i+2)});
  }
  stones.push({x:0,y:.035,z:.14,w:HALF*2+.55,h:.07,d:.30,turn:0,tone:.86});
  const box=new THREE.BoxGeometry(1,1,1);
  const uv=box.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.40+uv.getX(i)*.14,.30+uv.getY(i)*.12);
  const frame=new THREE.InstancedMesh(box,stoneMat,stones.length);frame.name='Ostění portálu';frame.frustumCulled=false;
  const dummy=new THREE.Object3D(),col=new THREE.Color();
  stones.forEach((b,i)=>{
    dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,0,b.turn);dummy.scale.set(b.w,b.h,b.d);dummy.updateMatrix();
    frame.setMatrixAt(i,dummy.matrix);col.setScalar(b.tone);frame.setColorAt(i,col);
  });
  root.add(frame);

  const basic=(color:number,opacity=1,add=false)=>new THREE.MeshBasicMaterial({color,transparent:opacity<1||add,opacity,depthWrite:opacity>=1&&!add,...(add&&{blending:THREE.AdditiveBlending})});
  const glows:{material:THREE.Material&{opacity:number};base:number}[]=[];
  const halo=(x:number,y:number,z:number,w:number,h:number,color:number,opacity:number)=>{
    if(!glowMap)return;
    const material=new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending});
    const sp=new THREE.Sprite(material);sp.position.set(x,y,z);sp.scale.set(w,h,1);root.add(sp);glows.push({material,base:opacity});
  };
  const body=new THREE.MeshStandardMaterial({color:0xaebfd0,emissive:0x1d4d86,emissiveIntensity:.75,roughness:1,metalness:0});
  const orb=new THREE.MeshBasicMaterial({color:0xdcefff});
  const figure=statue(body,orb);root.add(figure);
  const veils:THREE.Mesh[]=[];

  if(!opened){
    // The blind niche: the wall's own stones, darkened, with a few lit seams
    const shade=new THREE.Shape();archPath(shade,archOutline());
    const back=new THREE.Mesh(new THREE.ShapeGeometry(shade),basic(0x05070c,.62));back.position.z=.012;root.add(back);
    const seams=new THREE.Mesh(new THREE.BufferGeometry(),basic(0x7cc4ff,.75));
    const coords:number[]=[];
    const seam=(ax:number,ay:number,bx:number,by:number,w:number)=>{
      const len=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/len*w,ny=(bx-ax)/len*w;
      coords.push(ax-nx,ay-ny,.016,bx-nx,by-ny,.016,bx+nx,by+ny,.016,ax-nx,ay-ny,.016,bx+nx,by+ny,.016,ax+nx,ay+ny,.016);
    };
    seam(-.52,.44,-.30,.46,.006);seam(.28,.88,.60,.87,.005);seam(-.66,1.31,-.44,1.32,.004);seam(.05,1.76,.30,1.75,.005);seam(.02,1.76,.00,2.02,.004);
    seams.geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));root.add(seams);
    // pedestal in the middle of the arch
    const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.115,.165,.86,8),stoneMat);pillar.position.set(0,.50,.27);root.add(pillar);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.36,.07,.30),stoneMat);cap.position.set(0,.965,.27);root.add(cap);
    figure.position.set(0,1.0,.27);figure.scale.setScalar(1.55);
    halo(0,1.50,.46,1.5,1.7,0x3f93ff,.6);
  }else{
    // The wall around the arch: the square behind is open, so it is built here
    const wall=new THREE.Shape();
    const W=CELL_SIZE/2;
    wall.moveTo(-W,0);
    [...archOutline()].reverse().forEach(([x,y])=>wall.lineTo(x,y));
    wall.lineTo(W,0);wall.lineTo(W,WALL_HEIGHT);wall.lineTo(-W,WALL_HEIGHT);wall.closePath();
    const geo=new THREE.ShapeGeometry(wall);
    const pos=geo.attributes.position,map=geo.attributes.uv;
    for(let i=0;i<pos.count;i++)map.setXY(i,(pos.getX(i)+W)/CELL_SIZE,pos.getY(i)/WALL_HEIGHT);
    const face=new THREE.Mesh(geo,stoneMat);face.name='Zeď kolem portálu';root.add(face);
    // Blue haze standing in the doorway, deeper in the darker
    const veil=new THREE.Shape();archPath(veil,archOutline());
    for(const [z,color,opacity] of [[-.55,0x1a4f94,.5],[-1.5,0x040c1e,.92]] as const){
      const plane=new THREE.Mesh(new THREE.ShapeGeometry(veil),basic(color,opacity));plane.position.z=z;root.add(plane);veils.push(plane);
    }
    halo(0,1.15,-.45,2.0,2.6,0x3f93ff,1);halo(-.22,.85,-.80,1.2,1.5,0x9fd8ff,.8);halo(.26,1.55,-1.0,1.1,1.4,0x4f90ff,.85);
    const console_=new THREE.Mesh(new THREE.BoxGeometry(.34,.08,.27),stoneMat);console_.position.set(-1.17,1.30,.15);root.add(console_);
    figure.position.set(-1.17,1.34,.15);
    halo(-1.17,1.66,.30,.7,.75,0x3f93ff,.45);
  }

  const lights=[
    {x:root.position.x,y:1.65,z:root.position.z-(opened?.25:.85),color:0x5aa8ff,baseIntensity:STATUE_LIGHT,distance:10,phase:0,kind:'moon' as const},
    // a faint reflected glow so the chamber's vault and walls can be made out
    {x:root.position.x,y:2.2,z:root.position.z-CELL_SIZE*2.4,color:0x3f6cb8,baseIntensity:ROOM_LIGHT,distance:11,phase:1,kind:'moon' as const},
  ];
  const update=(time:number)=>{
    const b=.88+Math.sin(time*.9)*.09+Math.sin(time*2.3)*.04;
    lights[0].baseIntensity=STATUE_LIGHT*b;
    for(const g of glows)g.material.opacity=g.base*b;
  };
  update(0);
  return {root,update,lights,height:APEX};
}
