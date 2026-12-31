import {CELLA_FLY_ID} from './cellaFly';
import {CELLA_SPIDER_ID,isCellaFriend} from './cellaSpider';
import {bondedCat,hasGift,type CatBond,type CatLevel} from './catBond';
import {computeDamageAgainstEnemy} from './dndRules';
import {appendLog,checkMoraleAfterPlayerAttack,cloneState,grantEnemyResolutionRewards,pushFx,resolveRollFn,setEnemyCondition,type RollFn} from './engine';
import {isCaged} from './enemyCrates';
import {normalizeAngle} from './freeLook';
import {hasTileLineOfSight,staggerRuntimeEnemy,type RealtimeCombatRuntime,type RealtimeEnemyActor} from './realtimeCombat';
import {tileAt} from './world/worldStore';
import {catFinds,scoutRings,takeForPocket} from './catWays';
import {itemName} from './itemCatalog';
import type {DungeonEnemy,GameState} from './types';

/** What Felis does in the real-time fight. Two halves: her own clock and body (CatRuntime, never saved) and pure
 * changes of the game state (resolveCat…). The turn-based mode knows nothing of it. All numbers are here, to be tuned. */
export type CatPowerId='eyes'|'roar'|'still'|'scout'|'glow'|'giant'|'become';
export interface CatPower {level:CatLevel;label:string;cooldown:number;seconds:number;once?:'giant'|'glow';hint:string}
export const CAT_POWERS:Readonly<Record<CatPowerId,CatPower>>={
 eyes:{level:2,label:'Vyškrábat oči',cooldown:25,seconds:4,hint:'Skočí po očích. 4 s slepoty, Havlova rána do slepého platí víc.'},
 roar:{level:3,label:'Zařvat',cooldown:30,seconds:4,hint:'Přeruší všechny nápřahy do 2 polí a na 4 s vyděsí.'},
 giant:{level:3,label:'Velká kočka',cooldown:0,seconds:12,once:'giant',hint:'Drž [8]. Na 12 s zahradí chodbu a jednoho vezme na sebe. Jednou za výpravu.'},
 still:{level:4,label:'Ochromit',cooldown:35,seconds:2.5,hint:'Podívá se mu do očí a on 2,5 s stojí. Přízrak a strážce jen zpomalí.'},
 scout:{level:4,label:'Na zvědy',cooldown:60,seconds:20,hint:'Na 20 s zmizí, projde i mřížemi a zakreslí do mapy, co viděla.'},
 glow:{level:5,label:'Žhnoucí oči',cooldown:0,seconds:6,once:'glow',hint:'6 s svítí bez pochodně a nemrtvé pálí. Jednou za výpravu.'},
 become:{level:5,label:'Převtělit se',cooldown:90,seconds:20,hint:'20 s jsi ona. Tvoje tělo zatím stojí, kde stálo.'},
};
/** Damage is one die of three and half her level, rounded up. Measured share of all damage: about 5 to 20 %, more only when the glow meets a lone ghost. */
export const CAT_SWIPE={die:3,every:4,reach:1.9,seconds:.62};
/** Standing still from the second level on, the party is noticed this many tiles later. */
export const CAT_STEALTH=1;
export const ROAR_RADIUS=2,EYES_RANGE=3.2,GLOW_RANGE=4,WARN_RANGE=5;
/** She takes a step every this many seconds and turns back at SCOUT_REACH tiles. */
const SCOUT_STEP=.75;export const SCOUT_REACH=14;
/** Beyond this angle from the view she warns. */
const BLIND_SIDE=.95;

export interface CatAct {kind:Exclude<CatPowerId,'become'>|'swipe';t:number;seconds:number;x:number;y:number;fromX:number;fromY:number;enemyId?:string}
export interface CatRuntime {
 key:string;
 cooldown:Record<CatPowerId,number>;
 swipe:number;
 act:CatAct|null;
 /** Somebody hunts the party from where it does not look; the angle is relative to the view, right is positive. */
 warn:{enemyId:string;angle:number}|null;
 hissed:Map<string,number>;
 still:number;lastX:number;lastY:number;
 scouted:number;
 /** Ids of rats that have met her, and the gas she has already smelled. */
 known:Set<string>;
}
export const createCatRuntime=():CatRuntime=>({key:'',cooldown:{eyes:0,roar:0,still:0,scout:0,glow:0,giant:0,become:0},swipe:0,act:null,warn:null,hissed:new Map(),still:0,lastX:0,lastY:0,scouted:0,known:new Set()});

export type CatEvent=
 |{kind:'swipe';enemyId:string}
 |{kind:'warn';enemyId:string}
 /** Her hair stands up before the firedamp, or a rat has seen her. */
 |{kind:'gas'}
 |{kind:'dread';enemyId:string}
 |{kind:'find'}
 |{kind:'scout';ring:number}
 |{kind:'end';power:CatAct['kind']};

/** Ghosts and the guardian have no eyes to scratch and no flesh to stop. */
export const isUncanny=(e:DungeonEnemy)=>e.sprite==='wraith'||e.sprite==='fire_guardian'||e.sprite==='stone_giant';
interface Foe {actor:RealtimeEnemyActor;enemy:DungeonEnemy;dist:number}
type Walk=(x:number,y:number)=>boolean;
function foesNear(rt:RealtimeCombatRuntime,s:GameState,px:number,py:number,range:number,walk:Walk):Foe[]{
 const out:Foe[]=[];
 for(const actor of rt.enemies.values()){
  const dist=Math.hypot(actor.wx-px,actor.wz-py);
  if(dist>range)continue;
  const enemy=s.enemies.find(e=>e.id===actor.id&&!e.defeated&&e.floor===s.floor);
  if(enemy&&!isCellaFriend(enemy)&&!isCaged(s,enemy)&&hasTileLineOfSight(px,py,actor.wx,actor.wz,walk))out.push({actor,enemy,dist});
 }
 return out.sort((a,b)=>a.dist-b.dist);
}
const hunts=(f:Foe)=>!['idle','fleeing','surrendering'].includes(f.actor.aiState);
const knows=(b:CatBond,id:CatPowerId)=>b.level>=CAT_POWERS[id].level;
/** Her gifts change the numbers of her powers. */
export const powerCooldown=(b:CatBond,id:CatPowerId)=>id==='eyes'&&hasGift(b,'eyes18')?18:CAT_POWERS[id].cooldown;
export const powerSeconds=(b:CatBond,id:CatPowerId)=>id==='giant'&&hasGift(b,'giant16')?16:id==='still'&&hasGift(b,'still35')?3.5:CAT_POWERS[id].seconds;
const roarRadius=(b:CatBond)=>ROAR_RADIUS+(hasGift(b,'roar3')?1:0);
const spent=(b:CatBond,id:CatPowerId)=>!!CAT_POWERS[id].once&&!!b.trip[CAT_POWERS[id].once!];

export interface CatOffer {id:CatPowerId;label:string;cooldown:number;ready:boolean;hint:string;why?:string}
/** A scratch she started on her own gives way to a wish. */
const busy=(cat:CatRuntime)=>!!cat.act&&cat.act.kind!=='swipe';
const offer=(cat:CatRuntime,id:CatPowerId,why?:string):CatOffer=>({id,label:CAT_POWERS[id].label,cooldown:cat.cooldown[id],ready:!why&&!busy(cat)&&cat.cooldown[id]<=.05,hint:CAT_POWERS[id].hint,...(why&&{why})});
/** What the button [8] would ask for now: the one power that fits the moment, and what holding it adds. */
export function offerCat(cat:CatRuntime,rt:RealtimeCombatRuntime,s:GameState,px:number,py:number,walk:Walk):{tap:CatOffer|null;hold:CatOffer|null;become:CatOffer|null}{
 const b=bondedCat(s);
 if(!b||b.level<2||s.mode!=='playing')return {tap:null,hold:null,become:null};
 const near=foesNear(rt,s,px,py,GLOW_RANGE,walk).filter(f=>f.enemy.moraleState!=='surrendering'),focus=near.find(f=>f.actor.id===rt.focusedEnemyId&&f.dist<=EYES_RANGE);
 const fight=rt.combatActive,close=near.filter(f=>f.dist<=roarRadius(b)+f.actor.radius&&hunts(f)),free=(id:CatPowerId)=>knows(b,id)&&!spent(b,id)&&cat.cooldown[id]<=.05;
 const pick=():CatOffer|null=>{
  if(free('glow')&&fight&&(s.torchFuel<=0||near.some(f=>f.enemy.dnd.archetype==='undead')))return offer(cat,'glow');
  if(!fight)return knows(b,'scout')&&s.floor!==-1?offer(cat,'scout'):null;
  if(free('roar')&&(close.filter(f=>f.actor.aiState==='windup').length>0||close.length>1))return offer(cat,'roar');
  if(focus&&free('still')&&!focus.enemy.conditions.includes('blinded'))return offer(cat,'still');
  if(focus&&free('eyes')&&!isUncanny(focus.enemy)&&!focus.enemy.conditions.includes('blinded'))return offer(cat,'eyes');
  if(free('roar')&&close.length)return offer(cat,'roar');
  // Nothing fits: name what comes back first and say why it waits.
  const known=(['eyes','still','roar'] as CatPowerId[]).filter(id=>knows(b,id)).sort((x,y)=>cat.cooldown[x]-cat.cooldown[y])[0];
  return offer(cat,known,cat.cooldown[known]>.05?undefined:!focus?'Zamiř na nepřítele do 3 polí.':known==='eyes'&&isUncanny(focus.enemy)?'Tohle nemá oči.':'Teď ne.');
 };
 return {tap:pick(),hold:knows(b,'giant')&&!spent(b,'giant')?offer(cat,'giant',fight?undefined:'Jen v boji.'):null,
  become:knows(b,'become')?offer(cat,'become',fight?'V boji ne.':undefined):null};
}

/** The square ahead where the great cat can stand. Whoever is in it must have a free one behind him to be pushed to. */
export function giantSpot(rt:RealtimeCombatRuntime,s:GameState,px:number,py:number,yaw:number,walk:Walk):{x:number;y:number;pushed:RealtimeEnemyActor[];dx:number;dy:number}|null{
 const along=Math.abs(Math.cos(yaw))>=Math.abs(Math.sin(yaw)),dx=along?Math.sign(Math.cos(yaw)):0,dy=along?0:Math.sign(Math.sin(yaw)),x=Math.floor(px)+dx,y=Math.floor(py)+dy;
 if(!walk(x,y)||tileAt(s,s.floor,x,y)?.kind==='water')return null;
 const pushed=[...rt.enemies.values()].filter(a=>a.id!==CELLA_FLY_ID&&a.id!==CELLA_SPIDER_ID&&Math.abs(a.wx-x-.5)<.5+a.radius&&Math.abs(a.wz-y-.5)<.5+a.radius);
 return pushed.length&&!walk(x+dx,y+dy)?null:{x:x+.5,y:y+.5,pushed,dx,dy};
}
const heldBy=(b:CatBond,rt:RealtimeCombatRuntime,s:GameState,x:number,y:number,walk:Walk)=>foesNear(rt,s,x,y,2.8,walk).filter(hunts).slice(0,hasGift(b,'giant2')?2:1).map(f=>f.actor.id);
export interface CatOrder {id:CatPowerId;targets:string[]}
/** Starts what the offer promised: her body, her clock and what the simulation feels at once. The state changes in resolveCatPower. */
export function askCat(cat:CatRuntime,rt:RealtimeCombatRuntime,s:GameState,id:CatPowerId,px:number,py:number,yaw:number,walk:Walk):CatOrder|{why:string}|null{
 const b=bondedCat(s);
 if(!b||!knows(b,id)||spent(b,id)||busy(cat)||cat.cooldown[id]>.05||s.mode!=='playing')return null;
 const p={...CAT_POWERS[id],cooldown:powerCooldown(b,id),seconds:powerSeconds(b,id)},start=(x:number,y:number,seconds:number,enemyId?:string)=>{if(id!=='become')cat.act={kind:id,t:0,seconds,x,y,fromX:px,fromY:py,...(enemyId&&{enemyId})};cat.cooldown[id]=p.cooldown;};
 // A square ahead and a little to the left: nearer she would be under the lower edge of the view
 const c=Math.cos(yaw),n=Math.sin(yaw),ahead=()=>{const d=walk(Math.floor(px+c*1.2+n*.3),Math.floor(py+n*1.2-c*.3))?1.15:.75;return [px+c*d+n*.3,py+n*d-c*.3] as const;};
 if(id==='become'){start(px,py,p.seconds);return {id,targets:[]};}
 if(id==='giant'){
  const at=giantSpot(rt,s,px,py,yaw,walk);
  if(!at)return {why:'Nevejde se tam. Není kam ho odstrčit.'};
  // She grows and shoves them out of her square
  at.pushed.forEach((a,i)=>{const side=(i-(at.pushed.length-1)/2)*.3;a.wx=at.x+at.dx*(.52+a.radius)+at.dy*side;a.wz=at.y+at.dy*(.52+a.radius)+at.dx*side;a.windupProgress=0;if(hunts({actor:a} as Foe))a.aiState='chase';});
  start(at.x,at.y,p.seconds);rt.guard={x:at.x,y:at.y,held:heldBy(b,rt,s,at.x,at.y,walk)};
  return {id,targets:rt.guard.held};
 }
 if(id==='scout'){start(px,py,p.seconds);cat.scouted=0;return {id,targets:[]};}
 if(id==='roar'){
  const close=foesNear(rt,s,px,py,roarRadius(b)+.45,walk).filter(hunts);
  for(const f of close)if(f.actor.aiState==='windup'||f.actor.aiState==='orbit')staggerRuntimeEnemy(rt,f.actor.id,px,py,.9,0,walk);
  for(const f of close)f.actor.conditionTimers.frightened=Math.max(p.seconds,f.actor.conditionTimers.frightened??0);
  start(...ahead(),1.3);return {id,targets:close.map(f=>f.actor.id)};
 }
 if(id==='glow'){start(...ahead(),p.seconds);return {id,targets:foesNear(rt,s,px,py,GLOW_RANGE,walk).filter(f=>f.enemy.dnd.archetype==='undead').map(f=>f.actor.id)};}
 const f=foesNear(rt,s,px,py,EYES_RANGE,walk).find(o=>o.actor.id===rt.focusedEnemyId);
 if(!f)return null;
 if(id==='eyes'){
  if(isUncanny(f.enemy))return {why:'Tohle nemá oči.'};
  const both=[f,...(hasGift(b,'eyes2')?foesNear(rt,s,f.actor.wx,f.actor.wz,1.6,walk).filter(o=>o.actor.id!==f.actor.id&&!isUncanny(o.enemy)).slice(0,1):[])];
  for(const o of both)o.actor.conditionTimers.blinded=Math.max(p.seconds,o.actor.conditionTimers.blinded??0);
  start(f.actor.wx,f.actor.wz,.85,f.actor.id);
  return {id,targets:both.map(o=>o.actor.id)};
 }else{
  if(isUncanny(f.enemy)){f.actor.slowTimer=p.seconds*2;if(hasGift(b,'still_ghost'))staggerRuntimeEnemy(rt,f.actor.id,px,py,1.5,0,walk);}else staggerRuntimeEnemy(rt,f.actor.id,px,py,p.seconds,0,walk);
  start(...ahead(),1.5,f.actor.id);
 }
 return {id,targets:[f.actor.id]};
}

/** She brings what she has found once the party has walked this far, also counting the way home. */
export const FIND_STEPS=40;
const gasAhead=(s:GameState,px:number,py:number,yaw:number):string|null=>{
 const x=Math.floor(px),y=Math.floor(py);if(tileAt(s,s.floor,x,y)?.kind==='gas')return null;
 const along=Math.abs(Math.cos(yaw))>=Math.abs(Math.sin(yaw)),dx=along?Math.sign(Math.cos(yaw)):0,dy=along?0:Math.sign(Math.sin(yaw));
 for(let i=1;i<=2;i++){const t=tileAt(s,s.floor,x+dx*i,y+dy*i);if(t?.kind==='gas')return `gas:${s.floor}:${x+dx*i},${y+dy*i}`;if(!t||t.kind==='wall')return null;}
 return null;
};
/** Small things she does by her gifts. */
export function resolveCatGift(s:GameState,e:Extract<CatEvent,{kind:'gas'|'dread'|'find'}>):GameState{
 if(!bondedCat(s)||s.mode!=='playing')return s;
 const next=cloneState(s),b=next.catBond!;
 if(e.kind==='gas')appendLog(next,'warning',`${b.name} se naježila a couvla. Vpředu je zátuch.`);
 else if(e.kind==='dread'){const rat=foe(next,e.enemyId);if(!rat)return s;setEnemyCondition(rat,'frightened',2);appendLog(next,'combat',`${rat.name} uviděla kočku a rozmyslela si to.`);}
 else{
  b.trip.found=true;const item=hasGift(b,'herb')?{item:'bandage' as const,amount:1}:{item:'cave_stone' as const,amount:4};
  if(takeForPocket(next,[item]))appendLog(next,'loot',`${b.name} ti něco položila k nohám: ${itemName(item.item).toLocaleLowerCase('cs')}${item.amount>1?` ×${item.amount}`:''}. Čeká to v její kapse.`);
 }
 return next;
}

/** One frame of her own life at the party's side. Runs before the enemies move. */
export function stepCat(cat:CatRuntime,rt:RealtimeCombatRuntime,s:GameState,px:number,py:number,yaw:number,dt:number,walk:Walk,on:(e:CatEvent)=>void):void{
 const key=(s.expeditionId??s.seed)+':'+s.floor,b=bondedCat(s);
 if(!cat.key)cat.key=key;
 if(cat.key!==key||!b){
  if(cat.act)on({kind:'end',power:cat.act.kind});
  cat.key=key;cat.act=null;cat.warn=null;cat.hissed.clear();cat.known.clear();rt.guard=null;
 }
 rt.stealth=0;
 if(!b||s.mode!=='playing'||rt.tacticalPaused||dt<=0)return;
 for(const id of Object.keys(cat.cooldown) as CatPowerId[])cat.cooldown[id]=Math.max(0,cat.cooldown[id]-dt);
 cat.swipe=Math.max(0,cat.swipe-dt);
 cat.still=Math.hypot(px-cat.lastX,py-cat.lastY)<.004?cat.still+dt:0;cat.lastX=px;cat.lastY=py;
 if(b.level>=2&&cat.still>.4)rt.stealth=CAT_STEALTH;
 const act=cat.act;
 if(act){
  act.t+=dt;
  if(act.kind==='scout')while(cat.scouted<SCOUT_REACH&&act.t>=(cat.scouted+1)*SCOUT_STEP)on({kind:'scout',ring:++cat.scouted});
  if(act.kind==='giant'&&rt.guard?.held.some(id=>!rt.enemies.has(id)))rt.guard.held=heldBy(b,rt,s,act.x,act.y,walk);
  if(act.t>=act.seconds){cat.act=null;if(act.kind==='giant')rt.guard=null;on({kind:'end',power:act.kind});}
 }
 // Away on her errand she neither warns nor scratches.
 if(act?.kind==='scout'){cat.warn=null;return;}
 const near=foesNear(rt,s,px,py,WARN_RANGE,walk).filter(hunts);
 if(hasGift(b,'rats'))for(const f of near)if(f.enemy.sprite==='giant_rat'&&f.dist<=3&&!cat.known.has(f.actor.id)){cat.known.add(f.actor.id);f.actor.conditionTimers.frightened=4;on({kind:'dread',enemyId:f.actor.id});}
 if(hasGift(b,'gas')){const smell=gasAhead(s,px,py,yaw);if(smell&&!cat.known.has(smell)){cat.known.add(smell);on({kind:'gas'});}}
 if(!rt.combatActive&&!b.trip.found&&s.floor>0&&s.steps>=FIND_STEPS&&(hasGift(b,'herb')||hasGift(b,'stones')))on({kind:'find'});
 let warn:CatRuntime['warn']=null;
 for(const f of near){
  const angle=normalizeAngle(Math.atan2(f.actor.wz-py,f.actor.wx-px)-yaw);
  if(Math.abs(angle)>BLIND_SIDE&&(!warn||Math.abs(angle)>Math.abs(warn.angle)))warn={enemyId:f.actor.id,angle};
 }
 for(const [id,left] of cat.hissed)left-dt<=0?cat.hissed.delete(id):cat.hissed.set(id,left-dt);
 cat.warn=warn;
 if(warn&&!cat.hissed.has(warn.enemyId)){cat.hissed.set(warn.enemyId,8);on({kind:'warn',enemyId:warn.enemyId});}
 // A staggered enemy, also one a perfect parry has thrown off: she uses it herself.
 if(!cat.act&&cat.swipe<=0){
  const open=near.find(f=>f.actor.aiState==='staggered'&&f.dist<=CAT_SWIPE.reach);
  if(open){cat.swipe=CAT_SWIPE.every;cat.act={kind:'swipe',t:0,seconds:CAT_SWIPE.seconds,x:open.actor.wx,y:open.actor.wz,fromX:px,fromY:py,enemyId:open.actor.id};on({kind:'swipe',enemyId:open.actor.id});}
 }
}

/** Where to draw her while she acts, in tiles and metres; null leaves her to the model's own walk. */
export interface CatPose {x:number;y:number;lift:number;yaw:number;pitch:number;scale:number;opacity:number;eyes:number}
const ease=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
export function catPose(cat:CatRuntime,px:number,py:number):CatPose|null{
 const a=cat.act;if(!a)return null;
 const u=a.t/a.seconds,face=Math.atan2(a.y-a.fromY,a.x-a.fromX);
 // Turned a little across the view, so that the head shows and not only the tail
 const still:CatPose={x:a.x,y:a.y,lift:0,yaw:face+(a.kind==='swipe'||a.kind==='eyes'||a.kind==='scout'?0:1),pitch:0,scale:1,opacity:1,eyes:1};
 if(a.kind==='swipe'||a.kind==='eyes'){
  // From beside the camera to the enemy and back past it
  const out=u<.42,k=out?ease(u/.42):1-ease((u-.58)/.42),d=Math.hypot(a.x-a.fromX,a.y-a.fromY)||1,nx=(a.x-a.fromX)/d,ny=(a.y-a.fromY)/d,side=.3*(1-k)+.06;
  const reach=Math.max(.2,d-.3),top=a.kind==='eyes'?1.05:.55;
  return {...still,x:a.fromX+nx*(.1+(reach-.1)*k)+ny*side,y:a.fromY+ny*(.1+(reach-.1)*k)-nx*side,lift:top*k+.25*Math.sin(Math.PI*k),scale:.82,yaw:out||u<.58?face:face+Math.PI,pitch:out?-.55*(1-k*.6):.2,eyes:1.6};
 }
 if(a.kind==='still')return {...still,scale:1.25,eyes:1+6*Math.sin(Math.PI*Math.min(1,u*1.1))};
 if(a.kind==='roar')return {...still,scale:1.2+.7*Math.sin(Math.PI*Math.min(1,u*1.2)),pitch:-.12*Math.sin(Math.PI*u),eyes:2.5};
 if(a.kind==='glow')return {...still,scale:1.25,eyes:9*Math.min(1,a.t*3,(a.seconds-a.t)*2)};
 if(a.kind==='giant'){const k=Math.min(ease(a.t/.45),ease((a.seconds-a.t)/.6));return {...still,yaw:face+1.3,scale:1+2.3*k,eyes:1+3*k};}
 // Runs off into the passage, thins out and comes back the same way
 const gone=ease(a.t/1.1),back=ease((a.seconds-a.t)/1.1),k=Math.min(gone,back),ahead=Math.atan2(a.fromY-py,a.fromX-px);
 return {...still,x:px+(a.fromX-px)*k,y:py+(a.fromY-py)*k,yaw:Number.isFinite(ahead)?ahead:0,opacity:Math.max(0,1-k*1.15),eyes:2};
}

const blow=(next:GameState,enemy:DungeonEnemy,raw:number,type:'steel'|'sacred',roll:RollFn):number=>{
 const dmg=computeDamageAgainstEnemy(raw,enemy,type).damage;
 // She plays with people, she does not finish them.
 const left=enemy.dnd.archetype==='humanoid'?Math.max(1,enemy.hp-dmg):Math.max(0,enemy.hp-dmg),dealt=enemy.hp-left;
 enemy.hp=left;
 if(left<=0)grantEnemyResolutionRewards(next,enemy,'killed');else checkMoraleAfterPlayerAttack(next,enemy,dealt,roll);
 return dealt;
};
const foe=(s:GameState,id:string)=>s.enemies.find(e=>e.id===id&&!isCellaFriend(e)&&!e.defeated&&e.floor===s.floor);
export function resolveCatSwipe(s:GameState,enemyId:string,custom?:RollFn):GameState{
 if(!bondedCat(s)||s.mode!=='playing'||!foe(s,enemyId))return s;
 const next=cloneState(s),roll=resolveRollFn(next,custom),enemy=foe(next,enemyId)!,name=next.catBond!.name;
 const dealt=blow(next,enemy,roll(CAT_SWIPE.die+(hasGift(next.catBond,'swipe4')?1:0))+Math.ceil(next.catBond!.level/2),'steel',roll);
 pushFx(next,{id:next.nextLogId,target:'enemy',text:dealt?`-${dealt} · Drápy`:'Drápy',tone:'hit',shake:1,hitFlash:false});
 appendLog(next,'combat',dealt?`${name} využila zaváhání a sekla (${enemy.name} -${dealt} HP).`:`${name} sekla, ale dobít ho nechala na vás (${enemy.name}).`);
 return next;
}
/** What a granted wish changes in the game. */
export function resolveCatPower(s:GameState,{id,targets}:CatOrder,custom?:RollFn):GameState{
 const b=bondedCat(s);
 if(!b||!knows(b,id)||spent(b,id)||s.mode!=='playing')return s;
 const next=cloneState(s),roll=resolveRollFn(next,custom),mine=next.catBond!,name=mine.name,once=CAT_POWERS[id].once;
 const hit=targets.map(t=>foe(next,t)).filter(e=>!!e),who=hit.length===1?hit[0].name:`${hit.length} protivníci`;
 const say=(text:string,fx:string)=>{pushFx(next,{id:next.nextLogId,target:'enemy',text:fx,tone:'combo',shake:id==='roar'||id==='giant'?6:1,hitFlash:false});appendLog(next,'combo',mine.mood==='offended'?text+' Tváří se, že to byl její nápad.':text);};
 if(once)mine.trip[once]=true;
 if(id==='eyes'){if(!hit[0])return s;for(const e of hit)setEnemyCondition(e,'blinded',2);say(`${name} skočila po očích (${who}). Neuvidí 4 vteřiny.`,'Oslepen!');}
 else if(id==='roar'){for(const e of hit)setEnemyCondition(e,'frightened',2);if(hasGift(mine,'calm5'))next.calm=Math.min(100,next.calm+5);say(hit.length?`${name} zařvala hlasem, který se do kočky nevejde. ${who}: strach a konec nápřahu.`:`${name} zařvala do prázdna.`,'Řev!');}
 else if(id==='still'){if(!hit[0])return s;say(isUncanny(hit[0])?`${name} se zadívala (${who}). Pohybuje se, jako by šlapal vodu.`:`${name} se mu podívala do očí a on se zapomněl hýbat (${who}).`,isUncanny(hit[0])?'Zpomalen!':'Ztuhl!');}
 else if(id==='giant')say(hit[0]?`${name} vyrostla ke klenbě a zahradila chodbu. ${who} teď vidí jen ji.`:`${name} vyrostla ke klenbě a zahradila chodbu.`,'Tudy ne.');
 else if(id==='scout')appendLog(next,'narrative',`${name} zprůhledněla a odešla. Mříže pro ni nejsou.`);
 else if(id==='glow'){
  mine.shining=true;const burnt=hit.map(e=>`${e.name} -${blow(next,e,roll(6)+roll(6)+3,'sacred',roll)} HP`);
  say(`${name} otevřela oči a chodba zežloutla.${burnt.length?` ${burnt.join(', ')}.`:''}`,'Žhnoucí oči!');
 }else appendLog(next,'narrative',`Svět zvýšil stropy. Díváš se očima, které patří ${name==='Černá kočka'?'kočce':`kočce ${name}`}.`);
 return next;
}
/** The end of a power that leaves a trace in the state. */
export function endCatPower(s:GameState,power:CatAct['kind'],from?:{x:number;y:number}):GameState{
 if(power==='glow'&&s.catBond?.shining){const next=cloneState(s);delete next.catBond!.shining;return next;}
 if(power!=='scout'||!s.catBond||s.mode!=='playing')return s;
 const next=cloneState(s),at=from??next,walked=scoutRings(next,at.x,at.y,SCOUT_REACH).flat(),seen=new Set(walked.map(t=>t.x+','+t.y)),found=catFinds(next,walked),names=new Map<string,number>();
 for(const e of next.enemies)if(!e.defeated&&e.floor===next.floor&&seen.has(e.x+','+e.y))names.set(e.name,(names.get(e.name)??0)+1);
 appendLog(next,'narrative',`${next.catBond!.name} je zpátky. ${names.size?`Viděla: ${[...names].map(([n,c])=>c>1?`${n} (${c}×)`:n).join(', ')}.`:'Nikoho neviděla.'}${found.length?` Tam, kam nemůžeš, našla: ${found.join(', ')}.`:''}`);
 return next;
}
