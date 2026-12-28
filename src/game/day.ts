/** The day by the player's own clock, "2026-12-28". */
export const localDay=(d=new Date()):string=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
