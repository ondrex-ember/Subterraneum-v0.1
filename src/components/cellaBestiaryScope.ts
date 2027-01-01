import {isCellaFly} from '../game/cellaFly';
import {isCellaSpider} from '../game/cellaSpider';
import {MONASTERY_FLOOR} from '../game/monasteryData';
import type {DungeonEnemy} from '../game/types';

/** Never select the experimental HUD by sprite alone. The reserved Cella hosts
 * are the only opt-in, including Aranea's existing temporary mother form. */
export function cellaBestiaryTheme(floor:number, host:Pick<DungeonEnemy,'id'|'sprite'|'floor'>|undefined, species:'fly'|'spider'):boolean {
 return !!host && floor===MONASTERY_FLOOR && (species==='fly'?isCellaFly(host):isCellaSpider(host));
}
