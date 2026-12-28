/** The chasm in the floor: a jagged black split with a broken stone lip, drawn in pixels. */
import * as THREE from 'three';
import {CRACK_HALF} from './cracks';

const W=48,H=96;

function noise(i:number,salt:number):number{
  const v=Math.sin(i*127.1+salt*311.7)*43758.5453;
  return v-Math.floor(v);
}

/** A line that wanders between random points `step` rows apart, so that the edge breaks in teeth. */
function jag(y:number,step:number,salt:number):number{
  const i=Math.floor(y/step),t=y/step-i;
  return noise(i,salt)*(1-t)+noise(i+1,salt)*t;
}

function paint(): HTMLCanvasElement {
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d');
  if(!g)return canvas;
  const dot=(x:number,y:number,colour:string,w=1,h=1)=>{if(w>0){g.fillStyle=colour;g.fillRect(Math.round(x),Math.round(y),Math.round(w),h);}};
  const clamp=(v:number)=>Math.max(3,Math.min(W-4,Math.round(v)));
  for(let y=0;y<H;y++){
    const middle=W/2+(jag(y,17,1)-.5)*11+(jag(y,5,2)-.5)*4;
    // widest in the middle of the passage, pinched where it runs into the walls
    const half=4+Math.sin(Math.PI*(y+4)/(H+8))*7;
    const left=clamp(middle-half-jag(y,7,3)*5-jag(y,3,4)*2),right=clamp(middle+half+jag(y,6,5)*5+jag(y,3,6)*2);
    // the broken lip catches the torch
    dot(left-3,y,'#3f352b');dot(left-2,y,noise(y,7)>.45?'#97846b':'#776651',2);
    dot(right,y,noise(y,8)>.45?'#6a5b49':'#52463a',2);dot(right+2,y,'#2f2721');
    // inside: the two faces of the split going down into the dark
    const span=right-left;
    dot(left,y,'#2b2019',span);
    dot(left+2,y,'#170f0c',span-4);
    dot(left+4,y,'#080505',span-8);
    dot(left+6,y,'#000000',span-12);
    if(y%9===2){dot(left+1,y,'#4a3a2c',2+noise(y,9)*3);dot(right-3-noise(y,10)*3,y,'#3a2e24',2+noise(y,11)*2);}
  }
  // hairline cracks running off the lip, and loose chips of the floor
  for(let n=0;n<8;n++){
    const way=n%2?1:-1;let x=W/2+way*(12+noise(n,12)*4),y=Math.floor(noise(n,13)*(H-10))+5;
    for(let i=0;i<5+noise(n,14)*7;i++){x+=way;y+=Math.round(noise(n*11+i,15)*2.4-1.2);dot(x,y,'#17120e');}
  }
  for(let n=0;n<26;n++){
    const way=noise(n,16)>.5?1:-1,x=W/2+way*(15+noise(n,17)*7),y=noise(n,18)*H;
    dot(x,y,noise(n,19)>.5?'#7a6b57':'#2a231d',noise(n,20)>.6?2:1);
  }
  return canvas;
}

/** A flat card as long as the passage is wide, lying across it (rotate by a quarter for a north–south passage). */
export function createCrackAssets(cell:number){
  const texture=new THREE.CanvasTexture(paint());
  texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestFilter;texture.generateMipmaps=false;
  const material=new THREE.MeshStandardMaterial({map:texture,alphaTest:.5,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const geometry=new THREE.PlaneGeometry(cell*CRACK_HALF*2.3,cell);
  geometry.rotateX(-Math.PI/2);
  return {texture,material,geometry};
}
