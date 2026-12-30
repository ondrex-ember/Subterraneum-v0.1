import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,extinguishTorch,moveParty,relightTorch,useBandageOutOfCombat} from './engine';
import {acNote,CALM_BANDAGE,CALM_DARK_STEP,CALM_NEW_TORCH,calmName,calmNow,effectiveAc} from './calmHelp';

/** A party standing in a cellar with a burning torch. */
const cellar=()=>{const s=createInitialGameState(1465,true);s.floor=1;s.mode='playing';s.calm=50;s.torchFuel=70;s.bag.torch_resin=2;s.bag.bandage=2;return s;};

test('the card says what a new and a relit torch give, and the engine agrees',()=>{
 let s=cellar();
 s=extinguishTorch(s);
 const relit=relightTorch(s);
 assert.equal(relit.torchFuel,70);assert.equal(relit.calm,50);
 const fresh=relightTorch(s,'torch_resin');
 assert.equal(fresh.torchFuel,100);assert.equal(fresh.calm,50+CALM_NEW_TORCH);
 assert.equal(fresh.torchReserve,undefined);assert.equal(fresh.bag.torch_resin,1);
});

/** One step from the cellar stairs in whatever direction is open. */
const step=(s:ReturnType<typeof cellar>)=>{
 const at=s.floors[1].entryFromAbove??s.floors[1].entryFromBelow!;s.x=at.x;s.y=at.y;
 for(const dir of [0,1,2,3] as const){const r=moveParty({...s,dir},'forward').state;if(r.x!==s.x||r.y!==s.y)return r;}
 throw new Error('No open step from the cellar entry');
};

test('a step in the dark and a bandage change Calm by the stated amounts',()=>{
 const dark=extinguishTorch(cellar());
 assert.equal(step(dark).calm,50-CALM_DARK_STEP);
 assert.equal(useBandageOutOfCombat(dark).calm,50+CALM_BANDAGE);
});

test('the card shows the armour the foes roll against',()=>{
 const s=cellar(),m=s.party.havel;
 assert.equal(effectiveAc(s,m),m.ac);assert.equal(acNote(s,m),'');assert.equal(calmNow(50),'Teď bez postihu.');
 s.calm=0;
 assert.equal(effectiveAc(s,m),m.ac-2);assert.equal(acNote(s,m),`${m.ac} − 2 Panika`);
 assert.equal(calmName(0),'Panika');assert.match(calmNow(0),/AC −2 · útok −2 · záchranné hody −2 · nevýhoda/);
});
