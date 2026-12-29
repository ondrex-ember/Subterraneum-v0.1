import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LINE_MAX,NPC_LINES,pickLine,type Line,type Occasion} from './speech';

/** The guard of the golden source (docs/HLASKY-NPC.md): a new line must pass it. */
const ranges=[...readFileSync(new URL('../index.css',import.meta.url),'utf8').matchAll(/@font-face\{font-family:'Grenze Gotisch'[^}]*unicode-range:([^;}]+)/g)]
 .flatMap(m=>m[1].split(',').map(r=>{const [from,to]=r.trim().slice(2).split('-').map(n=>parseInt(n,16));return [from,to??from];}));

test('every line fits a narrow scroll and the shipped script has all its letters',()=>{
 assert.ok(ranges.length>5,'the font is declared');
 for(const [occasion,lines] of Object.entries(NPC_LINES))for(const {text} of lines){
  assert.ok(text.length<=LINE_MAX,`${occasion}: „${text}“ has ${text.length} signs`);
  assert.doesNotMatch(text,/[„“"]/,'the scroll carries the words bare, the chronicle adds the quotes');
  for(const ch of text)assert.ok(ranges.some(([a,b])=>ch.codePointAt(0)!>=a&&ch.codePointAt(0)!<=b),`no letter ${ch} in the script`);
 }
});

test('every occasion has something to say in the open too, and a vault line is kept underground',()=>{
 for(const occasion of Object.keys(NPC_LINES) as Occasion[]){
  const lines=NPC_LINES[occasion] as readonly Line[];
  assert.ok(lines.some(l=>!l.vault),occasion);
  for(let roll=0;roll<12;roll++){
   assert.ok(!lines.find(l=>l.text===pickLine(occasion,false,roll))!.vault);
   assert.ok(lines.some(l=>l.text===pickLine(occasion,true,roll)));
  }
 }
});
