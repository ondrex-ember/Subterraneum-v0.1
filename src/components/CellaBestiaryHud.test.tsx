import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MuscaHud,type MuscaSnapshot} from './MuscaHud';
import {AraneaHud,type AraneaSnapshot} from './AraneaHud';
import {cellaBestiaryTheme} from './cellaBestiaryScope';
import {MONASTERY_FLOOR} from '../game/monasteryData';
import {CELLA_FLY_ID} from '../game/cellaFly';
import {CELLA_SPIDER_ID} from '../game/cellaSpider';

const noop=()=>{};
const musca=(extra:Partial<MuscaSnapshot>={})=>renderToStaticMarkup(<MuscaHud hud={{left:23.2,altitude:2.43,hp:8,maxHp:10,heading:'V',surface:'air',cellaTheme:true,...extra}} onReturn={noop} onAltitude={noop} onSnap={noop}/>);
const aranea=(extra:Partial<AraneaSnapshot>={})=>renderToStaticMarkup(<AraneaHud hud={{form:'young',left:24,hp:7,maxHp:8,heading:'S',surface:'floor',cellaTheme:true,level:1,web:false,tremors:[],...extra}} onReturn={noop} onSnap={noop} onThread={noop} onMorph={noop} onWeb={noop}/>);
const button=(html:string,action:string)=>html.match(new RegExp('<button[^>]*data-action="'+action+'"[^>]*>.*?</button>'))?.[0]??'';

test('Bestiarium selected only for reserved Cella hosts, not other floors or same-species enemies',()=>{
 const f=MONASTERY_FLOOR,fly={floor:f,id:CELLA_FLY_ID,sprite:'giant_fly' as const},spider={floor:f,id:CELLA_SPIDER_ID,sprite:'spiderling' as const};
 assert.equal(cellaBestiaryTheme(f,fly,'fly'),true);
 assert.equal(cellaBestiaryTheme(f,spider,'spider'),true);
 for(const host of [fly,spider]){
  const species=host.id===CELLA_FLY_ID?'fly':'spider';
  assert.equal(cellaBestiaryTheme(f,{...host,id:'hostile'},species),false);
  assert.equal(cellaBestiaryTheme(2,host,species),false);
  assert.equal(cellaBestiaryTheme(f,{...host,floor:2},species),false);
  assert.equal(cellaBestiaryTheme(f,host,species==='fly'?'spider':'fly'),false);
 }
 assert.equal(cellaBestiaryTheme(f,undefined,'fly'),false);
});
test('Musca reads actual time, life, signal and height; snap disables elevation for every attached surface',()=>{
 const html=musca({warning:'vlevo'});
 assert.match(html,/MUSCA CAVERNALIS/);assert.match(html,/24 s/);assert.match(html,/8\/10/);assert.match(html,/2\.43 m/);assert.match(html,/vlevo/);
 assert.ok(button(html,'up'));assert.doesNotMatch(button(html,'up'),/disabled/);
 for(const surface of ['floor','wall','ceiling'] as const){
  const snapped=musca({surface});
  assert.match(button(snapped,'up'),/disabled/);assert.match(button(snapped,'down'),/disabled/);
  assert.match(button(snapped,'snap'),/Odpoutat/);assert.match(button(snapped,'snap'),/aria-pressed="true"/);
 }
 assert.match(button(html,'return'),/Návrat/);
 assert.doesNotMatch(musca({cellaTheme:false}),/cella-bestiary-hud/);
});
test('an endless flight shows no clock, in either dress',()=>{
 const html=musca({left:Infinity});
 assert.match(html,/∞/);assert.match(html,/Bez časového limitu/);assert.doesNotMatch(html,/Infinity/);
 const plain=musca({left:Infinity,cellaTheme:false});
 assert.match(plain,/∞/);assert.doesNotMatch(plain,/Infinity/);
});
test('Aranea retains thread, degree and used-web conditions; real tremor directions are rendered',()=>{
 const young=aranea();assert.equal(button(young,'morph'),'');assert.equal(button(young,'web'),'');assert.equal(button(young,'up'),'');
 const floor=aranea({level:2});assert.match(button(floor,'morph'),/Matka/);
 const wall=aranea({level:2,surface:'wall',tremors:[{angle:1.5,near:.6}]});
 assert.match(button(wall,'morph'),/disabled/);assert.match(button(wall,'snap'),/Po vlákně/);assert.match(wall,/vpravo/);
 const thread=aranea({level:2,surface:'thread'});assert.match(button(thread,'up'),/Vytáhnout/);assert.match(button(thread,'down'),/Spustit/);assert.match(button(thread,'snap'),/Seskočit/);assert.equal(button(thread,'morph'),'');
 const mother=aranea({form:'mother',level:2,web:true});assert.match(mother,/ARANEA MATER/);assert.match(button(mother,'web'),/disabled/);assert.match(mother,/Použita/);
 assert.doesNotMatch(button(aranea({form:'mother',level:2}),'web'),/disabled/);
 assert.doesNotMatch(aranea({cellaTheme:false}),/cella-bestiary-hud/);
});
test('Responsive style belongs to Cella only and leaves non-button scene and touch movement open',()=>{
 const css=readFileSync(new URL('./CellaBestiaryHud.css',import.meta.url),'utf8');
 assert.match(css,/data-cella-bestiary="true"/);assert.match(css,/container-type:size/);assert.match(css,/pointer-events:none/);assert.match(css,/min-height:44px/);
 for(const asset of ['arch','medallion','timer','plaque'])assert.match(css,new RegExp(asset+'\\.webp'));
});
