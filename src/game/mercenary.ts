/** The hired man who goes down with the Scribe. Scriptorium sends his ID, on its own the dungeon takes Hanus.
 * Game texts are written with the placeholder "Havel" in any case; mercText() puts the real name in. */
export const MERCENARY_NAMES = { hanus: 'Hanuš', marik: 'Mařík' } as const;
export type MercenaryId = keyof typeof MERCENARY_NAMES;

const FORMS: Record<string, Record<string, string>> = {
  Hanuš: { Havel: 'Hanuš', Havla: 'Hanuše', Havlovi: 'Hanušovi', Havlem: 'Hanušem' },
  Mařík: { Havel: 'Mařík', Havla: 'Maříka', Havlovi: 'Maříkovi', Havlem: 'Maříkem' },
};

export function mercText(text: string, name: string): string {
  return text.replace(/Havel|Havlovi|Havlem|Havla/g, (form) => FORMS[name]?.[form] ?? form);
}
