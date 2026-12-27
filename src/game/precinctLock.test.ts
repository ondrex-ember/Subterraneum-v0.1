import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HOME_DOORS,LADDER,MAIN_GATE,PLAN,POSTERN,RESERVE,SCRUB,SITES,WALLS,createPrecinct,enclosed,woodland} from './precinctData';
import {HOME_POS,WING,createMonasteryFloor} from './monasteryData';
import {createInitialFloors} from './dungeonData';

/** THE LOCK. The core map was fixed on 27 December 2026 (docs/JADRO-MAPY.md). When this test fails, something has moved
 * that other buildings, drawings and stories stand on: put it back. Only the author's explicit decision changes the core. */
const core=JSON.parse(readFileSync(new URL('../../docs/jadro-mapy.json',import.meta.url),'utf8'));
const why=(id:string)=>`${id}: jádro mapy je uzamčené, viz docs/JADRO-MAPY.md`;

test('Core map: every place stands where it was fixed, in its full size',()=>{
 assert.equal(core.frozen,'2026-12-27');assert.ok(core.places.length>=48);
 for(const p of core.places){const s=SITES.find(q=>q.id===p.id);assert.ok(s,why(p.id));assert.deepEqual([s.x,s.y,s.w,s.h,s.more??null],[p.x,p.y,p.w,p.h,p.more??null],why(p.id));}
 for(const s of SITES)assert.ok(core.places.some((p:any)=>p.id===s.id),`${s.id} chybí v docs/jadro-mapy.json, spusť npx tsx qa/mapa.mts`);
 assert.deepEqual([PLAN,WALLS,RESERVE,SCRUB],[core.bounds,core.walls,core.reserve,core.anchors.scrub],why('hranice a zdi'));
 assert.deepEqual([POSTERN,JSON.parse(JSON.stringify(MAIN_GATE))],[core.anchors.postern,core.anchors.mainGate],why('brány'));
 assert.deepEqual(HOME_DOORS.map(d=>[d.inside,d.floor,d.door]),core.doors.map((d:any)=>[d.inside,d.floor,d.door]),why('dveře'));
});
test('Core map: places do not overlap; only the pens stand inside the fence of the farmyard',()=>{
 const taken=new Map<string,string>();
 for(const s of SITES)for(const [a,b,w,h] of [[s.x,s.y,s.w,s.h],...(s.more??[])])for(let y=b;y<b+h;y++)for(let x=a;x<a+w;x++){const k=x+','+y,o=taken.get(k);assert.ok(!o||o==='dvur',`${s.id} leží přes ${o} na ${k}`);taken.set(k,s.id);assert.ok(!woodland(x,y),`${s.id} leží v lese`);}
 for(let y=RESERVE.y;y<RESERVE.y+RESERVE.h;y++)for(let x=RESERVE.x;x<RESERVE.x+RESERVE.w;x++)assert.ok(enclosed(x,y));
});
test('Core map: cellars, crypt and rooms lie exactly under and over each other',()=>{
 const f=createInitialFloors(1465),find=(id:number,kind:string)=>{for(const [y,row] of f[id].tiles.entries())for(const [x,t] of row.entries())if(t.kind===kind)return {x,y};throw new Error(kind);};
 const d1={dx:HOME_POS.hatch.x-HOME_POS.cellar.x,dy:HOME_POS.hatch.y-HOME_POS.cellar.y};assert.deepEqual(d1,core.underground.patro1);
 const up=find(1,'hatch_up'),down=find(1,'stairs_down'),crypt=find(2,'stairs_up'),hatch=find(0,'hatch_down');
 assert.deepEqual({x:up.x+d1.dx,y:up.y+d1.dy},core.anchors.ladder,why('žebřík'));assert.deepEqual([LADDER.x,LADDER.y],[core.anchors.ladder.x,core.anchors.ladder.y]);
 assert.deepEqual({x:hatch.x+SCRUB.x,y:hatch.y+SCRUB.y},core.anchors.ladder,why('poklop v křovinách'));
 assert.deepEqual({dx:down.x+d1.dx-crypt.x,dy:down.y+d1.dy-crypt.y},core.underground.patro2,why('krypta'));
 assert.deepEqual([f[0].width,f[0].height],[9,8],'křoviny musí zůstat 9 × 8');
 const rooms=createMonasteryFloor();for(const d of HOME_DOORS)assert.equal(rooms.tiles[d.inside.y][d.inside.x].kind,'monastery_down');
 const wing=SITES.find(s=>s.id==='kridlo')!;assert.deepEqual([wing.x+WING.dx,wing.y+WING.dy],[WING.x0,0]);
});
test('Core map: forest and arboretum are never smaller than the maps they came from',()=>{
 let forest=0,arboretum=0;createPrecinct().tiles.forEach((r,j)=>r.forEach((t,i)=>{if(t.kind==='floor'){const w=woodland(i+PLAN.x0,j+PLAN.y0);if(w==='forest')forest++;if(w==='arboretum')arboretum++;}}));
 assert.ok(forest>=58&&arboretum>=56,`${forest}, ${arboretum}`);
});
