import { CLIP_NAMES, SOUND_CATALOG, SoundId } from './catalog';
import { SYNTH_CLIPS } from './synth';
/** WAVs ship as separate files next to the page, not inside the main script: the game starts without them. */
const urls=import.meta.glob('../../assets/subterraneum/audio/*.wav',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const audioUrl=(name:string)=>urls['../../assets/subterraneum/audio/'+name+'.wav'];

export class SampleBank {
  private readonly decoded=new Map<string,AudioBuffer>();
  private readonly pending=new Map<string,Promise<AudioBuffer|null>>();
  private readonly failures=new Set<string>();
  private readonly variantIndex=new Map<SoundId,number>();
  constructor(private readonly ctx:AudioContext){}
  async load(name:string):Promise<AudioBuffer|null>{
    if(SYNTH_CLIPS[name])return this.synthesize(name);
    const url=audioUrl(name);
    if(!url){this.failures.add(name);return null;}
    return this.loadURL(name,url);
  }
  private synthesize(name:string):AudioBuffer|null{
    if(this.decoded.has(name))return this.decoded.get(name)!;
    try{
      const data=SYNTH_CLIPS[name](this.ctx.sampleRate),buffer=this.ctx.createBuffer(1,data.length,this.ctx.sampleRate);
      buffer.getChannelData(0).set(data);this.decoded.set(name,buffer);return buffer;
    }catch{this.failures.add(name);return null;}
  }
  async loadURL(key:string,url:string):Promise<AudioBuffer|null>{
    if(this.decoded.has(key))return this.decoded.get(key)!;
    if(this.failures.has(key))return null;
    if(this.pending.has(key))return this.pending.get(key)!;
    const promise=(async()=>{
      try{
        const response=await fetch(url);if(!response.ok)throw new Error('Sample unavailable');
        const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer());
        if(!buffer.length||buffer.duration<=0)throw new Error('Empty sample');
        this.decoded.set(key,buffer);return buffer;
      }catch{this.failures.add(key);return null;}
      finally{this.pending.delete(key);}
    })();
    this.pending.set(key,promise);return promise;
  }
  nextFile(id:SoundId):string{
    const files=SOUND_CATALOG[id].files;
    const n=(this.variantIndex.get(id)??Math.floor(Math.random()*files.length))%files.length;
    this.variantIndex.set(id,n+1);
    return files[n];
  }
  preload():void{
    // Bounded simultaneous decodes; initial foley can still request its specific file immediately.
    const queue=[...CLIP_NAMES];let cursor=0;
    const worker=async()=>{while(cursor<queue.length){const name=queue[cursor++];await this.load(name);}};
    for(let i=0;i<4;i++)void worker();
  }
  diagnostics(){return {total:CLIP_NAMES.length,loaded:CLIP_NAMES.filter(n=>this.decoded.has(n)).length,pending:this.pending.size,failed:[...this.failures]};}
}
