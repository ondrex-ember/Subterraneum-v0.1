/** Pure presentation parameters: stable and continuous, no random game rolls. */
import type {DungeonEnemy} from './types';
export function fireMotion(t:number,phase=0){
 const a=t+phase;
 return {x:.031*Math.sin(a*7.9)+.018*Math.sin(a*15.3+1.6),
  y:.021*Math.cos(a*11.1)+.012*Math.sin(a*20.8),
  z:.018*Math.sin(a*9.3+.8),
  warmth:.5+.24*Math.sin(a*3.1)+.14*Math.sin(a*8.6),
  intensity:.94+.038*Math.sin(a*11.4)+.022*Math.sin(a*17.7+1.3)+.014*Math.cos(a*7.2)};
}
/** Read existing state rather than inventing combat tells. No pose tells for an
 * already defeated/idle enemy. The active intent is exactly the HUD intent. */
export function enemyVisualState(e:DungeonEnemy,active:boolean){
 const wounded=e.maxHp>0&&e.hp/e.maxHp<.5;
 const intent=e.overrideIntent??e.intents[e.intentIndex%e.intents.length];
 const windup=active&& !e.defeated && !!intent && (intent.kind==='heavy'||intent.kind==='curse'||intent.kind==='drain_light');
 return {wounded,blinded:!e.defeated&&e.conditions.includes('blinded'),windup,magic:windup&&(intent?.kind==='curse'||intent?.kind==='drain_light'),unbalanced:e.conditions.includes('unbalanced')};
}
