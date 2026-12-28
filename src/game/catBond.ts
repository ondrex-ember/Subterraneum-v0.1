import {appendLog,cloneState,hasPickaxe} from './engine';
import {localFriendlyCat} from './friendlyCat';
import {changeBag,bagCount} from './inventory';
import {ITEM_IDS,itemName,type ItemId} from './itemCatalog';
import {tileAt} from './world/worldStore';
import type {GameState} from './types';

/** The bond between Felis and the scribe: levels, scrolls, whispers and her pocket. Pure rules, no rendering.
 * In a linked expedition Scriptorium keeps it (GameState.cat.subterra), otherwise homeKeep.ts. */
export const CAT_COATS=['black','brownTabby','greyTabby','gingerTabby'] as const;
export type CatCoat=typeof CAT_COATS[number];
export const CAT_MOODS=['playful','hunting','offended','mystic'] as const;
export type CatMood=typeof CAT_MOODS[number];
export const MOOD_LABEL:Record<CatMood,string>={playful:'hravá',hunting:'lovecká',offended:'uražená',mystic:'tajemná'};
export const MOOD_LINE:Record<CatMood,string>={
 playful:'Skáče po stínech od louče a tváří se, že je to práce.',
 hunting:'Uši napřed, ocas nízko. Něco slyší dřív než ty.',
 offended:'Dívá se skrz tebe. Asi ví proč.',
 mystic:'Upřeně hledí na místo, kde nic není.',
};
export type ScrollId='isidorus'|'vitriacus'|'anglicus'|'cantimpratensis';
/** Real sentences about cats, all older than 1465. Latin only where it was checked against a source, see the MRD, chapter 8. */
export const SCROLLS:Record<ScrollId,{author:string;work:string;latin?:string;meaning:string;place:string}>={
 isidorus:{author:'Isidor ze Sevilly',work:'Etymologiae XII, 2 · 7. století',latin:'Alii dicunt, quod cattat, id est videt.',meaning:'Jiní říkají, že se kočka jmenuje podle toho, že vidí. Leskem očí prý přemáhá i noc.',place:'u Božích muk v háji nad sklepy'},
 vitriacus:{author:'Jacques de Vitry',work:'Historia orientalis 92 · kolem 1220',latin:'Musio seu murilegus tam acute cernit ut fulgore luminis superet tenebras noctis.',meaning:'Kočka vidí tak ostře, že leskem svého zraku přemáhá noční tmu.',place:'v zapomenuté kapli za průlomem'},
 anglicus:{author:'Bartholomaeus Anglicus',work:'De proprietatibus rerum XVIII · 13. století',meaning:'Kočka hledí tak bystře, že svitem svých očí přemůže temnotu noci. A je to tvor lstivý a chytrý.',place:'v opuštěné kovárně za průlomem'},
 cantimpratensis:{author:'Tomáš z Cantimpré',work:'Liber de natura rerum IV, 76 · kolem 1240',latin:'Tam acute cernit, ut etiam in antris tenebrosissimis velut in die mures videat.',meaning:'I v nejtemnějších jeskyních vidí myši jako ve dne. Má karbunkulové oči.',place:'u zapečetěné brány v kryptě'},
};
export const SCROLL_IDS=Object.keys(SCROLLS) as ScrollId[];
export type CatLevel=1|2|3|4|5;
/** What a level asks for: the bond, one scroll, and that it is read to her by the fire. */
export const CAT_LEVELS:ReadonlyArray<{name:string;bond:number;scroll?:ScrollId}>=[
 {name:'Tulačka',bond:0},
 {name:'Lovkyně',bond:100,scroll:'isidorus'},
 {name:'Šelma',bond:280,scroll:'vitriacus'},
 {name:'Přízrak',bond:580,scroll:'anglicus'},
 {name:'Paní domu',bond:1000,scroll:'cantimpratensis'},
];
export const BOND_MAX=1000;
export const BOND_GAIN={deed:8,lore:6,whisper:3,care:3};
export const POCKET_PER_LEVEL=10;
export const pocketPlaces=(b:Pick<CatBond,'level'|'gifts'>)=>b.level*POCKET_PER_LEVEL+(hasGift(b,'pocket2')?2:0);
/** Every text worth reading together, by the title of its note. The id is what gets saved; four of them hide a scroll. */
export const LORE:Readonly<Record<string,{id:string;deep?:true;scroll?:ScrollId;own?:true}>>={
 'Boží muka u stezky k Moravě · Chronicon 1465':{id:'shrine',scroll:'isidorus'},
 'Nápis opata Bertolda (L. P. 1241)':{id:'bertold'},
 'Kryptogram z husitského obležení (1428)':{id:'cryptogram'},
 'Zapečetěná brána do 3. patra · Žíla Carbunculi':{id:'gate',scroll:'cantimpratensis'},
 // Only she can get to it, on the fifth level: `own`
 'Čárky u podlahy':{id:'tally',own:true},
 'Průlom · Útočiště':{id:'refuge',deep:true},
 'Síň ozvěn':{id:'echoes',deep:true},
 'Jezírko':{id:'pool',deep:true},
 'Opuštěné důlní dílo':{id:'mine',deep:true},
 'Kaple v kameni':{id:'stone_chapel',deep:true},
 'Tábor kopáčů':{id:'camp',deep:true},
 'Zapomenutá kaple':{id:'chapel',deep:true,scroll:'vitriacus'},
 'Kostnice beze jmen':{id:'ossuary',deep:true},
 'Podzemní cisterna':{id:'cistern',deep:true},
 'Opuštěná kovárna':{id:'forge',deep:true,scroll:'anglicus'},
};
/** A small gift between two levels: at the given bond the scribe picks one of two and keeps it. Scriptorium knows the same list. */
export const CAT_GIFTS=[
 {bond:160,pair:[['swipe4','Ostřejší drápy','Seká za 1k4 místo 1k3.'],['gas','Nos na zátuch','Naježí se dvě pole před zátuchem.']]},
 {bond:220,pair:[['pocket2','Druhé dno','Kapsa má o 2 místa víc.'],['rats','Postrach krys','Velká krysa se jí při střetu na 4 s lekne.']]},
 {bond:340,pair:[['eyes18','Rychlé tlapky','Oči vyškrábe znovu za 18 s místo 25.'],['eyes2','Obě strany','Vyškrábe oči i druhému vedle.']]},
 {bond:400,pair:[['roar3','Hlas ze sklepa','Řev dosáhne o pole dál.'],['calm5','Domácí hlas','Řev vrátí družině 5 Klidu.']]},
 {bond:460,pair:[['herb','Bylinkářka','Jednou za výpravu přinese bylinný obvaz.'],['stones','Sběratelka','Jednou za výpravu přinese 4 kameny do praku.']]},
 {bond:640,pair:[['giant16','Dlouhý hřbet','Velká kočka stojí 16 s místo 12.'],['giant2','Dvě tlapy','Velká kočka vezme na sebe dva.']]},
 {bond:700,pair:[['still35','Delší pohled','Ochromí na 3,5 s místo 2,5.'],['still_ghost','Pohled skrz','I přízrak a strážce na 1,5 s úplně zastaví.']]},
 {bond:760,pair:[['coin','Mince na polštáři','Kdo se vrátí živý, najde o 8 grošů víc.'],['save2','Pevnější zuby','Při prohře zachrání z kapsy o 2 místa víc.']]},
] as const;
export type GiftId=typeof CAT_GIFTS[number]['pair'][number][0];
export const GIFT_IDS=CAT_GIFTS.flatMap(g=>g.pair.map(p=>p[0])) as GiftId[];
export const hasGift=(b:Pick<CatBond,'gifts'>|null|undefined,id:GiftId)=>!!b?.gifts?.includes(id);
/** Only what the bond has really opened, one of each pair. */
export const validGifts=(gifts:readonly string[],bond:number):GiftId[]=>CAT_GIFTS.flatMap(g=>{const own=g.bond<=bond&&g.pair.find(p=>gifts.includes(p[0]));return own?[own[0]]:[];});
export type WhisperId='inscription'|'mercy'|'chalk'|'chapel'|'meat'|'rat';
/** One task she puts into the scribe's head. `deep` ones need a pickaxe for the breach. */
export const WHISPERS:Record<WhisperId,{voice:string;task:string;goal:number;deep?:true}>={
 inscription:{voice:'Ten nápis na zdi. Určitě tě právě napadlo si ho přečíst.',task:'Přečti nápis, který ještě neznáš.',goal:1},
 mercy:{voice:'Kdo prosí, toho nech jít. To je tvoje dobrota, ne moje.',task:'Přijmi kapitulaci protivníka.',goal:1},
 chalk:{voice:'Bez křídy se ztratíš. Naštěstí sis na to vzpomněl sám.',task:'Označ křídou tři místa.',goal:3},
 chapel:{voice:'Dole je kaple. Chtěl ses tam přece zastavit.',task:'Najdi zapomenutou kapli za průlomem.',goal:1,deep:true},
 meat:{voice:'Napadlo tě, že bys mi mohl něco přinést. Syrové.',task:'Dej jí syrové maso.',goal:1,deep:true},
 rat:{voice:'Krysy. Velké. Dostal jsi na ně chuť, že ano.',task:'Porazte velkou krysu.',goal:1,deep:true},
};
export const WHISPER_IDS=Object.keys(WHISPERS) as WhisperId[];
export interface Whisper {id:WhisperId;answer?:'yes'|'no';count:number}
export interface CatBond {
 name:string;coat:CatCoat;mood:CatMood;
 /** No bond yet: in Scriptorium she is not adopted, or Cura Felium is not known. */
 locked?:true;
 /** As it was at the start of the expedition; catBondNow() adds what this one brought. */
 bond:number;level:CatLevel;scrolls:ScrollId[];lore:string[];
 /** Chosen gifts; missing in expeditions and memories from before them. */
 gifts?:GiftId[];
 whisper:Whisper|null;
 /** `giant` and `glow` are the powers she lends once in an expedition, see catPowers.ts. */
 trip:{deed?:true;lore?:true;care?:true;giant?:true;glow?:true;found?:true};
 /** Her eyes shine right now; never survives a load. */
 shining?:true;
 /** Set by ?felis=N for looking at the higher levels; such a bond is not remembered. */
 trial?:true|CatLevel;
 pocket:Partial<Record<ItemId,number>>;
}
/** What is remembered between expeditions. */
export type CatMemory=Pick<CatBond,'bond'|'level'|'scrolls'|'lore'|'gifts'>;
export const NAMELESS='Černá kočka';
export const catName=(s:GameState)=>s.catBond?.name||NAMELESS;
export const strayCat=():CatBond=>({name:NAMELESS,coat:'black',mood:'mystic',locked:true,bond:0,level:1,scrolls:[],lore:[],whisper:null,trip:{},pocket:{}});

export const whisperDone=(b:CatBond)=>!!b.whisper&&b.whisper.answer!=='no'&&b.whisper.count>=WHISPERS[b.whisper.id].goal;
/** Twenty at most, however long the expedition is. */
export const tripGain=(b:CatBond)=>(b.trip.deed?BOND_GAIN.deed:0)+(b.trip.lore?BOND_GAIN.lore:0)+(whisperDone(b)?BOND_GAIN.whisper:0)+(b.trip.care?BOND_GAIN.care:0);
export const catBondNow=(b:CatBond)=>Math.min(BOND_MAX,b.bond+tripGain(b));
/** She is here and the bond exists. */
export const bondedCat=(s:GameState):CatBond|null=>s.catBond&&!s.catBond.locked&&localFriendlyCat(s)?s.catBond:null;

/** Her idea for this expedition. A pure function of the map's seed, so that it never touches the dice. */
export function chooseWhisper(s:GameState,lore:string[]):Whisper{
 const deep=hasPickaxe(s),unread=Object.values(LORE).some(l=>(deep||!l.deep)&&!l.own&&!lore.includes(l.id));
 const can=WHISPER_IDS.filter(id=>(deep||!WHISPERS[id].deep)&&(id!=='inscription'||unread));
 return {id:can[s.seed%can.length],count:0};
}
/** Starts the expedition with her at the scribe's side. Changes the given, already cloned state. */
export function joinCat(s:GameState,cat:CatMemory&Pick<CatBond,'name'|'coat'|'mood'>&{care?:boolean}):void{
 s.catBond={name:cat.name,coat:cat.coat,mood:cat.mood,bond:cat.bond,level:cat.level,scrolls:[...cat.scrolls],lore:[...cat.lore],gifts:validGifts(cat.gifts??[],cat.bond),whisper:chooseWhisper(s,cat.lore),trip:cat.care?{care:true}:{},pocket:{}};
}

const newly=(next:GameState,before:GameState,test:(e:GameState['enemies'][number])=>boolean)=>
 next.enemies.some(e=>e.defeated&&test(e)&&!before.enemies.find(o=>o.id===e.id)?.defeated);
/** What she noticed between two committed states. No dice, no items, nothing but the bond. */
export function witnessCat(next:GameState,before:GameState):GameState{
 const old=next.catBond;
 if(!old||old.locked||next===before||next.expeditionId!==before.expeditionId||before.mode==='gameover'||!localFriendlyCat(next)||!next.friendlyCat?.following)return next;
 const note=next.activeInscription,read=note&&note.title!==before.activeInscription?.title?LORE[note.title]:undefined;
 const deed=!old.trip.deed&&(newly(next,before,()=>true)||next.secretsFound>before.secretsFound||next.world.breached&&!before.world.breached&&!next.fromDesk||next.objectiveReached&&!before.objectiveReached);
 const fresh=read&&!old.lore.includes(read.id)?read:undefined;
 const scroll=read?.scroll&&!old.scrolls.includes(read.scroll)?read.scroll:undefined;
 const w=old.whisper,open=w&&w.answer!=='no'&&!whisperDone(old);
 const marked=(s:GameState)=>s.floor===next.floor&&s.x===next.x&&s.y===next.y&&tileAt(s,s.floor,s.x,s.y)?.chalkMark===true;
 const step=!open?false:
  w.id==='inscription'?!!fresh:
  w.id==='mercy'?newly(next,before,e=>!!e.spared):
  w.id==='chalk'?marked(next)&&before.x===next.x&&before.y===next.y&&!marked(before):
  w.id==='chapel'?read?.id==='chapel':
  w.id==='rat'?newly(next,before,e=>e.sprite==='giant_rat'&&!e.fled&&!e.spared):false;
 if(!deed&&!fresh&&!scroll&&!step)return next;
 const s=cloneState(next),b=s.catBond!;
 if(deed)b.trip.deed=true;
 if(fresh){b.lore.push(fresh.id);b.trip.lore=true;}
 if(scroll){
  b.scrolls.push(scroll);b.trip.lore=true;
  appendLog(s,'loot',`${b.name} škrábe tlapkou po spáře. Je v ní svitek: ${SCROLLS[scroll].author}. Přečti jí ho u krbu ve Foculu.`);
 }
 if(step)whisperStep(s);
 return s;
}
/** What the text on the screen hides in its joint; shown under the text itself. */
export function hiddenScroll(s:GameState):{found:boolean;text:string}|null{
 const id=s.activeInscription&&LORE[s.activeInscription.title]?.scroll,b=s.catBond;
 if(!id)return null;
 const level=CAT_LEVELS.findIndex(l=>l.scroll===id)+1,name=catName(s);
 if(b&&b.level>=level)return null;
 if(b?.scrolls.includes(id))return {found:true,text:`${name} vytáhla ze spáry svitek: ${SCROLLS[id].author}. ${b.level===level-1?`Až bude Pouto aspoň ${CAT_LEVELS[level-1].bond}, přečti jí ho u hořícího krbu ve Foculu.`:'Ještě mu nerozumí. Nejdřív jí přečti ty předchozí.'}`};
 if(b&&!b.locked)return {found:false,text:'Ve spáře vězí svitek, ale prsty tam nedosáhneš. Kočičí tlapka ano. Přijď sem s kočkou, čeká ve Foculu u krbu.'};
 return {found:false,text:'Ve spáře vězí svitek, ale prsty tam nedosáhneš. Kočičí tlapka ano, jen tě ta kočka musí nejdřív znát.'};
}
function whisperStep(s:GameState):void{
 const b=s.catBond!,w=b.whisper!;
 w.count++;
 if(whisperDone(b))appendLog(s,'combo',`${b.name} přimhouřila oči. Vnuknutí splněno a ty si myslíš, že to byl tvůj nápad.`);
}

const calm=(s:GameState)=>s.mode==='playing'&&!s.activeEnemyId;
export function answerWhisper(s:GameState,answer:'yes'|'no'):GameState{
 const b=bondedCat(s);
 if(!b?.whisper||!calm(s)||b.whisper.answer===answer||whisperDone(b))return s;
 const next=cloneState(s);next.catBond!.whisper!.answer=answer;
 appendLog(next,'narrative',answer==='yes'?`${b.name} spokojeně pohnula ocasem.`:`${b.name}: „Jak chceš. Půjdeš tam stejně.“`);
 return next;
}
export function strokeCat(s:GameState):GameState{
 const b=bondedCat(s);if(!b||!calm(s)||b.trip.care)return s;
 const next=cloneState(s);next.catBond!.trip.care=true;
 appendLog(next,'narrative',`${b.name} se ti otřela o rukáv a krátce zapředla.`);
 return next;
}
export const CAT_FOOD:ItemId[]=['raw_meat','cooked_meat'];
export function feedCat(s:GameState,id:ItemId):GameState{
 const b=bondedCat(s);if(!b||!calm(s)||!CAT_FOOD.includes(id)||bagCount(s,id)<1)return s;
 const wanted=id==='raw_meat'&&b.whisper?.id==='meat'&&b.whisper.answer!=='no'&&!whisperDone(b);
 if(b.trip.care&&!wanted)return s;
 const next=cloneState(s);changeBag(next,id,-1);next.catBond!.trip.care=true;
 appendLog(next,'narrative',`${b.name} snědla ${itemName(id).toLocaleLowerCase('cs')} a olízla si tlapku.`);
 if(wanted)whisperStep(next);
 return next;
}

/** What she lets him see when a scroll is read: whom she chose before him. The years and Blažej's ember are from the notes
 * below ground, the plague and the walled chest are fiction of the game. */
export interface CatMemoryScene {who:string;year:number;lines:readonly string[]}
export const CAT_MEMORIES:Partial<Record<CatLevel,CatMemoryScene>>={
 2:{who:'Blažej',year:1189,lines:['„Šel lesem a myslel si, že vidí uhlík.','Dívala jsem se na něj celou noc.','Ráno tu položil první kámen.“']},
 3:{who:'Bertold',year:1241,lines:['„Když přišel strach z Tatarů, začal kopat a nevěděl kudy.','Šla jsem první.','Ta chodba vede na sever, protože tam chodím na myši.“']},
 4:{who:'Jindřich',year:1335,lines:['„Za Jindřicha zavřeli mor dovnitř a dveře zvenku.','Seděla jsem u posledního, dokud dýchal.','Některé dveře mě od té doby nezastaví.“']},
 5:{who:'Silvestr',year:1425,lines:['„Zazdil truhlu s knihami a myslel si, že ho nikdo nevidí.','Viděla jsem i to, komu dal klíče.','Dvanáct jsem si jich vybrala. Ty jsi třináctý.“']},
};
/** Aberdeen University Library MS 24, f. 102v, checked against the library's transcription (abdn.ac.uk/bestiary/ms24/f102v). */
export const CARBUNCLE={latin:'Carbunculus invenitur in Libia … mittit radios ut carbo vivus, et hoc de nocte non de die.',meaning:'Karbunkul se nachází tam, kde lidé žijí v jeskyních. Září jako živý uhlík, a to v noci, ne ve dne.',work:'De lapidibus · bestiář, kolem 1200'};
/** The last sentence waits at the sealed gate for him who has read all four. Nobody explains it. */
export const gateSentence=(s:GameState)=>s.catBond?.level===5&&!s.catBond.locked&&s.activeInscription&&LORE[s.activeInscription.title]?.id==='gate'?CARBUNCLE:null;

/** The first pair the bond has opened and nobody has chosen from yet. The gifts of a level wait until she has reached it. */
export function openGift(s:GameState):typeof CAT_GIFTS[number]|null{
 const b=s.catBond;if(!b||b.locked)return null;
 const now=catBondNow(b);
 return CAT_GIFTS.find(g=>g.bond<=now&&CAT_LEVELS.filter(l=>l.bond<g.bond).length<=b.level&&!g.pair.some(p=>hasGift(b,p[0])))??null;
}
export function chooseGift(s:GameState,id:GiftId):GameState{
 const open=openGift(s),picked=open?.pair.find(p=>p[0]===id);
 if(!picked||!bondedCat(s)||!calm(s))return s;
 const next=cloneState(s),b=next.catBond!;b.gifts=[...(b.gifts??[]),id];
 appendLog(next,'combo',`${b.name}: „${picked[1]}. Dobrá volba. Moje.“ ${picked[2]}`);
 return next;
}

/** What stands between her and the next level; null on the last one. */
export function nextCatLevel(s:GameState):{level:CatLevel;name:string;bond:number;scroll:ScrollId;needs:{label:string;done:boolean}[];ready:boolean}|null{
 const b=s.catBond;if(!b||b.locked||b.level>=CAT_LEVELS.length)return null;
 const def=CAT_LEVELS[b.level],scroll=def.scroll!,has=b.scrolls.includes(scroll);
 const needs=[
  {label:`Pouto ${def.bond}`,done:catBondNow(b)>=def.bond},
  {label:has?`Svitek: ${SCROLLS[scroll].author}`:`Svitek leží ${SCROLLS[scroll].place}`,done:has},
  {label:'Hořící krb ve Foculu',done:s.floor===-1&&s.x<6&&s.y<7&&s.monastery.fuel>0},
 ];
 return {level:(b.level+1) as CatLevel,name:def.name,bond:def.bond,scroll,needs,ready:needs.every(n=>n.done)};
}
/** The ritual: the scroll is read aloud by the fire. Costs nothing. */
export function readScroll(s:GameState):GameState{
 const up=nextCatLevel(s);if(!up?.ready||!bondedCat(s)||!calm(s))return s;
 const next=cloneState(s),b=next.catBond!;b.level=up.level;
 appendLog(next,'combo',`Dočetl jsi a oheň na chvíli ztichl. ${b.name} zívla: „To už vím.“ Je z ní ${up.name}, do kapsy se vejde ${pocketPlaces(b)} míst.`);
 return next;
}

const known=<T extends string>(v:unknown,all:readonly T[]):v is T[]=>Array.isArray(v)&&v.every(x=>all.includes(x))&&new Set(v).size===v.length;
const LORE_IDS=Object.values(LORE).map(l=>l.id);
export function validCatMemory(v:unknown):v is CatMemory{
 const c=v as CatMemory|null;
 return typeof c==='object'&&c!==null&&Number.isInteger(c.bond)&&c.bond>=0&&c.bond<=BOND_MAX&&[1,2,3,4,5].includes(c.level)&&known(c.scrolls,SCROLL_IDS)&&known(c.lore,LORE_IDS)&&(c.gifts===undefined||known(c.gifts,GIFT_IDS));
}
export const validStock=(v:unknown):v is Partial<Record<ItemId,number>>=>typeof v==='object'&&v!==null&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>(ITEM_IDS as string[]).includes(k)&&Number.isSafeInteger(n)&&(n as number)>0);
export function validCatBond(v:unknown):v is CatBond{
 const b=v as CatBond;
 return validCatMemory(v)&&typeof b.name==='string'&&b.name.length>0&&b.name.length<=40&&CAT_COATS.includes(b.coat)&&CAT_MOODS.includes(b.mood)&&(b.locked===undefined||b.locked===true)
  &&(b.whisper===null||typeof b.whisper==='object'&&WHISPER_IDS.includes(b.whisper.id)&&[undefined,'yes','no'].includes(b.whisper.answer)&&Number.isInteger(b.whisper.count)&&b.whisper.count>=0)
  &&typeof b.trip==='object'&&b.trip!==null&&validStock(b.pocket);
}
