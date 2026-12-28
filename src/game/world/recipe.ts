/** What a world behind the Průlom is made of: one choice from every layer.
 * A version-3 world carries its recipe in the seed itself (the upper 19 bits), so tiles, foes, light and
 * scenery stay pure functions of the seed and nothing else has to be saved. The lower 13 bits tell apart
 * worlds of the same recipe. Never reorder an option: that would rebuild worlds people have been to.
 * New options go to the end of their list. */
import type {WeatherKind} from '../titleAtmosphere';
import type {Season} from '../sky';

export const RECIPE_VERSION=3;
export const SHAPES=['domes','tight','halls','rifts','works'] as const;
export const WATERS=['dry','fords','flood'] as const;
export const LIGHTS=['dark','skylights','glow','lanterns'] as const;
export const LIFE=['mixed','spiders','cold','pack','smugglers','wraiths','green'] as const;
export const STONES=['limestone','rust','slate','calcite','basalt'] as const;
export interface Recipe{
 shape:typeof SHAPES[number];water:typeof WATERS[number];light:typeof LIGHTS[number];
 life:typeof LIFE[number];stone:typeof STONES[number];
}
export type Layer=keyof Recipe;
/** What the sky over Olomouc was like when the world opened. */
export interface Omen{weather:WeatherKind;season:Season;}

const TABLE:{layer:Layer;options:readonly string[];shift:number;size:number}[]=[
 {layer:'shape',options:SHAPES,shift:29,size:8},
 {layer:'water',options:WATERS,shift:26,size:8},
 {layer:'light',options:LIGHTS,shift:23,size:8},
 {layer:'life',options:LIFE,shift:19,size:16},
 {layer:'stone',options:STONES,shift:16,size:8},
 // Bits 13–15 stay zero: masonry of the cellar and the crypt will come there.
];
export const LAYERS:readonly Layer[]=TABLE.map(t=>t.layer);
/** The ones seen at first glance. */
export const VISIBLE:readonly Layer[]=['shape','water','light','stone'];
export const NORM:Readonly<Recipe>=Object.freeze({shape:'domes',water:'dry',light:'dark',life:'mixed',stone:'limestone'});

export function seedOf(recipe:Recipe,salt:number):number{
 let seed=salt&0x1fff;
 for(const t of TABLE)seed+=t.options.indexOf(recipe[t.layer])*2**t.shift;
 return seed>>>0;
}
/** The older worlds are all of the one kind the others are measured by. */
export function recipeOf(seed:number,version:number):Readonly<Recipe>{
 if(version!==RECIPE_VERSION)return NORM;
 const r={} as Record<Layer,string>;
 for(const t of TABLE)r[t.layer]=t.options[Math.floor(seed/2**t.shift)%t.size]??t.options[0];
 return r as unknown as Recipe;
}
export const differences=(a:Recipe,b:Recipe):Layer[]=>LAYERS.filter(l=>a[l]!==b[l]);
export const distinct=(a:Recipe,b:Recipe):boolean=>{const d=differences(a,b);return d.length>=2&&d.some(l=>VISIBLE.includes(l));};

/** The weather and the season only lean on the scales; any world can open on any day. */
export function weights(omen:Omen|undefined):{[L in Layer]:Record<Recipe[L],number>}{
 const w={
  shape:{domes:3,tight:3,halls:3,rifts:3,works:3},
  water:{dry:4,fords:3,flood:3},
  light:{dark:3,skylights:3,glow:3,lanterns:3},
  life:{mixed:2,spiders:2,cold:2,pack:2,smugglers:2,wraiths:2,green:2},
  stone:{limestone:3,rust:3,slate:3,calcite:3,basalt:3},
 };
 if(!omen)return w;
 const {weather,season}=omen;
 if(weather==='rain'||weather==='storm'){w.water.dry=1;w.water.flood+=5;w.water.fords+=2;w.life.cold+=3;w.stone.slate+=2;}
 if(weather==='storm'){w.light.dark+=3;w.life.wraiths+=2;}
 if(weather==='snow'){w.life.pack+=4;w.stone.calcite+=4;w.water.flood=1;}
 if(weather==='fog'){w.life.wraiths+=5;w.light.glow+=2;w.light.skylights=1;}
 if(weather==='clear'){w.light.skylights+=5;w.water.dry+=2;}
 if(season==='winter'){w.life.pack+=2;w.life.green=1;w.light.lanterns+=2;w.life.cold=Math.max(1,w.life.cold-1);}
 if(season==='spring'){w.water.fords+=2;w.life.green+=2;w.life.cold+=1;}
 if(season==='summer'){w.life.green+=3;w.life.spiders+=1;w.water.dry+=1;}
 if(season==='autumn'){w.life.spiders+=2;w.life.smugglers+=1;w.stone.rust+=2;}
 return w;
}
function choose<T extends string>(table:Record<T,number>,random:()=>number):T{
 const list=Object.entries(table) as [T,number][];
 let at=random()*list.reduce((s,[,n])=>s+n,0);
 for(const [option,n] of list){at-=n;if(at<0)return option;}
 return list[list.length-1][0];
}
/** Another world than the last one: at least two layers differ, one of them seen at first glance. */
export function drawRecipe(last:Recipe,omen:Omen|undefined,random:()=>number):Recipe{
 const w=weights(omen);
 const draw=():Recipe=>({shape:choose(w.shape,random),water:choose(w.water,random),light:choose(w.light,random),life:choose(w.life,random),stone:choose(w.stone,random)});
 for(let i=0;i<32;i++){const r=draw();if(distinct(last,r))return r;}
 const r=draw();
 r.shape=SHAPES[(SHAPES.indexOf(last.shape)+1)%SHAPES.length];r.light=LIGHTS[(LIGHTS.indexOf(last.light)+1)%LIGHTS.length];
 return r;
}

const NOUN:Record<Recipe['shape'],string>={domes:'dómy',tight:'úžiny',halls:'síně',rifts:'pukliny',works:'štoly'};
const BY_WATER:Record<Recipe['water'],string>={dry:'',fords:'podmáčené',flood:'zatopené'};
const BY_LIGHT:Record<Recipe['light'],string>={dark:'',skylights:'prosvětlené',glow:'svítící',lanterns:'osvícené'};
const BY_LIFE:Record<Recipe['life'],string>={mixed:'',spiders:'pavoučí',cold:'hadí',pack:'vlčí',smugglers:'pašerácké',wraiths:'mrtvé',green:'zarostlé'};
const BY_STONE:Record<Recipe['stone'],string>={limestone:'',rust:'rezavé',slate:'modré',calcite:'bílé',basalt:'černé'};
/** At most two of the most striking things and the shape: "Zatopené pavoučí síně". */
export function recipeName(r:Recipe):string{
 const words=[BY_WATER[r.water]||BY_LIGHT[r.light],BY_LIFE[r.life]||BY_STONE[r.stone]].filter(Boolean);
 const name=[...(words.length?words:['tiché']),NOUN[r.shape]].join(' ');
 return name[0].toUpperCase()+name.slice(1);
}
const SAY:{[L in Layer]:Record<Recipe[L],string>}={
 shape:{domes:'dómy a štoly',tight:'těsné chodby',halls:'velké síně',rifts:'dlouhé pukliny',works:'staré dílo'},
 water:{dry:'sucho',fords:'brody',flood:'zátopa'},
 light:{dark:'tma',skylights:'světlíky',glow:'svítící houby',lanterns:'lucerny'},
 life:{mixed:'od všeho něco',spiders:'pavouci',cold:'žáby a hadi',pack:'psi a krysy',smugglers:'pašeráci',wraiths:'přízraky',green:'porost'},
 stone:{limestone:'šedý vápenec',rust:'rezavá skála',slate:'modrá břidlice',calcite:'bílý kalcit',basalt:'černý čedič'},
};
export const recipeWords=(r:Recipe):string[]=>LAYERS.map(l=>(SAY[l] as Record<string,string>)[r[l]]);
/** The colour a world is known by in the menu. */
export const recipeColor=(r:Recipe):string=>({limestone:'#a59b82',rust:'#b8683c',slate:'#6f93b5',calcite:'#e4dfcf',basalt:'#5b5a62'})[r.stone];

const WEATHER:Record<WeatherKind,string>={clear:'za jasna',cloudy:'pod mraky',fog:'v mlze',rain:'za deště',snow:'ve sněžení',storm:'za bouřky'};
const SEASON:Record<Season,string>={spring:'na jaře',summer:'v létě',autumn:'na podzim',winter:'v zimě'};
export const omenWords=(o:Omen):string=>`Otevřel se ${SEASON[o.season]} ${WEATHER[o.weather]}.`;
