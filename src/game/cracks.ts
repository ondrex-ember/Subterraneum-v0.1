/** Cracks in the floor: walking stops at them, a jump clears them. They lie on the border of two
 * squares, so nobody ever has to stand in one, and only in front of places that nobody has to visit.
 * They are not stored in the saved game, so old saves have them too. */

export interface Crack{
  floor:number;
  x:number;
  y:number;
  /** The crack lies on the east or on the south border of the square x,y. */
  side:'E'|'S';
}

/** Half of the width, in squares. Less than FREE_PLAYER_RADIUS leaves free on both sides, so that a party in the middle of a square does not touch it. */
export const CRACK_HALF=.22;

export const CRACKS:readonly Crack[]=[
  // cellar: in front of abbot Bertold's inscription
  {floor:1,x:1,y:7,side:'E'},
  // well corridors: the dry niche above the water
  {floor:4,x:14,y:20,side:'S'},
  // well corridors: before the walled-up passage to the church
  {floor:4,x:8,y:19,side:'S'},
];

export const cracksOn=(floor:number):Crack[]=>CRACKS.filter(c=>c.floor===floor);

/** The two squares that a crack separates. */
export const crackSquares=(c:Crack):[{x:number;y:number},{x:number;y:number}]=>
  [{x:c.x,y:c.y},c.side==='E'?{x:c.x+1,y:c.y}:{x:c.x,y:c.y+1}];

/** The crack on the border between two neighbouring squares. */
export function crackBetween(floor:number,a:{x:number;y:number},b:{x:number;y:number}):Crack|null{
  return CRACKS.find(c=>{
    if(c.floor!==floor)return false;
    const [p,q]=crackSquares(c);
    return p.x===a.x&&p.y===a.y&&q.x===b.x&&q.y===b.y||p.x===b.x&&p.y===b.y&&q.x===a.x&&q.y===a.y;
  })??null;
}

/** How far a body of this radius, standing at x,y in square units, reaches into a crack; 0 when clear of all. */
export function crackDepth(floor:number,x:number,y:number,radius:number):number{
  let depth=0;
  for(const c of CRACKS){
    if(c.floor!==floor)continue;
    const east=c.side==='E';
    const along=east?y-c.y:x-c.x;
    if(along<0||along>1)continue;
    const off=Math.abs(east?x-(c.x+1):y-(c.y+1));
    depth=Math.max(depth,CRACK_HALF+radius-off);
  }
  return Math.max(0,depth);
}

/** A step is stopped when it would go deeper into a crack. Getting out of one is always allowed. */
export const intoCrack=(floor:number,fromX:number,fromY:number,toX:number,toY:number,radius:number):boolean=>{
  const to=crackDepth(floor,toX,toY,radius);
  return to>1e-9&&to>crackDepth(floor,fromX,fromY,radius)+1e-9;
};

export const JUMP_REACH=1.15,JUMP_MAX=1.75,JUMP_SEC=.5,JUMP_HEIGHT=.5,JUMP_REST_SEC=.3;

/** How far a jump carries. Past a crack when it can get there, short of it when it cannot, never into it.
 * `wall` says where the body cannot be, `crack` where it may pass over but not land. */
export function jumpLength(x:number,y:number,dx:number,dy:number,wall:(x:number,y:number)=>boolean,crack:(x:number,y:number)=>boolean):number{
  const STEP=.04;
  let free=0;
  while(free+STEP<=JUMP_MAX+1e-9&&!wall(x+dx*(free+STEP),y+dy*(free+STEP)))free+=STEP;
  const lands=(d:number)=>!crack(x+dx*d,y+dy*d);
  const want=Math.min(JUMP_REACH,free);
  if(lands(want))return want;
  for(let d=want+STEP;d<=free+1e-9;d+=STEP)if(lands(d))return d;
  for(let d=want-STEP;d>0;d-=STEP)if(lands(d))return d;
  return 0;
}

/** The crack right in front of a party that looks along the grid (0 north, 1 east, 2 south, 3 west). */
export function crackAhead(s:{floor:number;x:number;y:number;dir:number}):Crack|null{
  const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][s.dir];
  return crackBetween(s.floor,s,{x:s.x+dx,y:s.y+dy});
}
