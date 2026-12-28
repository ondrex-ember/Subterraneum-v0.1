/** The maps the party has drawn: the floor it stands on and the others it knows. */
import {useState} from 'react';
import {Automap} from '../Automap';
import {caveFireEnabled,fireRemaining} from '../../game/caveFire';
import {visibleEnemyIds} from '../../game/enemyRoaming';
import {journalOf} from '../../game/journal';
import {exploredFloor,knownPlaces} from '../../game/journalPlaces';
import {LADDER,PRECINCT,onMap} from '../../game/precinctData';
import {REFUGE} from '../../game/quests/generateQuest';
import {inCave,questMarks,questsOf} from '../../game/quests/questProgress';
import {getMapView,getTile,isExplored,type MapView} from '../../game/world/worldStore';
import {questPlaceName,where} from '../QuestPanel';
import type {DungeonTile,GameState} from '../../game/types';

const NAMES:Record<number,string>={[-2]:'Klášter a okolí',[-1]:'Foculus',0:'Křoviny',1:'Sklepy',2:'Krypta',3:'Jeskyně',4:'Studniční chodby'};
const OTHERS=[PRECINCT,-1,0,1,2,4,3];

/** The cave has no edge: a square piece of it around a point, wide enough to reach what is looked for. */
function caveView(state:GameState,at:{x:number;y:number},radius:number):MapView{
  const size=radius*2+1,ox=at.x-radius,oy=at.y-radius,base=getMapView({...state,floor:3,x:at.x,y:at.y});
  const explored=Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>isExplored(state,3,ox+x,oy+y)));
  const tiles=explored.map((row,y)=>row.map((seen,x)=>seen?getTile(state,ox+x,oy+y)!:{kind:'wall'} as DungeonTile));
  return {...base,width:size,height:size,tiles,explored,originX:ox,originY:oy};
}

export function MapPage({state,focus,onFocus,onPlaces}:{state:GameState;focus:string|null;onFocus:(id:string|null)=>void;onPlaces:()=>void}){
  const [floor,setFloor]=useState<number|null>(null);
  const shown=floor??state.floor,here=shown===state.floor;
  const others=OTHERS.filter(id=>id!==state.floor&&(id===3?state.world.breached:exploredFloor(state,id)));
  const marks=questMarks(state),focused=marks.find(m=>m.questId===focus);
  const at=state.floor===3?{x:state.x,y:state.y}:{x:REFUGE.x,y:REFUGE.y};
  const reach=focused?Math.max(Math.abs(focused.x-at.x),Math.abs(focused.y-at.y))+3:0;
  const view=shown===3?caveView(state,at,Math.max(14,Math.min(44,reach))):here?getMapView(state):state.floors[shown];
  const anchor=here?state:shown===PRECINCT?onMap(LADDER.x,LADDER.y):shown===3?at:{x:0,y:0};
  const quests=questsOf(state),places=knownPlaces(state,journalOf(state).places);
  return <>
    {others.length>0&&<div className="jr-chips" role="group" aria-label="Patro">
      <button type="button" aria-pressed={here} onClick={()=>setFloor(null)}>Tohle patro</button>
      {others.map(id=><button key={id} type="button" data-testid={'journal-map-'+id} aria-pressed={shown===id} onClick={()=>setFloor(id)}>{NAMES[id]}</button>)}
    </div>}
    <div className="jr-map">
      <Automap still={!here} allQuests floor={view} playerX={anchor.x} playerY={anchor.y} dir={state.dir} seed={shown===3?state.world.seed:state.seed}
        quests={shown===3?marks.filter(m=>!focused||m.questId===focused.questId):[]}
        enemies={here?state.enemies:[]} visibleEnemies={here?visibleEnemyIds(state):undefined}
        containers={state.containers} crates={state.crates}
        fires={shown===3&&caveFireEnabled(state)?Object.values(state.world.fires??{}).map(f=>({...f,lit:fireRemaining(state,f)>0})):[]}/>
    </div>
    {quests.modeEnabled&&quests.active.length>0&&<>
      <h4>Cíle zakázek</h4>
      {quests.active.map(quest=>{
        const way=where(state,quest),place=quest.status==='ready'?'Útočiště':questPlaceName(state,quest);
        return <button key={quest.id} type="button" className="jr-card jr-head" data-testid="journal-map-quest" aria-pressed={focus===quest.id} disabled={!inCave(state)}
          onClick={()=>{setFloor(null);onFocus(focus===quest.id?null:quest.id);}}>
          <span><strong>{quest.title}</strong><span className="jr-who">{place}</span></span>
          <small>{way}</small>
        </button>;
      })}
    </>}
    {places.length>0&&<>
      <button type="button" className="jr-fold" data-testid="journal-places" onClick={onPlaces}>Známá místa <span>{places.length} ▸</span></button>
    </>}
  </>;
}
