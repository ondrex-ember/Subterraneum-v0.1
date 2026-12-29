/** GOLDEN SOURCE of what figures say aloud (docs/HLASKY-NPC.md). Every line is listed here, is spoken through
 * `speak` (engine.ts) and is shown on the one scroll there is (components/Banderole.tsx). */
import type {GameState} from './types';

export interface Line{
  text:string;
  /** Said only with a vault overhead. */
  vault?:boolean;
}
/** What is said, by the occasion. */
export const NPC_LINES={
  /** A stone has clattered down and a man goes to look. */
  noise:[{text:'Co to cvaklo?'},{text:'Zas ty krysy…'},{text:'Jestli se sype strop, končím.',vault:true}],
} as const satisfies Record<string,readonly Line[]>;
export type Occasion=keyof typeof NPC_LINES;
/** A longer line does not fit a telephone held upright. */
export const LINE_MAX=32;
/** One of the lines for the occasion; `roll` is any whole number from the game's own hash, never chance. */
export function pickLine(occasion:Occasion,underVault:boolean,roll:number):string{
  const fit=(NPC_LINES[occasion] as readonly Line[]).filter(l=>underVault||!l.vault);
  return fit[roll%fit.length].text;
}

export interface Speech{
  /** The one speaking, when the party can see him; null for a voice out of the dark. */
  speakerId:string|null;
  text:string;
}
/** Like the combat sound trace this is no part of GameState or of saves: an entry belongs to the exact state
 * object the action returned. */
const said=new WeakMap<GameState,Speech>();
export const recordSpeech=(state:GameState,speech:Speech):void=>{said.set(state,speech);};
export const speechOf=(state:GameState):Speech|undefined=>said.get(state);
