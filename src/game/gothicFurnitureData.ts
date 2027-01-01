/** GOLDEN (docs/NABYTEK.md): the Gothic armchair and the long trestle table as data. Metres at scale 1:
 * `width` across, `depth` front to back, the front towards +z, the floor at y = 0. Models, placing, walking
 * around them and sitting all read these numbers. */
export const GOTHIC_FURNITURE={
 armchair:{label:'Gotické křeslo',description:'Vysoké opěradlo s kružbami a prolamovanou korunou, tmavý dub. Dá se na něm sedět.',
  width:.78,depth:.70,height:1.98,
  /** Top of the seat, and how far towards the front a sitter rests. */
  seat:.50,seatZ:.04,
  /** Nobody steps or leaps over a high back. */
  solidTop:1.30},
 bigTable:{label:'Velký trámový stůl',description:'Silná deska na dvou kozách s průvlakem a klíny, tmavý dub jako křeslo.',
  width:2.50,depth:1.04,height:.80,solidTop:.80},
} as const;
export type GothicFurnitureId=keyof typeof GOTHIC_FURNITURE;
export const isGothicFurniture=(v:string):v is GothicFurnitureId=>Object.hasOwn(GOTHIC_FURNITURE,v);
/** A piece stands on the floor and is scaled only a little: a table shrunk to the height of a bench would be a seat. */
export const GOTHIC_SCALE={min:.95,max:1.25} as const;

export interface GothicPose {x:number;z:number;yaw:number;scale:number}
/** Half of the axis-aligned box a turned and scaled piece takes on the floor. */
export function gothicHalf(id:GothicFurnitureId,p:Pick<GothicPose,'yaw'|'scale'>):{x:number;z:number}{
 const {width,depth}=GOTHIC_FURNITURE[id],c=Math.abs(Math.cos(p.yaw)),s=Math.abs(Math.sin(p.yaw));
 return {x:(c*width+s*depth)*p.scale/2,z:(s*width+c*depth)*p.scale/2};
}
