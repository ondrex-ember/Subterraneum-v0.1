import {useEffect,useState} from 'react';
import {initialOlomoucAtmosphere,fetchLiveOlomoucAtmosphere,refreshOlomoucClock} from './titleAtmosphere';

/** One owner across title, expedition and resume. Preview presets stay local to the title. */
export function useOlomoucAtmosphere(){
 const [atmosphere,setAtmosphere]=useState(initialOlomoucAtmosphere);
 useEffect(()=>{
  const controller=new AbortController();
  let pending=false;
  const tick=()=>setAtmosphere(a=>refreshOlomoucClock(a,new Date(),window.location.search));
  const load=async()=>{
   if(pending)return;
   pending=true;
   try{
    const next=await fetchLiveOlomoucAtmosphere(controller.signal);
    if(!controller.signal.aborted)setAtmosphere(refreshOlomoucClock(next,new Date(),window.location.search));
   }finally{pending=false;}
  };
  const resume=()=>{if(document.visibilityState==='visible'){tick();void load();}};
  void load();
  const clock=window.setInterval(tick,60000),weather=window.setInterval(load,15*60000);
  document.addEventListener('visibilitychange',resume);
  return ()=>{controller.abort();window.clearInterval(clock);window.clearInterval(weather);document.removeEventListener('visibilitychange',resume);};
 },[]);
 return atmosphere;
}
