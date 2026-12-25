import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateChunk,getPortal,isEdgeOpen} from './generateChunk';
import {CHUNK,chunkOf,localOf,tileIndex,DIRS,edgeTile,opposite,VECTORS,caveChunk} from './coords';
import {CAVE_EDGES,CAVE_ENTRY,CAVE_RETURN} from './caveData';
const N=CHUNK;
const open=(chunk:ReturnType<typeof generateChunk>,x:number,y:number)=>chunk.tiles[tileIndex(x,y)].kind!=='wall';
function checkChunk(c:ReturnType<typeof generateChunk>,seed:number,version=1){
 const cells=c.tiles.map((t,i)=>t.kind!=='wall'?i:-1).filter(i=>i>=0);
 assert.ok(cells.length>0);
 const q=[cells[0]],seen=new Set(q);
 for(let i=0;i<q.length;i++){const j=q[i];for(const [dx,dy] of VECTORS){const x=j%N+dx,y=(j/N|0)+dy,k=tileIndex(x,y);if(x>=0&&y>=0&&x<N&&y<N&&!seen.has(k)&&open(c,x,y)){seen.add(k);q.push(k);}}}
 assert.equal(seen.size,cells.length,`disconnected ${c.cx},${c.cy}`);
 for(const d of DIRS){
  const center=getPortal(seed,version,c.cx,c.cy,d);
  assert.equal(center,getPortal(seed,version,c.cx+VECTORS[d][0],c.cy+VECTORS[d][1],opposite(d)));
  for(let p=0;p<N;p++){const [x,y]=edgeTile(d,p);assert.equal(open(c,x,y),center>=0&&Math.abs(center-p)<=1,`portal ${c.cx},${c.cy} ${d} ${p}`);}
 }
 if(!caveChunk(c.cx,c.cy))assert.ok(cells.length>=103&&cells.length<=153,`density ${c.cx},${c.cy}: ${cells.length}`);
 return cells.length;
}
test('negative tile address and shared edges',()=>{
 for(const [x,c,l] of [[-1,-1,15],[-16,-1,0],[-17,-2,15],[0,0,0],[16,1,0]]){assert.equal(chunkOf(x),c);assert.equal(localOf(x),l);}
 assert.equal(tileIndex(15,15),255);
});
test('order independence, version pin and distinct seeds',()=>{
 const first=generateChunk(386,1,-7,8);
 generateChunk(35,1,1,0);generateChunk(386,1,1,-4);generateChunk(386,1,-30,90);
 assert.deepEqual(generateChunk(386,1,-7,8),first);
 assert.notDeepEqual(generateChunk(987,1,-7,8).tiles,first.tiles);
 assert.throws(()=>generateChunk(386,3,-7,8),/Unsupported/);
 assert.ok(Object.isFrozen(first.tiles[0]));
});
test('10,000 chunks: seams, complete connectivity, target density and authored boundary contracts',()=>{
 let count=0,total=0;
 // 10 seeds x 1000 distinct signed coordinates, adjacent seam checks on real generated tiles.
 for(let k=0;k<10;k++){
  const seed=1465+k*991,rows:ReturnType<typeof generateChunk>[][]=[];
  for(let y=-10;y<10;y++){
   const row:ReturnType<typeof generateChunk>[]=[];
   for(let x=-25;x<25;x++){
    const c=generateChunk(seed,1,x,y);total+=checkChunk(c,seed);count++;
    for(const [neighbor,d] of [[row.at(-1),3],[rows.at(-1)?.[x+25],0]] as const)if(neighbor){
     for(let p=0;p<N;p++){const a=edgeTile(d,p),b=edgeTile(opposite(d),p);assert.equal(open(c,...a),open(neighbor,...b),`seam ${x},${y} ${d}`);}
    }row.push(c);
   }
   rows.push(row);
  }
 }
 assert.equal(count,10000);console.log(`Validated ${count} chunks, average passable ratio ${(total/count/256*100).toFixed(2)}%`);
});
test('authored cave has exactly three external open edges; entry and return are open',()=>{
 let external=0;
 for(let cy=0;cy<2;cy++)for(let cx=0;cx<2;cx++){
  const c=generateChunk(1,1,cx,cy);checkChunk(c,1);
  assert.deepEqual(c,generateChunk(999,1,cx,cy));
  for(const d of DIRS){const [dx,dy]=VECTORS[d];if(!caveChunk(cx+dx,cy+dy)&&isEdgeOpen(cx,cy,d))external++;}
 }
 assert.equal(external,3);assert.equal(Object.keys(CAVE_EDGES).length,7);
 for(const p of [CAVE_ENTRY,CAVE_RETURN])assert.notEqual(generateChunk(1,1,chunkOf(p.x),chunkOf(p.y)).tiles[tileIndex(localOf(p.x),localOf(p.y))].kind,'wall');
});

test('version 2: 10,000 chunks with identical portal edges, connected topology and 40–60% density',()=>{
 let count=0,total=0;
 for(let k=0;k<10;k++){
  const seed=1465+k*991,rows:ReturnType<typeof generateChunk>[][]=[];
  for(let y=-10;y<10;y++){
   const row:ReturnType<typeof generateChunk>[]=[];
   for(let x=-25;x<25;x++){
    const c=generateChunk(seed,2,x,y);total+=checkChunk(c,seed,2);count++;
    for(const [neighbor,d] of [[row.at(-1),3],[rows.at(-1)?.[x+25],0]] as const)if(neighbor)for(let p=0;p<N;p++)assert.equal(open(c,...edgeTile(d,p)),open(neighbor,...edgeTile(opposite(d),p)));
    row.push(c);
   }rows.push(row);
  }
 }
 assert.equal(count,10000);console.log(`V2 validated ${count} chunks, average passable ratio ${(total/count/256*100).toFixed(2)}%`);
});
