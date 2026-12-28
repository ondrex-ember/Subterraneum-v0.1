/** Czech texts of the quests and the names they decline. All offline and deterministic. */
import type {WorldLayout} from '../world/worldLayout';
import type {CzNoun} from './questTypes';

/** `nom` follows LAYOUT_NAMES; a test keeps the two together, so a room renamed in
 * the editor cannot silently keep its old cases. */
export const PLACES:Readonly<Record<WorldLayout,CzNoun>>={
  dome:{nom:'skalní dóm',gen:'skalního dómu',dat:'skalnímu dómu',acc:'skalní dóm',loc:'skalním dómu',ins:'skalním dómem',gender:'m',in:'ve skalním dómu',to:'do skalního dómu'},
  fissure:{nom:'pukliny',gen:'puklin',dat:'puklinám',acc:'pukliny',loc:'puklinách',ins:'puklinami',gender:'pl',in:'v puklinách',to:'do puklin'},
  mine:{nom:'staré štoly',gen:'starých štol',dat:'starým štolám',acc:'staré štoly',loc:'starých štolách',ins:'starými štolami',gender:'pl',in:'ve starých štolách',to:'do starých štol'},
  labyrinth:{nom:'krasový labyrint',gen:'krasového labyrintu',dat:'krasovému labyrintu',acc:'krasový labyrint',loc:'krasovém labyrintu',ins:'krasovým labyrintem',gender:'m',in:'v krasovém labyrintu',to:'do krasového labyrintu'},
  camp:{nom:'tábor kopáčů',gen:'tábora kopáčů',dat:'táboru kopáčů',acc:'tábor kopáčů',loc:'táboře kopáčů',ins:'táborem kopáčů',gender:'m',in:'v táboře kopáčů',to:'do tábora kopáčů'},
  chapel:{nom:'zapomenutá kaple',gen:'zapomenuté kaple',dat:'zapomenuté kapli',acc:'zapomenutou kapli',loc:'zapomenuté kapli',ins:'zapomenutou kaplí',gender:'f',in:'v zapomenuté kapli',to:'do zapomenuté kaple'},
  ossuary:{nom:'kostnice',gen:'kostnice',dat:'kostnici',acc:'kostnici',loc:'kostnici',ins:'kostnicí',gender:'f',in:'v kostnici',to:'do kostnice'},
  cistern:{nom:'podzemní cisterna',gen:'podzemní cisterny',dat:'podzemní cisterně',acc:'podzemní cisternu',loc:'podzemní cisterně',ins:'podzemní cisternou',gender:'f',in:'v podzemní cisterně',to:'do podzemní cisterny'},
  forge:{nom:'opuštěná kovárna',gen:'opuštěné kovárny',dat:'opuštěné kovárně',acc:'opuštěnou kovárnu',loc:'opuštěné kovárně',ins:'opuštěnou kovárnou',gender:'f',in:'v opuštěné kovárně',to:'do opuštěné kovárny'},
};

export const SURVEY={
  title:'Průzkum: {site.nom}',
  intros:[
    'Staré plány končí dřív než chodby. Zakresli, co najdeš {site.in} {dir} od Útočiště.',
    'O {site.loc} se mluví jen šeptem. Vydej se {dir} od Útočiště, najdi to místo a udělej náčrt.',
    'Písaři chybí v knize list o {site.loc}. Najdi to místo {dir} od Útočiště.',
    'Od {site.gen} táhne studený vzduch. Hledej {dir} od Útočiště, zjisti, odkud vane, a zakresli to.',
  ],
  go:'Dojdi {site.to}.',
  sketch:'Zakresli místo do deníku.',
  action:'Zakreslit místo',
  sketched:'Náčrt je hotový.',
  outros:[
    'Náčrt sedí. Na plánu je o jedno bílé místo méně.',
    'Písař kývne a list založí do knihy. Tudy už se nebude chodit naslepo.',
  ],
} as const;

export const RETRIEVE={
  title:'Relikvie: {site.nom}',
  intros:[
    '{site.In} odedávna ležel stříbrný relikviář. Scriptorium ho chce zpátky. Hledej {dir} od Útočiště.',
    'Písaři tvrdí, že {site.in} zůstala schránka s ostatky. Najdi ji {dir} od Útočiště.',
    'Kdosi zahlédl {site.in} zlatý záblesk. Běž {dir} od Útočiště a zjisti, co tam leží.',
    'Když bratři utíkali, nechali {site.in} relikvii. Leží {dir} od Útočiště.',
  ],
  go:'Dojdi {site.to}.',
  find:'Najdi relikviář.',action:'Zvednout relikviář',found:'Držíš v rukou malý kovový relikviář.',
  choose:'Relikviář je tvůj. Co s ním?',
  give:'Vrátit Scriptoriu',given:'Relikviář zabalíš do plátna pro Scriptorium.',returned:'Scriptorium přijalo relikviář s úctou.',
  sell:'Prodat hledačům',sold:'Relikviář schováš pro překupníka.',traded:'Překupník zaplatil a relikviář zmizel v jeho ranci.',
  outros:['Zakázka s relikviářem je uzavřená.','Relikviář už není tvoje starost.'],
} as const;

export const HUNT={
  title:'Lov: {beast.nom}',
  titlePair:'Lov: dvojí nebezpečí',
  intros:[
    '{site.In} se usadil tvor, kterému se kopáči vyhýbají. Je to {beast.nom}. Hledej {dir} od Útočiště.',
    'Cech dostal zprávu: {dir} od Útočiště řádí {beast.nom}. Skoncuj s tím.',
    'Z chodeb {dir} od Útočiště je slyšet škrábání. Stopy vedou {site.to} a podle všeho je to {beast.nom}.',
    'Zásobovací cesta {dir} od Útočiště není bezpečná. {site.In} škodí {beast.nom}.',
  ],
  introsPair:[
    '{site.In} se usadili dva nezvaní hosté a kopáči tam nechtějí chodit. Hledej {dir} od Útočiště.',
    'Z chodeb {dir} od Útočiště je slyšet škrábání, a ne jedno. Stopy vedou {site.to}.',
    'Cech dostal zprávu: {dir} od Útočiště řádí dvě zvířata. Jedno z nich je prý {beast.nom}.',
  ],
  go:'Najdi a poraz: {beast.nom}.',
  goPair:'Najdi a poraz obě zvířata.',
  done:'Nebezpečí je zažehnáno.',
  outros:['Chodby jsou zase o něco bezpečnější.','Kopáči ti poděkují po svém a odsypou ze zásob.'],
} as const;

export const REPAIR={
  title:'Oprava: {site.nom}',
  intros:[
    '{site.In} praská výztuha. Cech potřebuje někoho, kdo ji spraví. Je to {dir} od Útočiště.',
    'Strop {site.in} drží jen silou vůle. Pospěš si {dir} od Útočiště.',
    'Od {site.gen} se ozývá praskání. Zajisti chodbu {dir} od Útočiště.',
    'Mistr kopáč si vyvrtl nohu. Zajisti za něj chodbu {site.in}, {dir} od Útočiště.',
  ],
  materials:[
    {item:'cave_root',amount:1,bring:'Přines {site.to} suchý kořen.',fix:'Zaraz klín z kořene pod trám.'},
    {item:'dry_moss',amount:1,bring:'Přines {site.to} suchý mech.',fix:'Ucpi spáry mechem.'},
    {item:'pine_resin',amount:1,bring:'Přines {site.to} borovou pryskyřici.',fix:'Zalij prasklinu pryskyřicí.'},
    {item:'cave_stone',amount:4,bring:'Přines {site.to} čtyři kameny.',fix:'Vyzdi z kamenů opěru.'},
  ],
  brought:'Materiál je na místě.',action:'Opravit výztuhu',fixed:'Výztuha drží.',
  outros:['Chodba vydrží další zimu.','Cech si tě zapíše mezi spolehlivé.'],
} as const;

export const COURIER={
  title:'Zásilka {to.to}',
  intros:[
    '{from.In} čeká balík, který má doputovat {to.to}. Neptej se, co v něm je.',
    'Hledači potřebují poslíčka: vyzvedni uzlík {from.in} a dones ho {to.to}.',
    'Zapečetěný svazek leží {from.in}. Adresát čeká {to.in}.',
    'Kdo spolehlivě přenese balík {to.to}, nebude litovat. Vyzvedává se {from.in}.',
  ],
  pick:'Vyzvedni zásilku {from.in}.',pickAction:'Vyzvednout zásilku',picked:'Zásilka je v batohu.',
  peek:'Uzlík je převázaný jen ledabyle.',keepShut:'Nechat zavřený',open:'Nahlédnout dovnitř',opened:'Uvnitř je ručně kreslená mapa. Rychle uzlík zase zavážeš.',
  deliver:'Dones zásilku {to.to}.',deliverAction:'Předat zásilku',delivered:'Zásilka je předána.',
  outros:['Zásilka dorazila neporušená.','Adresát zaplatí a na nic se neptá.'],
} as const;

export const TRACK={
  title:'Ztracený kopáč',
  intros:[
    '{actor.Nom} shání kopáče, který se nevrátil. Stopa začíná {from.in}, {dir} od Útočiště.',
    'Jeden z kopáčů šel {dir} od Útočiště a nevrátil se. Začni hledat {from.in}.',
    'Z hlubin se ozývalo volání. Začni {from.in}, {dir} od Útočiště.',
    'Cech postrádá člověka. Jeho stopy by měly být {from.in}, {dir} od Útočiště.',
  ],
  clue1:'Prohledej okolí {from.in}.',clue1Action:'Prohlédnout stopu',clue1Done:'Utržený rukáv a šmouhy od křídy. Šel dál.',
  clue2:'Sleduj značky dál.',clue2Action:'Sebrat známku',clue2Done:'Kopáčská známka. Nemůže být daleko.',
  find:'Kopáč sedí opřený o stěnu, živý, ale vyčerpaný. Brašnu s nářadím svírá v klíně.',findAction:'Promluvit s kopáčem',
  lead:'Pomoct mu domů',led:'Opře se o tebe a společně ho dostanete na nohy.',saved:'Kopáč je v suchu a ví, komu za to vděčí.',
  loot:'Vzít si za pomoc jeho brašnu',looted:'Ukážeš mu cestu a brašnu si přehodíš přes rameno.',left:'Kopáč se domů dobelhal. O své brašně bude mluvit dlouho.',
  tend:'Ošetřit ho obvazem',tended:'Obvážeš mu kotník a dáš mu čas popadnout dech.',
  outros:['Kopáč je v suchu a dluží ti.','V Cechu si tvé jméno zapamatují.'],
} as const;

export const CIPHER={
  title:'Šifra: {site.nom}',
  intros:[
    'Písaři našli zmínku o dvojím znamení. První má být {site.in}, {dir} od Útočiště.',
    '{actor.Nom} drží půlku vzkazu, který nedává smysl. Druhá je vyškrábaná {site.in}.',
    'Starý list mluví o skrýši za dvěma znameními. Hledej {dir} od Útočiště.',
    '{site.In} je prý nápis, který nikdo neumí dočíst. Opiš ho.',
  ],
  signA:'Najdi první znamení {site.in}.',signAAction:'Opsat znaky',signADone:'Opsal sis polovinu znaků. Druhá bude poblíž.',
  signB:'Najdi druhé znamení.',signBAction:'Porovnat znaky',signBDone:'Obě poloviny dohromady ukazují na skrýš.',
  cache:'Najdi skrýš, na kterou znaky ukazují.',cacheAction:'Otevřít skrýš',cacheDone:'Uvnitř je svazek zažloutlých listů.',
  outros:['Listy putují do Scriptoria.','Šifra je rozluštěná a knihovna o svazek bohatší.'],
} as const;

export const MEDIATE={
  title:'Spor: {site.nom}',
  intros:[
    '{site.In} se kopáči hádají s hledači o zásoby. Jdi to rozsoudit, {dir} od Útočiště.',
    'Cech a hledači se nemohou dohodnout, komu patří sklad {site.in}.',
    'Kvůli staré bedně {site.in} málem došlo na krumpáče. Vyslechni obě strany.',
    '{actor.Nom} chce mít {site.in} pořádek. Rozsuď to tam.',
  ],
  sideA:'Vyslechni kopáče.',sideAAction:'Vyslechnout',sideADone:'Kopáči tvrdí, že zásoby schovali oni.',
  sideB:'Teď vyslechni hledače.',sideBDone:'Hledači říkají, že sklad našli opuštěný.',
  verdict:'Obě strany čekají na tvé slovo.',verdictAction:'Rozsoudit spor',
  guild:'Dát za pravdu kopáčům',guildDone:'Hledači brblají, ale bedny vydají.',
  smugglers:'Dát za pravdu hledačům',smugglersDone:'Kopáči odcházejí s prázdnou.',
  split:'Rozdělit napůl',splitDone:'Spokojený není nikdo, ale nikdo se nepere.',
  bribe:'Vzít úplatek od hledačů',bribeDone:'Váček zacinká. Rozsudek byl předem jasný.',
  outros:['Spor je u konce.','Dneska se krumpáče nezvednou.'],
} as const;

/** Chapters that grow out of what the party did before, see storylets.ts. */
export const STORIES={
  st_relic_buyer:{title:'Kupec relikvie',outro:'O relikviáři je rozhodnuto.',
    intro:'Relikviář, který šel k překupníkovi, vyplaval {site.in}. Kupec a posel Scriptoria se o něj přou. Je to {dir} od Útočiště.',
    sideA:'Vyslechni posla Scriptoria.',sideADone:'Posel tvrdí, že ostatky patří bratřím.',sideB:'Vyslechni kupce.',sideBDone:'Kupec má po ruce váček a výmluvu.',
    verdict:'Kupec i posel čekají, na čí stranu se postavíš.',
    back:'Postavit se za kupce',backDone:'Kupec si relikviář odnese a tobě něco cinkne v dlani.',restore:'Pomoct Scriptoriu',restoreDone:'Relikviář se vrací tam, kam patří.'},
  st_relic_gratitude:{title:'Dar za relikvii',outro:'Scriptorium ti odteď věří o něco víc.',
    intro:'{actor.Nom} ti za vrácený relikviář svěřuje půlku šifry. Zbytek i skrýš čekají {site.in}, {dir} od Útočiště.'},
  st_miner_stash:{title:'Kopáčova skrýš',outro:'Zásoby z kopáčovy skrýše jsou tvoje.',
    intro:'Zachráněný kopáč ti prozradil nouzovou skrýš. Vedou k ní dvě znamení {site.in}, {dir} od Útočiště.',cacheDone:'Ve skrýši jsou zásoby, které si kopáči schovávali na horší časy.'},
  st_miner_guilt:{title:'Ztracená brašna',outro:'Kolem brašny je konečně ticho.',
    intro:'Cech pátrá po kopáčově brašně. Stopa vede {dir} od Útočiště, a ty víš proč.',
    clue1:'Najdi stopu, kterou jsi po sobě nechal.',clue1Done:'Tvoje šlápoty a rozsypané hřebíky. Cesta vede dál.',
    clue2:'Posbírej, co z brašny vypadlo.',clue2Done:'Kopáčská známka z brašny. Zbytek musí být poblíž.',find:'Tady se dá všechno dát do pořádku, nebo zahladit.',findAction:'Rozhodnout o brašně',
    clear:'Vrátit výbavu Cechu',cleared:'Brašnu necháš tam, kde ji Cech najde. I s omluvou.',hide:'Zamést stopy',hidden:'Zahladíš šlápoty a brašnu prodáš hledačům.'},
  st_broken_brace:{title:'Sesutá štola',outro:'Štola drží a zvěř se stáhla.',
    intro:'Nezajištěná chodba {site.in} se sesypala. Cech žádá rychlou pomoc, {dir} od Útočiště.'},
  st_intercepted_mail:{title:'Žíla z cizího uzlíku',outro:'Kdo má mapu, má i žílu.',
    intro:'Mapa z otevřeného uzlíku ukazuje na antimonitovou žílu {site.in}. Zajímá obě strany. Je to {dir} od Útočiště.',
    sideA:'Vyslechni kopáče.',sideADone:'Kopáči tvrdí, že žíla leží v jejich revíru.',
    sideB:'Teď vyslechni hledače.',sideBDone:'Hledači říkají, že tu mapu kreslil jejich člověk.',
    verdict:'Obě strany natahují ruku po mapě.',verdictAction:'Rozhodnout o mapě',
    guild:'Dát mapu Cechu',guildDone:'Cech mapu schová a přikývne ti.',smugglers:'Dát mapu hledačům',smugglersDone:'Hledači se šklebí. Tohle si budou pamatovat.'},
  st_pack_alpha:{title:'Vůdce smečky',outro:'Smečka je rozprášená.',
    intro:'Zvěř, kterou jsi vyháněl z okrajů, se stáhla hlouběji a množí se. Hledej {dir} od Útočiště, {site.in}.'},
  st_guild_trust:{title:'Mistrovská výztuha',outro:'Cech tě od dneška bere mezi mistry.',
    intro:'{actor.Nom} ti svěřuje nejhorší místo, jaké Cech zná. Leží {site.in}, {dir} od Útočiště.'},
  st_chapel_trust:{title:'Zápis o Průlomu',outro:'Jsi zapsán mezi ty, kdo strážili Scriptorium.',
    intro:'Scriptorium ti ukázalo nejstarší list. O tom, jak vznikl Průlom, mluví znamení {site.in}, {dir} od Útočiště.'},
  st_smugglers_heat:{title:'Smazaný dluh',outro:'Hledači na staré křivdy zapomenou.',
    intro:'Hledači ti nabízejí příměří: jeden uzlík, žádné otázky. Vyzvedni ho {from.in}, {dir} od Útočiště.'},
} as const;

/** Terrain finds: small work noticed on the way, paid on the spot. */
export const FIELD={
  found:'Cestou sis něčeho všiml',
  trace:{title:'Stopa ve tmě',text:'Na zemi jsou čerstvé stopy bot. Prohlédni je.',action:'Prohlédnout stopy',done:'Stopy patří hlídce, která tu prošla před tebou. Zapíšeš si cestu.',outro:'Poznámka o stopách se bude hodit.'},
  brace:{title:'Prasklá výztuha',text:'Kousek odtud praská dřevo. Zajisti výztuhu.',action:'Zajistit výztuhu',done:'Zarazíš klín z toho, co najdeš po ruce.',outro:'Chodba zase chvíli vydrží.'},
  cache:{title:'Zapečetěná schránka',text:'Mezi kameny se leskne kování schránky.',action:'Vytáhnout schránku',done:'V dlani držíš malou schránku s pečetí.',
    choose:'Pečeť je ještě celá. Co se schránkou?',give:'Odnést ji Scriptoriu',given:'Schránku uložíš, tak jak je.',keep:'Rozlomit pečeť',kept:'Uvnitř je pár starých mincí.',outro:'Schránka už leží jinde.'},
} as const;

export const TWISTS={
  cold_trail:{intro:'Přesné místo nikdo neví, začíná se starou stopou.',text:'Najdi starou stopu {from.in}.',action:'Prohlédnout stopu',done:'Stopa je stará a vede dál, {to.to}.'},
  mercy_dilemma:{intro:'Poctivost se tu nemusí vyplatit.',
    stash:'Za starým trámem je zazděný váček s groši.',stashAction:'Podívat se za trám',give:'Odevzdat ho Cechu',given:'Váček putuje k Cechu.',keep:'Nechat si ho',kept:'Váček zmizí v tvé kapse.'},
  collapse_escape:{intro:'Strop tam drží sotva. Až budeš hotov, nezdržuj se.',
    back:'Zapraskalo to! Vrať se k Útočišti, dokud je cesta volná.',late:'Kratší cesta je zavalená. Vrať se k Útočišti oklikou.'},
  guardian_beast:{intro:'Prý to místo hlídá zvíře.',
    choose:'{beast.Nom} stojí mezi tebou a cílem. Co s tím?',fight:'Bojovat',fightText:'Poraz: {beast.nom}.',
    lure:'Odlákat chlebem',lured:'Hodíš kus chleba do tmy a zvíře se za ním odplíží.'},
  rival_claim:{intro:'O tu věc prý stojí ještě někdo.',
    choose:'Z tmy se ozve překupník: nabízí víc než zadavatel.',keep:'Dodržet slovo',sell:'Prodat překupníkovi',sold:'Potmě si plácnete a jdeš si po svých.',traded:'Obchod je za tebou. Zadavatel se to dozví, až bude pozdě.'},
  flooded_detour:{intro:'Cestou je voda, drž se suchého okraje.',go:'Dojdi {site.to} po suchém okraji.'},
} as const;

export const BEASTS:Readonly<Record<'giant_rat'|'giant_snake'|'giant_toad'|'wolf',CzNoun>>={
  giant_rat:{nom:'velká krysa',gen:'velké krysy',dat:'velké kryse',acc:'velkou krysu',loc:'velké kryse',ins:'velkou krysou',gender:'f',in:'u velké krysy',to:'k velké kryse'},
  giant_snake:{nom:'velký had',gen:'velkého hada',dat:'velkému hadovi',acc:'velkého hada',loc:'velkém hadovi',ins:'velkým hadem',gender:'ma',in:'u velkého hada',to:'k velkému hadovi'},
  giant_toad:{nom:'velká ropucha',gen:'velké ropuchy',dat:'velké ropuše',acc:'velkou ropuchu',loc:'velké ropuše',ins:'velkou ropuchou',gender:'f',in:'u velké ropuchy',to:'k velké ropuše'},
  wolf:{nom:'zdivočelý pes',gen:'zdivočelého psa',dat:'zdivočelému psovi',acc:'zdivočelého psa',loc:'zdivočelém psovi',ins:'zdivočelým psem',gender:'ma',in:'u zdivočelého psa',to:'k zdivočelému psovi'},
};

/** Where a square lies, seen from another one; north is up the map (smaller y). */
export function directionWords(dx:number,dy:number):string{
  const names=['na východ','na jihovýchod','na jih','na jihozápad','na západ','na severozápad','na sever','na severovýchod'];
  return names[(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
}

const capital=(s:string)=>s.charAt(0).toLocaleUpperCase('cs')+s.slice(1);

/** Fills `{site.gen}`, `{dir}` and the like. A name written with a capital (`{site.Nom}`)
 * starts with a capital. An unknown placeholder is a bug in a template and throws. */
export function renderTemplate(template:string,context:Record<string,CzNoun|string>):string{
  const text=template.replace(/\{(\w+)(?:\.(\w+))?\}/g,(all,name:string,form?:string)=>{
    const value=context[name];
    if(value===undefined)throw new Error(`Unknown placeholder ${all}`);
    if(typeof value==='string'){if(form)throw new Error(`Unknown placeholder ${all}`);return value;}
    const key=form?.toLowerCase() as keyof CzNoun|undefined;
    if(!key||key==='gender'||value[key]===undefined)throw new Error(`Unknown placeholder ${all}`);
    return form![0]===form![0].toUpperCase()?capital(value[key]):value[key];
  });
  return capital(text);
}

/** What the party reads while a quest goes on. */
export const PROGRESS={
  modeOn:'Začneš se rozhlížet po práci. U Útočiště na tebe čekají zakázky.',
  modeOff:'Na zakázky teď nemáš pomyšlení. Rozdělané počkají.',
  taken:'Přijatá zakázka',
  dropped:'Vzdal jsi zakázku',
  finished:'Úkol splněn',
  goBack:'Vrať se k Útočišti.',
  expired:'Zával! Kratší cesta je zavalená a musíš to vzít oklikou. Odměna bude menší.',
  tooMany:'Víc než dvě zakázky najednou neuneseš.',
  bagFull:'Odměna se nevejde do batohu. Něco sněz, nasaď nebo odlož.',
  limit:'Zásoby na odměny pro tuhle výpravu došly.',
  act:'Prozkoumat',
  decide:'Rozhodnout',
  give:'Předat',
  missing:'Chybí ti',
  handIn:'Odevzdat',
} as const;

/** „1 krok, 3 kroky, 12 kroků“. */
export const steps=(n:number)=>`${n} ${n===1?'krok':n>=2&&n<=4?'kroky':'kroků'}`;
export const remaining=(n:number)=>`${n>=2&&n<=4?'zbývají':'zbývá'} ${steps(n)}`;
