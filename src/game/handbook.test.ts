/** The basics in the Journal say what the rules really do. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {HANDBOOK,handbook} from './handbook';
import {CABINET_STOCK} from './cabinets';
import {CHOPPING_TOOLS,LOG_YIELD,WOOD_REGROWS} from './woodcutting';
import {createInitialGameState} from './engine';
import {createPrecinct} from './precinctData';
import {silvaAsset} from './silvaData';

const text=(id:string)=>HANDBOOK.find(p=>p.id===id)!.lines.join(' ');

test('every page has its own id and something to say',()=>{
 assert.equal(new Set(HANDBOOK.map(p=>p.id)).size,HANDBOOK.length);
 for(const p of HANDBOOK){assert.ok(p.title);assert.ok(p.lines.length);}
});
test('what the texts promise is so: the axe in the cabinet, the wood in the forest, the flint in the bag',()=>{
 assert.ok(CABINET_STOCK.armory.includes('axe'));assert.ok(CHOPPING_TOOLS.includes('axe'));
 assert.equal(createInitialGameState(1465,true).bag.flint_steel,1);
 assert.ok(text('wood').includes(`${LOG_YIELD} polen`)&&text('wood').includes(`${WOOD_REGROWS} krocích`));
 const families=createPrecinct().tiles.flat().map(t=>silvaAsset(t.silva?.asset)?.family);
 assert.ok(families.filter(f=>f==='log').length>=2,'two trunks fill a stove');assert.ok(families.includes('fungi'),'tinder');
});
test('the public edition leaves out pages about closed places',()=>{
 assert.equal(handbook(false).length,HANDBOOK.length);
 assert.deepEqual(handbook(true).map(p=>p.id),['controls','light','bag','water','save']);
});
