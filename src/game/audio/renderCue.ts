/** A single rendering contract shared by live audio and offline diagnostic
 * mixes. Near cues bypass distant panners and use the listener-level dry bus. */
import {SOUND_CATALOG} from './catalog';
import type {SoundCue} from './events';
import type {VoiceOptions} from './mixer';
export function cueVoiceOptions(cue:SoundCue,variation:number):VoiceOptions{
  const def=SOUND_CATALOG[cue.id];
  const rate=def.rate[0]+Math.max(0,Math.min(1,variation))*(def.rate[1]-def.rate[0]);
  return {bus:def.bus,gain:def.gain*(cue.gain??1),delay:cue.delay,rate,
    position:cue.near?undefined:cue.position,pan:cue.pan,near:cue.near,lowpass:cue.near?undefined:cue.lowpass,
    priority:cue.priority??(cue.near?2:1),fadeIn:cue.near ? .002 : .004};
}
