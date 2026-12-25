import { AudioChannel, AudioSettings, DEFAULT_AUDIO_SETTINGS } from '../game/audio/catalog';

const channels: readonly {id:AudioChannel;label:string}[]=[
  {id:'master',label:'Celková hlasitost'},
  {id:'foley',label:'Kroky a předměty'},
  {id:'ambience',label:'Prostředí'},
  {id:'creatures',label:'Bytosti'},
  {id:'music',label:'Hudba'},
];
export function AudioSettingsPanel({settings,onChange,musicConfigured}:{settings:AudioSettings;onChange:(settings:AudioSettings)=>void;musicConfigured:boolean}){
  return <details className="ap07-audio-settings" data-testid="audio-settings">
    <summary>Zvuk</summary>
    <div className="ap07-audio-channels">
      {channels.map(({id,label})=><label key={id} className="ap07-audio-channel">
        <span>{label}</span><output>{Math.round(settings[id]*100)} %</output>
        <input aria-label={label} type="range" min={0} max={100} step={1} value={Math.round(settings[id]*100)}
          onChange={e=>onChange({...settings,[id]:Number(e.currentTarget.value)/100})}/>
      </label>)}
      {!musicConfigured&&<small>Hudební stopa zatím není přiřazena.</small>}
      <div className="ap07-audio-actions">
        <button type="button" onClick={()=>onChange({...settings,muted:!settings.muted})}>{settings.muted?'Zapnout zvuk':'Ztlumit zvuk'}</button>
        <button type="button" onClick={()=>onChange({...DEFAULT_AUDIO_SETTINGS})}>Výchozí</button>
      </div>
    </div>
  </details>;
}
