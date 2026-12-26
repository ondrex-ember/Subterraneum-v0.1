import {MUSICA_TITLE,MUSICA_DURATION,MUSICA_NOTES,MOVEMENTS,type MusicNote} from './musicaScore';
import {ABYSSI_TITLE,ABYSSI_DURATION,ABYSSI_NOTES,ABYSSI_MOVEMENTS} from './abyssiScore';

export type TrackId='lumen'|'abyssi';
export type RepeatMode='all'|'one';
export interface MusicTrack {id:TrackId;title:string;duration:number;movements:readonly string[];notes:readonly MusicNote[]}
export const TRACKS:readonly MusicTrack[]=[
 {id:'lumen',title:MUSICA_TITLE,duration:MUSICA_DURATION,movements:MOVEMENTS,notes:MUSICA_NOTES},
 {id:'abyssi',title:ABYSSI_TITLE,duration:ABYSSI_DURATION,movements:ABYSSI_MOVEMENTS,notes:ABYSSI_NOTES}
];
export const trackById=(id:unknown):MusicTrack=>TRACKS.find(t=>t.id===id)??TRACKS[0];
export const wrap=(seconds:number,duration:number)=>Number.isFinite(seconds)?((seconds%duration)+duration)%duration:0;
export const movementAt=(track:MusicTrack,position:number)=>track.movements[Math.min(track.movements.length-1,Math.floor(wrap(position,track.duration)/(track.duration/track.movements.length)))];
export interface MusicQueue {tracks:readonly MusicTrack[];duration:number;notes:readonly MusicNote[]}
export function makeQueue(mode:RepeatMode,id:TrackId):MusicQueue{
 const tracks=mode==='one'?[trackById(id)]:TRACKS;
 let duration=0;const notes:MusicNote[]=[];
 for(const track of tracks){for(const note of track.notes)notes.push(duration===0?note:{...note,time:note.time+duration});duration+=track.duration;}
 return {tracks,duration,notes};
}
export function locate(queue:MusicQueue,seconds:number):{track:MusicTrack;position:number}{
 let position=wrap(seconds,queue.duration);
 for(const track of queue.tracks){if(position<track.duration)return {track,position};position-=track.duration;}
 return {track:queue.tracks[0],position:0};
}
export function queueOffset(queue:MusicQueue,id:TrackId,seconds:number):number{
 let offset=0;
 for(const track of queue.tracks){if(track.id===id)return offset+wrap(seconds,track.duration);offset+=track.duration;}
 return 0;
}
