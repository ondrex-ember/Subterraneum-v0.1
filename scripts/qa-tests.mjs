// Cross-platform targeted subsets, no external runner dependency; npm test remains the full gate.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
const groups={
 fast:['musca','muscaMotion','muscaRayIndex','cellaFly','audioEvents','flyField','enemyRoaming','realtimeCombat','realtimeSave','catPowers','uiMood','bestiary','looseStones','freeLook'],
 geometry:['staticRayIndex','muscaRayIndex','muscaMotion','bernardRound','monasteryWalk','seats','seats.guard','monasterySolids','monasteryFigures','world/caveRelief','world/caveKarst','world/caveDaylight']
};
const mode=process.argv[2];if(!(mode in groups)){console.error('Expected fast or geometry');process.exit(2);}
const files=groups[mode].map(name=>'src/game/'+name+'.test.ts');
for(const f of files)if(!existsSync(f)){console.error('Missing QA file:',f);process.exit(2);}
const r=spawnSync(process.execPath,['--import','tsx','--test',...files],{stdio:'inherit'});
process.exit(r.status??1);
