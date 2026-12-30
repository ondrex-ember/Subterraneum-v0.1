/** A straight flight as the author models it, the same in the passage to the well and under the church: eighteen steps
 * of 34 cm that drop 3.2 m in 6.12 m. Where it is walked, the ground is this slope. Plain numbers, no drawing and no
 * imports, so that the next stair takes it as it is (docs/INDEX.md, golden stairs). */
export const FLIGHT={steps:18,tread:.34,run:6.12,drop:3.2} as const;
/** How deep the flight lies `along` metres from its head. */
export const flightDepth=(along:number):number=>FLIGHT.drop*Math.max(0,Math.min(1,along/FLIGHT.run));
