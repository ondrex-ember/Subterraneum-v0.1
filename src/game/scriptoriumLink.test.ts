import test from 'node:test';
import assert from 'node:assert/strict';
import {trustedScriptoriumOrigin,startResultHandover,readLinkedExpedition,parseLinkedExpedition} from './scriptoriumLink';
import {RESULTS_KEY} from './saveState';
test('the allowed parent is a canonical exact origin, not a suffix, credentials or missing referrer',()=>{
 assert.equal(trustedScriptoriumOrigin('https://myscriptorium.cz/scriptorium/?x=1'),'https://myscriptorium.cz');
 assert.equal(trustedScriptoriumOrigin('https://www.myscriptorium.cz/'),'https://www.myscriptorium.cz');
 assert.equal(trustedScriptoriumOrigin('http://localhost:5173/foo'),'http://localhost:5173');
 for(const bad of ['', 'null','about:blank','https://myscriptorium.cz.evil.example','https://evil.example/?x=myscriptorium.cz','http://myscriptorium.cz','https://evil@myscriptorium.cz','https://myscriptorium.cz:4000'])assert.equal(trustedScriptoriumOrigin(bad),null,bad);
});
test('the existing linked launch preserves found items and equipped gear',()=>{
 const launch=parseLinkedExpedition('?expedition=exp-123456&seed=2&mercenary=hanus&found=pavise,mail_shirt&gear=pavise');
 assert.ok(launch);assert.deepEqual(launch.launch.gear,['pavise']);assert.ok(launch.launch.found?.includes('mail_shirt'));
});
test('handover never uses wildcard; only exact parent and matching ticket can stop retries',()=>{
 const sent:{payload:unknown;origin:string}[]=[],parent={postMessage:(payload:unknown,origin:string)=>sent.push({payload,origin})};
 let poll=()=>{},listener=(e:unknown)=>{},stopped=false;
 const result={schema:'subterra-expedition-result/1',expeditionId:'exp-123456'};
 (globalThis as any).document={referrer:'https://myscriptorium.cz/scriptorium/'};
 (globalThis as any).window={parent,location:{search:'?expedition=exp-123456&seed=2&mercenary=hanus'},
  localStorage:{getItem:(k:string)=>k===RESULTS_KEY?JSON.stringify([result]):null},
  setInterval:(f:()=>void)=>{poll=f;return 7;},clearInterval:(id:number)=>{assert.equal(id,7);stopped=true;},
  addEventListener:(_:string,f:(e:unknown)=>void)=>{listener=f;},removeEventListener:()=>{},
 };
 try{
  assert.ok(readLinkedExpedition());const stop=startResultHandover('exp-123456');poll();assert.deepEqual(sent,[{payload:{type:'subterraneum:result',result},origin:'https://myscriptorium.cz'}]);
  const ack={type:'subterraneum:ack',expeditionId:'exp-123456'};
  listener({source:parent,origin:'https://www.myscriptorium.cz',data:ack});poll();assert.equal(sent.length,2);
  listener({source:{},origin:'https://myscriptorium.cz',data:ack});poll();assert.equal(sent.length,3);
  listener({source:parent,origin:'https://myscriptorium.cz',data:{...ack,expeditionId:'wrong'}});poll();assert.equal(sent.length,4);
  listener({source:parent,origin:'https://myscriptorium.cz',data:ack});poll();assert.equal(sent.length,4);
  stop();assert.ok(stopped);
  (globalThis as any).document.referrer='';assert.ok(readLinkedExpedition());const old=poll;startResultHandover('exp-123456');assert.equal(poll,old);
 }finally{delete (globalThis as any).window;delete (globalThis as any).document;}
});
