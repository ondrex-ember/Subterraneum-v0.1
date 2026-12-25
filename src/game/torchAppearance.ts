/** A renderer-only interpretation of the existing torch level and current hazard tile. */
export function torchAppearance(fuelPercent:number,inGas:boolean,crypt:boolean) {
  const fuel=Math.max(0,Math.min(1,fuelPercent/100));
  const lit=fuel>0;
  return {fuel,lit,gas:inGas&&lit,light:(crypt?7.8:8.4)*Math.pow(fuel,.57)*(inGas?.7:1),
    color:inGas?0x84b9ee:crypt?0xffab5b:0xffc686};
}
