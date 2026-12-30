/** Písař Ondřej, the man the player is. A golden: the data here, the card in docs/PISAR-ONDREJ.md, the guard in
 * hero.test.ts. Plain data only, so that the rules and the tests can read it without the bundler. */
export const HERO={
 name:'Písař Ondřej',
 /** Names he was saved under before; a game carrying one of them takes the new name when it is read. */
 formerNames:['Bratr Písař'] as readonly string[],
 age:35,
 /** Metres, as the model stands. */
 height:1.9,
 weightKg:[80,95] as const,
 /** The file the game loads; `scripts/adapt-hero-model.mjs` makes it from the delivered one. */
 model:'ondrej.glb',
 /** Movements the file brings. A director will choose among them; none of them is a seat or a rest yet. */
 clips:['Mirror_Viewing','Running','Walking'] as const,
};

/** How he stands while his mind is in the cat. Metres in his own space: he faces +z, his right hand is at -x.
 * The torch is in the right hand, as he sees it before his own eyes; the staff takes the left. */
export const HERO_STAND={
 clip:'Mirror_Viewing' as const,at:0,
 torch:{grip:[-.39,1.34,.27],axis:[-.14,1,.2]},
 staff:{grip:[.37,1.13,.2],axis:[.02,1,.07],length:1.7},
};
