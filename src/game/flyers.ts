/** GOLDEN: what a flyer is. A new winged body is a new profile here and its model (docs/LETCI.md). World metres and seconds. */
export interface Flyer {
 /** m/s through the air, up and down, and on foot on a surface */
 air:number; rise:number; crawl:number;
 /** metres its eyes keep from any surface */
 clearance:number;
 /** can settle on a wall or the vault; metres G reaches where it looks, and all round */
 clings:boolean; snap:number; near:number;
 /** highest above the ground where the house is measured, and where it is not */
 ceiling:number; open:number;
 /** Out of doors: the speeds at the height `high` and above (below `low` those of the house), and the ceiling, m. */
 outdoor:{air:number;rise:number;low:number;high:number;ceiling:number};
}
export type FlyerId='musca';
export const FLYERS:Readonly<Record<FlyerId,Flyer>>={
 musca:{air:5.2,rise:2.4,crawl:2.35,clearance:.13,clings:true,snap:.82,near:.52,ceiling:7.5,open:1.65,
  outdoor:{air:13,rise:6,low:3,high:14,ceiling:62}},
};
