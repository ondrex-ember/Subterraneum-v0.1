/** The churchyard square by square, counted from its north-west corner: 31 by 14. Plain numbers, no drawing.
 * The outer ring is its low wall with one gate to the north; the chapel and the graves stand on squares of their own,
 * the rest is walked. */
export const CEMETERY_SIZE={w:31,h:14} as const;
/** The gate, two squares of the north wall. */
export const CEMETERY_GATE=[14,15] as const;
/** The ossuary chapel, door to the north. */
export const CHAPEL={col:14,row:6,w:2,h:3} as const;
/** Alleys: from the gate to the chapel, the long one before it and two across. */
export const ALLEYS={gate:{cols:CEMETERY_GATE,toRow:5},row:5,cols:[7,22]} as const;
export const GRAVE_ROWS=[2,4,7,9,11] as const;
export const GRAVE_COLS=[2,4,6,9,11,18,20,23,25,27] as const;

export type CemeterySquare='wall'|'chapel'|'grave'|'path'|'grass';
export function cemeterySquare(col:number,row:number):CemeterySquare{
 const gate=(CEMETERY_GATE as readonly number[]).includes(col);
 if(row===0&&gate)return 'path';
 if(col===0||row===0||col===CEMETERY_SIZE.w-1||row===CEMETERY_SIZE.h-1)return 'wall';
 if(col>=CHAPEL.col&&col<CHAPEL.col+CHAPEL.w&&row>=CHAPEL.row&&row<CHAPEL.row+CHAPEL.h)return 'chapel';
 if((GRAVE_ROWS as readonly number[]).includes(row)&&(GRAVE_COLS as readonly number[]).includes(col))return 'grave';
 return row===ALLEYS.row||(ALLEYS.cols as readonly number[]).includes(col)||gate&&row<=ALLEYS.gate.toRow?'path':'grass';
}

/** Birches and the high cross stand where four squares meet, so a walk from middle to middle passes them by.
 * `col`, `row` name the square south-east of that corner. */
export const BIRCHES:readonly (readonly [number,number])[]=[[4,6],[11,11],[20,6],[27,9],[9,2],[24,13],[2,9]];
export const HIGH_CROSS=[18,7] as const;

/** What a body cannot walk through on open squares; `ox`, `oz` are the north-west corner in metres, `s` a square. */
export const cemeteryPosts=(ox:number,oz:number,s:number)=>{
 const post=([col,row]:readonly [number,number],half:number,top:number)=>({x0:ox+col*s-half,x1:ox+col*s+half,z0:oz+row*s-half,z1:oz+row*s+half,top});
 return [...BIRCHES.map(b=>post(b,.25,8)),post(HIGH_CROSS,.35,4)];
};
