/** The golden stair seen from above: a worn pale edge on every step. The author's treads all take the light alike,
 * so from the head of a flight they run into one slope; with the edges the steps can be counted. Goes with any
 * flight of flight.ts. */
import * as THREE from 'three';
import {FLIGHT} from './flight';
import {makeMatte} from './matteMaterial';

const EDGE=.055,CLEAR=.004;

/** The edges of one flight that starts `head` (metres) and goes down towards +x, from z0 to z1 across. */
export function flightEdges(head:{x:number;y:number},z0:number,z1:number):THREE.Mesh{
 const corners:number[]=[],riser=FLIGHT.drop/FLIGHT.steps;
 // the last step lies level with the floor at the foot and needs none
 for(let i=0;i<FLIGHT.steps-1;i++){
  const y=head.y-riser*(i+1)+CLEAR,b=head.x+FLIGHT.tread*(i+1),a=b-EDGE;
  corners.push(a,y,z0,a,y,z1,b,y,z1, a,y,z0,b,y,z1,b,y,z0);
 }
 const shape=new THREE.BufferGeometry();
 shape.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));shape.computeVertexNormals();
 return new THREE.Mesh(shape,makeMatte(new THREE.MeshStandardMaterial({color:0xc9bb9d,roughness:.95})));
}
