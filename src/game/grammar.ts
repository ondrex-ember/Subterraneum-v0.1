/** Czech past tense follows the gender of the foe: „krysa zaútočila“, „vlk zaútočil“. The
 * gender is read from the name, so a foe renamed in the editor still agrees. */
export function isFeminine(name:string):boolean{
  const words=name.trim().split(/\s+/);
  // The noun is the first word that is not an adjective: „Velká krysa“, „Pavoučí matka“.
  const noun=words.find(word=>!/[ýáéí]$/i.test(word))??words[words.length-1];
  return /a$/i.test(noun);
}

export const gendered=(foe:{name:string},male:string,female:string):string=>isFeminine(foe.name)?female:male;
