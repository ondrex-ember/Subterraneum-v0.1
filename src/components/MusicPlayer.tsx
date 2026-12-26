import React,{useEffect,useRef,useState} from 'react';
import {Music2,Pause,Play,Repeat,Repeat1,RotateCcw,Volume2,VolumeX} from 'lucide-react';
import type {DungeonAudio} from '../game/audio';
import type {AudioSettings} from '../game/audio/catalog';
import {TRACKS,type TrackId} from '../game/audio/musicaPlaylist';

const stamp=(seconds:number)=>{const s=Math.floor(Math.max(0,seconds));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
interface Props{audio:DungeonAudio;settings:AudioSettings;onChange:(s:AudioSettings)=>void;onUnlock:()=>void;}
export function MusicPlayer({audio,settings,onChange,onUnlock}:Props){
 const [track,setTrack]=useState(()=>audio.musicSnapshot());
 const dragging=useRef(false),dragValue=useRef(0),dragTrack=useRef<TrackId>(track.id);
 const [drag,setDrag]=useState<number|null>(null);
 const refresh=()=>setTrack(audio.musicSnapshot());
 useEffect(()=>{refresh();const id=window.setInterval(refresh,260);return()=>window.clearInterval(id);},[audio]);
 const play=()=>{
  if(track.playing){audio.setMusicEnabled(false);}
  else{
   audio.setMusicEnabled(true);
   if(settings.muted||settings.music===0)onChange({...settings,muted:false,music:settings.music||.45});
   onUnlock();
  }
  refresh();
 };
 const seek=(v:number)=>{audio.seekMusic(Math.min(audio.musicSnapshot().duration-.001,v));refresh();};
 const endDrag=()=>{
   if(!dragging.current)return;dragging.current=false;
   if(dragTrack.current===audio.musicSnapshot().id)seek(dragValue.current);
   setDrag(null);
 };
 const selectTrack=(id:TrackId)=>{dragging.current=false;setDrag(null);audio.selectMusicTrack(id);refresh();};
 const position=drag!==null&&dragTrack.current===track.id?drag:track.position;
 const repeatLabel=track.repeat==='all'?'Opakovat obě skladby':'Opakovat aktuální skladbu';
 return <section className="musica-player" aria-label="Přehrávač hudby" data-testid="music-player">
  <button type="button" className="musica-play" data-sound-toggle="true" aria-label={track.playing?'Pozastavit hudbu':'Přehrát hudbu'} title={track.playing?'Pozastavit hudbu':'Přehrát hudbu'} onClick={play}>
   {track.playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}
  </button>
  <div className="musica-track">
   <div className="musica-track-name">
    <Music2 aria-hidden="true" size={13}/>
    <select className="musica-track-select" aria-label="Hudební opus" title="Vybrat skladbu" value={track.id} data-sound-toggle="true" onChange={e=>selectTrack(e.currentTarget.value as TrackId)}>
     {TRACKS.map((t,i)=><option key={t.id} value={t.id}>{i===0?'I':'II'} · {t.title}</option>)}
    </select>
    <span className="musica-time">{stamp(position)} / {stamp(track.duration)}</span>
   </div>
   <div className="musica-movement" title={track.movement}>{track.movement}</div>
   <input type="range" min={0} max={track.duration} step={.25} aria-label="Pozice v hudbě" value={position}
    data-sound-toggle="true" onPointerDown={()=>{dragging.current=true;dragTrack.current=track.id;dragValue.current=position;setDrag(position);}}
    onChange={e=>{const v=Number(e.currentTarget.value);if(dragging.current){dragValue.current=v;setDrag(v);}else seek(v);}}
    onPointerUp={endDrag} onPointerCancel={endDrag} onBlur={endDrag}/>
  </div>
  <div className="musica-tools">
   <div className="musica-transport-tools">
    <button type="button" className="musica-restart" data-sound-toggle="true" aria-label="Přehrát od začátku" title="Od začátku" onClick={()=>seek(0)}><RotateCcw size={14}/></button>
    <button type="button" className="musica-restart musica-repeat" data-sound-toggle="true" aria-label={repeatLabel} aria-pressed={track.repeat==='one'} title={repeatLabel+' — kliknutím změnit'} onClick={()=>{audio.setMusicRepeat(track.repeat==='all'?'one':'all');refresh();}}>
     {track.repeat==='all'?<Repeat size={15}/>:<Repeat1 size={15}/>}
    </button>
   </div>
   <label className="musica-volume" title="Hlasitost hudby">
     {settings.music>0?<Volume2 size={14} aria-hidden="true"/>:<VolumeX size={14} aria-hidden="true"/>}
     <input type="range" min={0} max={100} step={1} value={Math.round(settings.music*100)} aria-label="Hlasitost hudby" data-sound-toggle="true" onChange={e=>onChange({...settings,music:Number(e.currentTarget.value)/100})}/>
   </label>
  </div>
 </section>;
}
